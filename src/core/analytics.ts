/**
 * Pure aggregation functions over annotations + pose rows.
 *
 * Everything here is deterministic given the same inputs and is therefore
 * safe to use both in the dashboard and the report builder.
 */
import type { Annotation, PoseRow, ImportWarning } from './types';

export interface BehaviorSummaryRow {
  behavior_label: string;
  count: number;
  total_duration_seconds: number;
  mean_observer_confidence: number;
}

export interface AnimalSummaryRow {
  animal_id: string;
  annotation_count: number;
  total_duration_seconds: number;
  observed_behaviors: string[];
}

export interface ConfidenceSpan {
  animal_id: string;
  start_frame: number;
  end_frame: number;
  start_time_seconds: number;
  end_time_seconds: number;
  mean_confidence: number;
}

export function summariseByBehavior(annotations: Annotation[]): BehaviorSummaryRow[] {
  const m = new Map<string, BehaviorSummaryRow>();
  for (const a of annotations) {
    const r =
      m.get(a.behavior_label) ??
      ({
        behavior_label: a.behavior_label,
        count: 0,
        total_duration_seconds: 0,
        mean_observer_confidence: 0,
      } satisfies BehaviorSummaryRow);
    const dur = Math.max(0, a.end_time_seconds - a.start_time_seconds);
    // Running mean — kept exact within float precision.
    r.mean_observer_confidence =
      (r.mean_observer_confidence * r.count + a.observer_confidence) / (r.count + 1);
    r.count += 1;
    r.total_duration_seconds += dur;
    m.set(a.behavior_label, r);
  }
  return Array.from(m.values()).sort((a, b) => b.total_duration_seconds - a.total_duration_seconds);
}

export function summariseByAnimal(annotations: Annotation[]): AnimalSummaryRow[] {
  const m = new Map<string, AnimalSummaryRow>();
  for (const a of annotations) {
    const r =
      m.get(a.animal_id) ??
      ({
        animal_id: a.animal_id,
        annotation_count: 0,
        total_duration_seconds: 0,
        observed_behaviors: [],
      } satisfies AnimalSummaryRow);
    r.annotation_count += 1;
    r.total_duration_seconds += Math.max(0, a.end_time_seconds - a.start_time_seconds);
    if (!r.observed_behaviors.includes(a.behavior_label)) {
      r.observed_behaviors.push(a.behavior_label);
    }
    m.set(a.animal_id, r);
  }
  return Array.from(m.values()).sort((a, b) => a.animal_id.localeCompare(b.animal_id));
}

/**
 * Detect contiguous spans where mean confidence across body parts for an
 * animal drops below `threshold` for at least `minLengthFrames` frames.
 *
 * This is *the* uncertainty surface the UI and report show — it is not
 * derived from annotations, only from imported pose data.
 */
export function detectLowConfidenceSpans(
  rows: PoseRow[],
  options: { threshold?: number; minLengthFrames?: number } = {},
): ConfidenceSpan[] {
  const threshold = options.threshold ?? 0.6;
  const minLength = options.minLengthFrames ?? 3;

  // Group by animal then by frame: mean confidence across body parts.
  const byAnimal = new Map<string, Map<number, { sum: number; n: number; t: number }>>();
  for (const r of rows) {
    let perFrame = byAnimal.get(r.animal_id);
    if (!perFrame) {
      perFrame = new Map();
      byAnimal.set(r.animal_id, perFrame);
    }
    const slot = perFrame.get(r.frame) ?? { sum: 0, n: 0, t: r.timestamp_seconds };
    slot.sum += r.confidence;
    slot.n += 1;
    perFrame.set(r.frame, slot);
  }

  const spans: ConfidenceSpan[] = [];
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
      if (length >= minLength) {
        spans.push({
          animal_id,
          start_frame: runStart,
          end_frame: endFrame,
          start_time_seconds: runStartT,
          end_time_seconds: endT,
          mean_confidence: runN > 0 ? runSum / runN : 0,
        });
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
  spans.sort(
    (a, b) =>
      a.animal_id.localeCompare(b.animal_id) || a.start_frame - b.start_frame,
  );
  return spans;
}

export interface SessionStats {
  total_frames: number;
  duration_seconds: number;
  animals: string[];
  bodyparts: string[];
  fps: number | null;
}

export function computeSessionStats(rows: PoseRow[]): SessionStats {
  if (rows.length === 0) {
    return { total_frames: 0, duration_seconds: 0, animals: [], bodyparts: [], fps: null };
  }
  let maxFrame = 0;
  let maxT = 0;
  const animals = new Set<string>();
  const bodyparts = new Set<string>();
  for (const r of rows) {
    if (r.frame > maxFrame) maxFrame = r.frame;
    if (r.timestamp_seconds > maxT) maxT = r.timestamp_seconds;
    animals.add(r.animal_id);
    bodyparts.add(r.bodypart);
  }
  const total_frames = maxFrame + 1;
  const fps = maxT > 0 ? Math.round((maxFrame / maxT) * 100) / 100 : null;
  return {
    total_frames,
    duration_seconds: maxT,
    animals: Array.from(animals).sort(),
    bodyparts: Array.from(bodyparts).sort(),
    fps,
  };
}

export function countWarningsBySeverity(warnings: ImportWarning[]): Record<string, number> {
  const out: Record<string, number> = { info: 0, warn: 0, error: 0 };
  for (const w of warnings) out[w.severity] = (out[w.severity] ?? 0) + 1;
  return out;
}
