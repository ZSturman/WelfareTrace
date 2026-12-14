/**
 * Shared importer interface and helpers.
 *
 * An importer is a small object that knows how to (a) decide whether it
 * might be able to read a given file, and (b) parse the file into a list
 * of `PoseRow`s plus a list of `ImportWarning`s.
 *
 * Importers must never throw on malformed input. They must emit warnings
 * and continue, or return early with an `error`-severity warning. This
 * keeps the import dialog honest: the user always sees *why* something
 * could not be loaded.
 */
import type { PoseRow, ImportWarning } from '@/core/types';
import { nowIso, uuid } from '@/core/util';

export interface ImporterContext {
  session_id: string;
  /** Confidence threshold below which spans are flagged. */
  lowConfidenceThreshold: number;
  /** Frame gap above which a coordinate-gap warning is emitted. */
  coordinateGapFrames: number;
}

export interface ImportResult {
  rows: PoseRow[];
  warnings: ImportWarning[];
  bodyparts: string[];
  animals: string[];
  /** Best-effort detected FPS, or null. */
  fps: number | null;
}

export interface Importer {
  /** Lowercase, kebab-case unique key. */
  key: string;
  label: string;
  /** Return a number in [0,1] estimating how likely this importer can read the file. */
  sniff(file: File, headerSample: string): number;
  parse(file: File, ctx: ImporterContext): Promise<ImportResult>;
}

export function makeWarning(
  partial: Omit<ImportWarning, 'warning_id' | 'created_at' | 'details'> &
    Partial<Pick<ImportWarning, 'details'>>,
): ImportWarning {
  return {
    warning_id: uuid(),
    created_at: nowIso(),
    details: partial.details ?? {},
    ...partial,
  };
}

/** Read a small UTF-8 sample (first ~16KB) for sniffing. */
export async function readHeaderSample(file: File, bytes = 16_384): Promise<string> {
  const blob = file.slice(0, Math.min(bytes, file.size));
  return await blob.text();
}

/**
 * Detect spans of low mean confidence per animal+frame and emit warnings.
 * Operates over already-parsed rows so every importer shares the logic.
 */
export function emitLowConfidenceWarnings(
  rows: PoseRow[],
  ctx: ImporterContext,
): ImportWarning[] {
  const threshold = ctx.lowConfidenceThreshold;
  const byAnimal = new Map<string, Map<number, { sum: number; n: number; t: number }>>();
  for (const r of rows) {
    let m = byAnimal.get(r.animal_id);
    if (!m) {
      m = new Map();
      byAnimal.set(r.animal_id, m);
    }
    const slot = m.get(r.frame) ?? { sum: 0, n: 0, t: r.timestamp_seconds };
    slot.sum += r.confidence;
    slot.n += 1;
    m.set(r.frame, slot);
  }
  const warnings: ImportWarning[] = [];
  for (const [animal_id, perFrame] of byAnimal) {
    const frames = Array.from(perFrame.keys()).sort((a, b) => a - b);
    let runStart: number | null = null;
    let runSum = 0;
    let runN = 0;
    let runStartT = 0;
    let lastT = 0;
    const flush = (endFrame: number, endT: number) => {
      if (runStart === null) return;
      const length = endFrame - runStart + 1;
      if (length >= 3) {
        warnings.push(
          makeWarning({
            session_id: ctx.session_id,
            code: 'low_confidence_span',
            severity: 'warn',
            message: `Low-confidence pose for animal "${animal_id}" frames ${runStart}–${endFrame} (mean ${(runSum / runN).toFixed(2)} < ${threshold.toFixed(2)})`,
            animal_id,
            start_frame: runStart,
            end_frame: endFrame,
            details: {
              mean_confidence: runSum / runN,
              start_time_seconds: runStartT,
              end_time_seconds: endT,
            },
          }),
        );
      }
      runStart = null;
      runSum = 0;
      runN = 0;
    };
    for (const f of frames) {
      const slot = perFrame.get(f)!;
      const mean = slot.sum / slot.n;
      lastT = slot.t;
      if (mean < threshold) {
        if (runStart === null) {
          runStart = f;
          runStartT = slot.t;
        }
        runSum += mean;
        runN += 1;
      } else {
        flush(f - 1, slot.t);
      }
    }
    flush(frames[frames.length - 1] ?? 0, lastT);
  }
  return warnings;
}

/** Detect frame gaps per animal per bodypart larger than ctx.coordinateGapFrames. */
export function emitCoordinateGapWarnings(
  rows: PoseRow[],
  ctx: ImporterContext,
): ImportWarning[] {
  const key = (r: PoseRow) => `${r.animal_id}\u0001${r.bodypart}`;
  const groups = new Map<string, PoseRow[]>();
  for (const r of rows) {
    const g = groups.get(key(r)) ?? [];
    g.push(r);
    groups.set(key(r), g);
  }
  const warnings: ImportWarning[] = [];
  for (const [k, list] of groups) {
    list.sort((a, b) => a.frame - b.frame);
    for (let i = 1; i < list.length; i++) {
      const gap = list[i].frame - list[i - 1].frame;
      if (gap > ctx.coordinateGapFrames) {
        const [animal_id, bodypart] = k.split('\u0001');
        warnings.push(
          makeWarning({
            session_id: ctx.session_id,
            code: 'coordinate_gap',
            severity: 'info',
            message: `Coordinate gap of ${gap} frames for animal "${animal_id}" bodypart "${bodypart}" (frames ${list[i - 1].frame}→${list[i].frame})`,
            animal_id,
            start_frame: list[i - 1].frame,
            end_frame: list[i].frame,
            details: { bodypart, gap_frames: gap },
          }),
        );
      }
    }
  }
  return warnings;
}

/** Best-effort FPS from `(maxFrame / maxTimestamp)`. */
export function estimateFps(rows: PoseRow[]): number | null {
  let maxFrame = 0;
  let maxT = 0;
  for (const r of rows) {
    if (r.frame > maxFrame) maxFrame = r.frame;
    if (r.timestamp_seconds > maxT) maxT = r.timestamp_seconds;
  }
  return maxT > 0 ? Math.round((maxFrame / maxT) * 100) / 100 : null;
}
