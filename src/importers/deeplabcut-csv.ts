/**
 * DeepLabCut CSV importer.
 *
 * DLC's exported CSV uses a 3-row hierarchical header:
 *
 *   scorer,  Trainer1, Trainer1, Trainer1, Trainer1, ...
 *   bodyparts, snout,  snout,    snout,    ear_left, ...
 *   coords,   x,       y,        likelihood, x,      ...
 *   <numeric rows>
 *
 * For multi-animal projects DLC inserts an extra `individuals` row above
 * `bodyparts`. This importer detects either layout. It reshapes wide rows
 * into long-format `PoseRow`s and uses the DLC `likelihood` column as
 * `confidence`.
 *
 * FPS is *not* in the CSV — we infer 30 fps by default and emit an info
 * warning so the user can override in session settings.
 */
import Papa from 'papaparse';
import type { PoseRow, ImportWarning } from '@/core/types';
import {
  emitCoordinateGapWarnings,
  emitLowConfidenceWarnings,
  estimateFps,
  type Importer,
  type ImportResult,
  makeWarning,
} from './base';

const DEFAULT_FPS = 30;

export const deeplabcutCsvImporter: Importer = {
  key: 'deeplabcut-csv',
  label: 'DeepLabCut CSV',

  sniff(file, headerSample) {
    // DLC CSVs always start with "scorer," and have "bodyparts" / "coords" rows.
    const first200 = headerSample.slice(0, 400).toLowerCase();
    let score = 0;
    if (first200.startsWith('scorer')) score += 0.5;
    if (first200.includes('bodyparts')) score += 0.25;
    if (first200.includes('coords')) score += 0.25;
    if (file.name.toLowerCase().endsWith('.csv') && score > 0) score = Math.max(score, 0.5);
    return score;
  },

  async parse(file, ctx) {
    const text = await file.text();
    const warnings: ImportWarning[] = [];
    const parsed = Papa.parse<string[]>(text, { header: false, skipEmptyLines: true });
    const all = parsed.data as string[][];

    if (all.length < 4) {
      warnings.push(
        makeWarning({
          session_id: ctx.session_id,
          code: 'empty_file',
          severity: 'error',
          message: 'DLC CSV did not contain enough rows for a hierarchical header.',
        }),
      );
      return { rows: [], warnings, bodyparts: [], animals: [], fps: null };
    }

    // Header detection — find the 'coords' row.
    let coordsRowIdx = -1;
    for (let i = 0; i < Math.min(5, all.length); i++) {
      if ((all[i][0] ?? '').toLowerCase().trim() === 'coords') {
        coordsRowIdx = i;
        break;
      }
    }
    if (coordsRowIdx === -1) {
      warnings.push(
        makeWarning({
          session_id: ctx.session_id,
          code: 'missing_required_column',
          severity: 'error',
          message: 'Could not find DeepLabCut "coords" header row. Expected scorer/bodyparts/coords structure.',
        }),
      );
      return { rows: [], warnings, bodyparts: [], animals: [], fps: null };
    }

    const bodypartsRow = all[coordsRowIdx - 1];
    const coordsRow = all[coordsRowIdx];
    // Detect optional individuals row (multi-animal DLC).
    let individualsRow: string[] | null = null;
    if (coordsRowIdx >= 3) {
      const candidate = all[coordsRowIdx - 2];
      // Heuristic: if its first cell is "individuals", it's a multi-animal header.
      if ((candidate[0] ?? '').toLowerCase().trim() === 'individuals') {
        individualsRow = candidate;
      }
    }

    interface ColMap {
      kind: 'x' | 'y' | 'confidence';
      bodypart: string;
      animal_id: string;
    }
    const colMap: (ColMap | null)[] = [];
    for (let c = 1; c < coordsRow.length; c++) {
      const kindRaw = (coordsRow[c] ?? '').toLowerCase().trim();
      const bp = (bodypartsRow[c] ?? '').trim();
      const ind = individualsRow ? (individualsRow[c] ?? '').trim() : 'animal_1';
      let kind: ColMap['kind'] | null = null;
      if (kindRaw === 'x') kind = 'x';
      else if (kindRaw === 'y') kind = 'y';
      else if (kindRaw === 'likelihood' || kindRaw === 'confidence') kind = 'confidence';
      colMap.push(kind && bp ? { kind, bodypart: bp, animal_id: ind || 'animal_1' } : null);
    }

    // Frame rows live after `coords`. Frame index = first column (often blank with a row index).
    const rows: PoseRow[] = [];
    const bodyparts = new Set<string>();
    const animals = new Set<string>();
    let missingConf = 0;
    let impossibleTs = 0;
    const seen = new Set<string>();
    let duplicates = 0;

    for (let r = coordsRowIdx + 1; r < all.length; r++) {
      const row = all[r];
      // DLC frame index is column 0; if blank, fall back to row offset.
      const frameRaw = row[0];
      const frame = frameRaw !== '' && frameRaw != null ? Number(frameRaw) : r - coordsRowIdx - 1;
      if (!Number.isFinite(frame) || frame < 0) {
        impossibleTs++;
        continue;
      }

      // Group columns into (animal_id, bodypart) → {x, y, conf}
      const buckets = new Map<string, { x?: number; y?: number; c?: number }>();
      for (let c = 1; c < row.length; c++) {
        const m = colMap[c - 1];
        if (!m) continue;
        const v = Number(row[c]);
        if (!Number.isFinite(v)) continue;
        const k = `${m.animal_id}::${m.bodypart}`;
        const b = buckets.get(k) ?? {};
        if (m.kind === 'x') b.x = v;
        else if (m.kind === 'y') b.y = v;
        else b.c = v;
        buckets.set(k, b);
      }

      const ts = frame / DEFAULT_FPS;
      for (const [k, b] of buckets) {
        const [animal_id, bodypart] = k.split('::');
        if (b.x == null || b.y == null) continue;
        const conf = b.c;
        if (conf == null || Number.isNaN(conf)) {
          missingConf++;
          continue;
        }
        const dupKey = `${frame}|${animal_id}|${bodypart}`;
        if (seen.has(dupKey)) {
          duplicates++;
          continue;
        }
        seen.add(dupKey);
        rows.push({
          session_id: ctx.session_id,
          video_filename: '',
          frame: Math.trunc(frame),
          timestamp_seconds: ts,
          animal_id,
          bodypart,
          x: b.x,
          y: b.y,
          confidence: Math.max(0, Math.min(1, conf)),
        });
        animals.add(animal_id);
        bodyparts.add(bodypart);
      }
    }

    warnings.push(
      makeWarning({
        session_id: ctx.session_id,
        code: 'fps_mismatch',
        severity: 'info',
        message: `DLC CSV does not embed FPS; assumed ${DEFAULT_FPS} fps. Override in session settings if known.`,
        details: { assumed_fps: DEFAULT_FPS },
      }),
    );
    if (!individualsRow) {
      warnings.push(
        makeWarning({
          session_id: ctx.session_id,
          code: 'parser_best_effort',
          severity: 'info',
          message:
            'Single-animal DLC layout assumed (no "individuals" header row found); animal_id set to "animal_1".',
        }),
      );
    }
    if (impossibleTs > 0)
      warnings.push(
        makeWarning({
          session_id: ctx.session_id,
          code: 'impossible_timestamp',
          severity: 'warn',
          message: `Skipped ${impossibleTs} row(s) with non-numeric or negative frame index.`,
        }),
      );
    if (missingConf > 0)
      warnings.push(
        makeWarning({
          session_id: ctx.session_id,
          code: 'missing_confidence',
          severity: 'warn',
          message: `Skipped ${missingConf} point(s) with missing likelihood.`,
        }),
      );
    if (duplicates > 0)
      warnings.push(
        makeWarning({
          session_id: ctx.session_id,
          code: 'duplicate_frame_row',
          severity: 'warn',
          message: `Skipped ${duplicates} duplicate point(s).`,
        }),
      );

    warnings.push(...emitLowConfidenceWarnings(rows, ctx));
    warnings.push(...emitCoordinateGapWarnings(rows, ctx));

    return {
      rows,
      warnings,
      bodyparts: Array.from(bodyparts).sort(),
      animals: Array.from(animals).sort(),
      fps: estimateFps(rows) ?? DEFAULT_FPS,
    } satisfies ImportResult;
  },
};
