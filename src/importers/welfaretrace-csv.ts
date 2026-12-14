/**
 * WelfareTrace canonical pose-CSV importer.
 *
 * Expected columns (any order):
 *   session_id, video_filename, frame, timestamp_seconds,
 *   animal_id, bodypart, x, y, confidence
 *
 * `video_filename` is optional; everything else is required.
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

const REQUIRED = [
  'session_id',
  'frame',
  'timestamp_seconds',
  'animal_id',
  'bodypart',
  'x',
  'y',
  'confidence',
] as const;

export const welfareTraceCsvImporter: Importer = {
  key: 'welfaretrace-csv',
  label: 'WelfareTrace CSV (canonical)',

  sniff(_file, headerSample) {
    const firstLine = headerSample.split(/\r?\n/, 1)[0]?.toLowerCase() ?? '';
    const hits = REQUIRED.filter((c) => firstLine.includes(c)).length;
    return hits / REQUIRED.length;
  },

  async parse(file, ctx) {
    const text = await file.text();
    const warnings: ImportWarning[] = [];
    const rows: PoseRow[] = [];
    const bodyparts = new Set<string>();
    const animals = new Set<string>();
    const seenKeys = new Set<string>();

    const parsed = Papa.parse<Record<string, string>>(text, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim(),
    });

    if (parsed.data.length === 0) {
      warnings.push(
        makeWarning({
          session_id: ctx.session_id,
          code: 'empty_file',
          severity: 'error',
          message: 'The file contained no rows after the header.',
        }),
      );
      return { rows, warnings, bodyparts: [], animals: [], fps: null };
    }

    const headerFields = parsed.meta.fields ?? [];
    const missingCols = REQUIRED.filter((c) => !headerFields.includes(c));
    if (missingCols.length > 0) {
      warnings.push(
        makeWarning({
          session_id: ctx.session_id,
          code: 'missing_required_column',
          severity: 'error',
          message: `Missing required column(s): ${missingCols.join(', ')}`,
          details: { missing: missingCols, found: headerFields },
        }),
      );
      return { rows, warnings, bodyparts: [], animals: [], fps: null };
    }

    let missingConfidence = 0;
    let missingAnimalId = 0;
    let impossibleTs = 0;
    let duplicates = 0;

    for (let i = 0; i < parsed.data.length; i++) {
      const r = parsed.data[i];
      const frame = Number(r.frame);
      const ts = Number(r.timestamp_seconds);
      const x = Number(r.x);
      const y = Number(r.y);
      const confRaw = r.confidence;
      const animal_id = (r.animal_id ?? '').trim();
      const bodypart = (r.bodypart ?? '').trim();
      const session_id = ctx.session_id;
      const video_filename = (r.video_filename ?? '').trim();

      if (!animal_id) {
        missingAnimalId++;
        continue;
      }
      if (!Number.isFinite(ts) || ts < 0) {
        impossibleTs++;
        continue;
      }
      const conf = confRaw === '' || confRaw == null ? null : Number(confRaw);
      if (conf == null || Number.isNaN(conf)) {
        missingConfidence++;
        continue;
      }
      const key = `${frame}|${animal_id}|${bodypart}`;
      if (seenKeys.has(key)) {
        duplicates++;
        continue;
      }
      seenKeys.add(key);

      rows.push({
        session_id,
        video_filename,
        frame: Math.trunc(frame),
        timestamp_seconds: ts,
        animal_id,
        bodypart,
        x,
        y,
        confidence: Math.max(0, Math.min(1, conf)),
      });
      animals.add(animal_id);
      bodyparts.add(bodypart);
    }

    if (missingAnimalId > 0)
      warnings.push(
        makeWarning({
          session_id: ctx.session_id,
          code: 'missing_animal_id',
          severity: 'warn',
          message: `Skipped ${missingAnimalId} row(s) with missing animal_id.`,
        }),
      );
    if (missingConfidence > 0)
      warnings.push(
        makeWarning({
          session_id: ctx.session_id,
          code: 'missing_confidence',
          severity: 'warn',
          message: `Skipped ${missingConfidence} row(s) with missing or non-numeric confidence.`,
        }),
      );
    if (impossibleTs > 0)
      warnings.push(
        makeWarning({
          session_id: ctx.session_id,
          code: 'impossible_timestamp',
          severity: 'warn',
          message: `Skipped ${impossibleTs} row(s) with negative or non-numeric timestamp.`,
        }),
      );
    if (duplicates > 0)
      warnings.push(
        makeWarning({
          session_id: ctx.session_id,
          code: 'duplicate_frame_row',
          severity: 'warn',
          message: `Skipped ${duplicates} duplicate (frame, animal, bodypart) row(s).`,
        }),
      );

    warnings.push(...emitLowConfidenceWarnings(rows, ctx));
    warnings.push(...emitCoordinateGapWarnings(rows, ctx));

    return {
      rows,
      warnings,
      bodyparts: Array.from(bodyparts).sort(),
      animals: Array.from(animals).sort(),
      fps: estimateFps(rows),
    } satisfies ImportResult;
  },
};
