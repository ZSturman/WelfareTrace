/**
 * SimBA-compatible pose CSV importer (best-effort, v1).
 *
 * SimBA projects accept pose-estimation CSVs in DLC-compatible wide
 * layout (see deeplabcut-csv.ts). The SimBA-specific variant used here
 * recognises a flat header of the form:
 *
 *   <bodypart>_x, <bodypart>_y, <bodypart>_p, ...
 *
 * with one row per frame and a leading frame index column. Multi-animal
 * SimBA projects prefix body parts with an animal identifier (e.g.
 * `Animal_1_Nose_x`). This parser handles both.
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

interface ColMap {
  kind: 'x' | 'y' | 'p';
  animal_id: string;
  bodypart: string;
}

function classifyColumn(name: string): ColMap | null {
  const m = name.match(/^(.*?)_([xyp])$/i);
  if (!m) return null;
  const prefix = m[1];
  const kind = m[2].toLowerCase() as ColMap['kind'];
  // Try to peel off an animal prefix like "Animal_1_<bodypart>".
  const am = prefix.match(/^(animal[_\s-]?\d+|ind[_\s-]?\d+)[_\s-]+(.+)$/i);
  if (am) return { kind, animal_id: am[1].replace(/\s+/g, '_').toLowerCase(), bodypart: am[2] };
  return { kind, animal_id: 'animal_1', bodypart: prefix };
}

export const simbaCsvImporter: Importer = {
  key: 'simba-csv',
  label: 'SimBA-compatible pose CSV (best-effort)',

  sniff(_file, headerSample) {
    const head = headerSample.split(/\r?\n/, 1)[0] ?? '';
    if (!head) return 0;
    const fields = head.split(',').map((f) => f.trim());
    const flatHits = fields.filter((f) => /_(x|y|p)$/i.test(f)).length;
    return Math.min(1, flatHits / Math.max(3, fields.length));
  },

  async parse(file, ctx) {
    const text = await file.text();
    const warnings: ImportWarning[] = [];
    const parsed = Papa.parse<Record<string, string>>(text, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim(),
    });
    const fields = parsed.meta.fields ?? [];
    const colMaps: (ColMap | null)[] = fields.map(classifyColumn);
    const hasAny = colMaps.some((c) => c !== null);
    if (!hasAny) {
      warnings.push(
        makeWarning({
          session_id: ctx.session_id,
          code: 'missing_required_column',
          severity: 'error',
          message:
            'Could not find any <bodypart>_x / _y / _p columns in this SimBA-style CSV.',
          details: { found: fields },
        }),
      );
      return { rows: [], warnings, bodyparts: [], animals: [], fps: null };
    }

    const frameCol = fields.find((f) => /^(frame|frame_index|frame_idx)$/i.test(f));
    if (!frameCol) {
      warnings.push(
        makeWarning({
          session_id: ctx.session_id,
          code: 'parser_best_effort',
          severity: 'info',
          message: 'No explicit frame column found; using row index as frame number.',
        }),
      );
    }

    const rows: PoseRow[] = [];
    const animals = new Set<string>();
    const bodyparts = new Set<string>();
    const seen = new Set<string>();
    let missingP = 0;
    let dropped = 0;
    let duplicates = 0;

    parsed.data.forEach((r, idx) => {
      const frame = frameCol
        ? Number(r[frameCol])
        : idx;
      if (!Number.isFinite(frame) || frame < 0) {
        dropped++;
        return;
      }
      const buckets = new Map<string, { x?: number; y?: number; p?: number }>();
      fields.forEach((f, i) => {
        const map = colMaps[i];
        if (!map) return;
        const v = Number(r[f]);
        if (!Number.isFinite(v)) return;
        const k = `${map.animal_id}::${map.bodypart}`;
        const b = buckets.get(k) ?? {};
        b[map.kind] = v;
        buckets.set(k, b);
      });
      const ts = frame / DEFAULT_FPS;
      for (const [k, b] of buckets) {
        const [animal_id, bodypart] = k.split('::');
        if (b.x == null || b.y == null) continue;
        let conf = b.p;
        if (conf == null) {
          missingP++;
          conf = 1.0;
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
    });

    if (missingP > 0)
      warnings.push(
        makeWarning({
          session_id: ctx.session_id,
          code: 'missing_confidence',
          severity: 'warn',
          message: `Imputed confidence=1.0 for ${missingP} point(s) lacking a <bodypart>_p column.`,
        }),
      );
    if (dropped > 0)
      warnings.push(
        makeWarning({
          session_id: ctx.session_id,
          code: 'parser_best_effort',
          severity: 'warn',
          message: `Skipped ${dropped} row(s) with non-numeric frame index.`,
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
    warnings.push(
      makeWarning({
        session_id: ctx.session_id,
        code: 'fps_mismatch',
        severity: 'info',
        message: `SimBA CSV does not embed FPS; assumed ${DEFAULT_FPS} fps. Override in session settings if known.`,
        details: { assumed_fps: DEFAULT_FPS },
      }),
    );
    warnings.push(
      makeWarning({
        session_id: ctx.session_id,
        code: 'parser_best_effort',
        severity: 'info',
        message:
          'SimBA project layouts vary. This parser is best-effort; verify resulting timeline matches expectations.',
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
