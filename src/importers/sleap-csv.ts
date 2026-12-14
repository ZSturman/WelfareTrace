/**
 * SLEAP CSV-export importer (best-effort, v1).
 *
 * SLEAP can export tracking data to CSV via `sleap-convert --format
 * analysis.csv`. The exact column layout depends on SLEAP version; this
 * parser handles the common case of one row per (frame, track, node)
 * with columns like:
 *   frame_idx, track, instance.score, node, x, y, score
 *
 * Anything we cannot map is reported as a warning rather than dropped
 * silently. SLEAP `.slp` (HDF5) binary parsing is in ROADMAP.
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

export const sleapCsvImporter: Importer = {
  key: 'sleap-csv',
  label: 'SLEAP analysis CSV (best-effort)',

  sniff(_file, headerSample) {
    const head = (headerSample.split(/\r?\n/, 1)[0] ?? '').toLowerCase();
    const hits = ['frame_idx', 'track', 'node', 'score'].filter((k) => head.includes(k)).length;
    return hits / 4;
  },

  async parse(file, ctx) {
    const text = await file.text();
    const warnings: ImportWarning[] = [];
    const parsed = Papa.parse<Record<string, string>>(text, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim().toLowerCase(),
    });

    const fields = (parsed.meta.fields ?? []).map((f) => f.toLowerCase());
    const needs = ['frame_idx', 'node', 'x', 'y'];
    const missing = needs.filter((k) => !fields.includes(k));
    if (missing.length > 0) {
      warnings.push(
        makeWarning({
          session_id: ctx.session_id,
          code: 'missing_required_column',
          severity: 'error',
          message: `Missing required SLEAP column(s): ${missing.join(', ')}`,
          details: { found: fields, missing },
        }),
      );
      return { rows: [], warnings, bodyparts: [], animals: [], fps: null };
    }

    const hasScore = fields.includes('score');
    if (!hasScore) {
      warnings.push(
        makeWarning({
          session_id: ctx.session_id,
          code: 'missing_confidence',
          severity: 'warn',
          message: 'SLEAP CSV did not include a "score" column; confidence defaulted to 1.0.',
        }),
      );
    }

    const hasTrack = fields.includes('track');
    if (!hasTrack) {
      warnings.push(
        makeWarning({
          session_id: ctx.session_id,
          code: 'parser_best_effort',
          severity: 'info',
          message: 'SLEAP CSV did not include a "track" column; using single animal id "animal_1".',
        }),
      );
    }

    const rows: PoseRow[] = [];
    const bodyparts = new Set<string>();
    const animals = new Set<string>();
    const seen = new Set<string>();
    let dropped = 0;
    let duplicates = 0;

    for (const r of parsed.data) {
      const frame = Number(r.frame_idx);
      const x = Number(r.x);
      const y = Number(r.y);
      const bp = (r.node ?? '').trim();
      if (!Number.isFinite(frame) || frame < 0 || !Number.isFinite(x) || !Number.isFinite(y) || !bp) {
        dropped++;
        continue;
      }
      const animal_id = hasTrack ? (r.track || 'animal_1').trim() : 'animal_1';
      const conf = hasScore ? Number(r.score) : 1.0;
      const cClamped = Number.isFinite(conf) ? Math.max(0, Math.min(1, conf)) : 1.0;
      const key = `${frame}|${animal_id}|${bp}`;
      if (seen.has(key)) {
        duplicates++;
        continue;
      }
      seen.add(key);
      rows.push({
        session_id: ctx.session_id,
        video_filename: '',
        frame: Math.trunc(frame),
        timestamp_seconds: frame / DEFAULT_FPS,
        animal_id,
        bodypart: bp,
        x,
        y,
        confidence: cClamped,
      });
      animals.add(animal_id);
      bodyparts.add(bp);
    }

    if (dropped > 0)
      warnings.push(
        makeWarning({
          session_id: ctx.session_id,
          code: 'parser_best_effort',
          severity: 'warn',
          message: `Skipped ${dropped} malformed SLEAP row(s).`,
        }),
      );
    if (duplicates > 0)
      warnings.push(
        makeWarning({
          session_id: ctx.session_id,
          code: 'duplicate_frame_row',
          severity: 'warn',
          message: `Skipped ${duplicates} duplicate (frame, track, node) row(s).`,
        }),
      );
    warnings.push(
      makeWarning({
        session_id: ctx.session_id,
        code: 'fps_mismatch',
        severity: 'info',
        message: `SLEAP CSV does not embed FPS; assumed ${DEFAULT_FPS} fps. Override in session settings if known.`,
        details: { assumed_fps: DEFAULT_FPS },
      }),
    );
    warnings.push(
      makeWarning({
        session_id: ctx.session_id,
        code: 'parser_best_effort',
        severity: 'info',
        message:
          'SLEAP CSV layout varies between versions. This parser is best-effort; verify the resulting timeline matches expectations.',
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
