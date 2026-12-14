import { describe, it, expect } from 'vitest';
import {
  summariseByBehavior,
  summariseByAnimal,
  detectLowConfidenceSpans,
  computeSessionStats,
  countWarningsBySeverity,
} from '@/core/analytics';
import type { Annotation, PoseRow, ImportWarning } from '@/core/types';

const ann = (
  i: number,
  animal: string,
  label: string,
  start: number,
  end: number,
  conf = 0.8,
): Annotation => ({
  annotation_id: `00000000-0000-0000-0000-${String(i).padStart(12, '0')}`,
  session_id: 's1',
  animal_id: animal,
  behavior_label: label,
  start_frame: Math.round(start * 30),
  end_frame: Math.round(end * 30),
  start_time_seconds: start,
  end_time_seconds: end,
  observer: 'obs',
  observer_confidence: conf,
  notes: '',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  source: 'human',
});

const row = (
  animal: string,
  bodypart: string,
  frame: number,
  conf: number,
): PoseRow => ({
  session_id: 's1',
  video_filename: '',
  frame,
  timestamp_seconds: frame / 30,
  animal_id: animal,
  bodypart,
  x: 0,
  y: 0,
  confidence: conf,
});

describe('summariseByBehavior', () => {
  it('aggregates count, duration, and running-mean confidence', () => {
    const out = summariseByBehavior([
      ann(1, 'a', 'rest', 0, 2, 0.8),
      ann(2, 'a', 'rest', 5, 10, 0.6),
      ann(3, 'b', 'play', 1, 3, 0.9),
    ]);
    expect(out).toHaveLength(2);
    const rest = out.find((r) => r.behavior_label === 'rest')!;
    expect(rest.count).toBe(2);
    expect(rest.total_duration_seconds).toBe(7);
    expect(rest.mean_observer_confidence).toBeCloseTo(0.7, 5);
    expect(out[0].behavior_label).toBe('rest'); // sorted by duration desc
  });

  it('returns empty array for no input', () => {
    expect(summariseByBehavior([])).toEqual([]);
  });
});

describe('summariseByAnimal', () => {
  it('lists unique behaviors per animal', () => {
    const out = summariseByAnimal([
      ann(1, 'a', 'rest', 0, 1),
      ann(2, 'a', 'play', 1, 2),
      ann(3, 'a', 'rest', 3, 4),
    ]);
    expect(out).toHaveLength(1);
    expect(out[0].annotation_count).toBe(3);
    expect(out[0].observed_behaviors.sort()).toEqual(['play', 'rest']);
  });
});

describe('detectLowConfidenceSpans', () => {
  it('detects a contiguous low-confidence span >= minLength', () => {
    const rows: PoseRow[] = [];
    for (let f = 0; f < 10; f++) rows.push(row('a', 'nose', f, 0.9));
    for (let f = 10; f < 16; f++) rows.push(row('a', 'nose', f, 0.3));
    for (let f = 16; f < 20; f++) rows.push(row('a', 'nose', f, 0.9));

    const spans = detectLowConfidenceSpans(rows, { threshold: 0.6, minLengthFrames: 3 });
    expect(spans).toHaveLength(1);
    expect(spans[0]).toMatchObject({
      animal_id: 'a',
      start_frame: 10,
      end_frame: 15,
    });
    expect(spans[0].mean_confidence).toBeCloseTo(0.3, 5);
  });

  it('skips runs shorter than minLengthFrames', () => {
    const rows: PoseRow[] = [];
    for (let f = 0; f < 5; f++) rows.push(row('a', 'nose', f, 0.9));
    rows.push(row('a', 'nose', 5, 0.2)); // one-frame dip
    for (let f = 6; f < 10; f++) rows.push(row('a', 'nose', f, 0.9));
    expect(detectLowConfidenceSpans(rows, { minLengthFrames: 3 })).toHaveLength(0);
  });

  it('averages bodyparts per frame before thresholding', () => {
    // mean of 0.9 and 0.1 = 0.5 < threshold 0.6
    const rows: PoseRow[] = [];
    for (let f = 0; f < 4; f++) {
      rows.push(row('a', 'nose', f, 0.9));
      rows.push(row('a', 'tail', f, 0.1));
    }
    const spans = detectLowConfidenceSpans(rows, { threshold: 0.6, minLengthFrames: 3 });
    expect(spans).toHaveLength(1);
    expect(spans[0].mean_confidence).toBeCloseTo(0.5, 5);
  });

  it('separates spans by animal', () => {
    const rows: PoseRow[] = [];
    for (let f = 0; f < 5; f++) rows.push(row('a', 'nose', f, 0.2));
    for (let f = 0; f < 5; f++) rows.push(row('b', 'nose', f, 0.2));
    const spans = detectLowConfidenceSpans(rows, { minLengthFrames: 3 });
    expect(spans.map((s) => s.animal_id).sort()).toEqual(['a', 'b']);
  });
});

describe('computeSessionStats', () => {
  it('derives frame count, duration, fps', () => {
    const rows: PoseRow[] = [];
    for (let f = 0; f <= 90; f++) rows.push(row('a', 'nose', f, 0.9));
    const s = computeSessionStats(rows);
    expect(s.total_frames).toBe(91);
    expect(s.duration_seconds).toBeCloseTo(3, 2);
    expect(s.fps).toBe(30);
    expect(s.animals).toEqual(['a']);
    expect(s.bodyparts).toEqual(['nose']);
  });

  it('returns zeroed stats for empty input', () => {
    expect(computeSessionStats([])).toEqual({
      total_frames: 0,
      duration_seconds: 0,
      animals: [],
      bodyparts: [],
      fps: null,
    });
  });
});

describe('countWarningsBySeverity', () => {
  it('counts by severity bucket', () => {
    const base = { session_id: 's', details: {}, created_at: '2024-01-01T00:00:00Z' } as const;
    const ws: ImportWarning[] = [
      { ...base, warning_id: '11111111-1111-1111-1111-111111111111', code: 'missing_animal_id', severity: 'warn', message: 'x' },
      { ...base, warning_id: '22222222-2222-2222-2222-222222222222', code: 'low_confidence_span', severity: 'info', message: 'x' },
      { ...base, warning_id: '33333333-3333-3333-3333-333333333333', code: 'empty_file', severity: 'error', message: 'x' },
      { ...base, warning_id: '44444444-4444-4444-4444-444444444444', code: 'low_confidence_span', severity: 'info', message: 'x' },
    ];
    expect(countWarningsBySeverity(ws)).toEqual({ info: 2, warn: 1, error: 1 });
  });
});
