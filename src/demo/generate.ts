/**
 * Deterministic synthetic demo data generator.
 *
 * Produces two animals over ~3 minutes at 30 fps with three body parts.
 * Includes an intentional low-confidence span and an intentional missing-
 * data gap so the uncertainty surfaces in the UI and report are visible.
 *
 * The output uses the canonical WelfareTrace pose schema so any parser
 * regression is caught against this file.
 */
import type { Annotation, PoseRow } from '@/core/types';
import { nowIso, uuid } from '@/core/util';

export interface DemoBundle {
  session_id: string;
  video_filename: string;
  fps: number;
  duration_seconds: number;
  poseRows: PoseRow[];
  annotations: Annotation[];
}

const FPS = 30;
const DURATION = 180; // 3 minutes
const ANIMALS = ['animal_alpha', 'animal_beta'];
const BODYPARTS = ['nose', 'spine', 'tail_base'];

// Simple deterministic PRNG (mulberry32) so the demo is reproducible.
function rng(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateDemoBundle(seed = 42): DemoBundle {
  const r = rng(seed);
  const session_id = 'demo_session_001';
  const video_filename = 'demo_clip.mp4';
  const total_frames = FPS * DURATION;
  const rows: PoseRow[] = [];

  // Intentional perturbations
  const LOW_CONF_START = FPS * 60; // 1:00
  const LOW_CONF_END = FPS * 75; // 1:15
  const MISSING_START = FPS * 120; // 2:00
  const MISSING_END = FPS * 125; // 2:05

  for (let f = 0; f < total_frames; f++) {
    const t = f / FPS;
    for (let ai = 0; ai < ANIMALS.length; ai++) {
      const animal_id = ANIMALS[ai];
      // Skip frames in the missing-data window for animal_beta only.
      if (animal_id === 'animal_beta' && f >= MISSING_START && f <= MISSING_END) continue;
      const cx = 320 + 80 * Math.sin(t * 0.5 + ai) + (r() - 0.5) * 4;
      const cy = 240 + 40 * Math.cos(t * 0.35 + ai * 2) + (r() - 0.5) * 4;
      for (let bi = 0; bi < BODYPARTS.length; bi++) {
        const bodypart = BODYPARTS[bi];
        const dx = (bi - 1) * 30 + (r() - 0.5) * 2;
        const dy = (bi - 1) * 10 + (r() - 0.5) * 2;
        let confidence = 0.85 + (r() - 0.5) * 0.1;
        if (f >= LOW_CONF_START && f <= LOW_CONF_END) confidence = 0.35 + (r() - 0.5) * 0.2;
        confidence = Math.max(0, Math.min(1, confidence));
        rows.push({
          session_id,
          video_filename,
          frame: f,
          timestamp_seconds: Number(t.toFixed(4)),
          animal_id,
          bodypart,
          x: Number((cx + dx).toFixed(2)),
          y: Number((cy + dy).toFixed(2)),
          confidence: Number(confidence.toFixed(3)),
        });
      }
    }
  }

  // Pre-baked annotations spanning ≥6 labels including one expert-review-needed.
  const created_at = nowIso();
  const ann = (
    animal_id: string,
    behavior_label: string,
    start_s: number,
    end_s: number,
    observer_confidence: number,
    notes: string,
  ): Annotation => ({
    annotation_id: uuid(),
    session_id,
    animal_id,
    behavior_label,
    start_frame: Math.round(start_s * FPS),
    end_frame: Math.round(end_s * FPS),
    start_time_seconds: start_s,
    end_time_seconds: end_s,
    observer: 'Demo Reviewer',
    observer_confidence,
    notes,
    created_at,
    updated_at: created_at,
    source: 'demo',
  });

  const annotations: Annotation[] = [
    ann('animal_alpha', 'resting', 2, 18, 0.9, 'Lying near enclosure wall.'),
    ann('animal_alpha', 'grooming', 22, 35, 0.85, 'Self-grooming flanks.'),
    ann('animal_alpha', 'feeding', 38, 52, 0.95, 'Bowl A.'),
    ann('animal_beta', 'play', 12, 28, 0.7, 'Bouncy approach to alpha.'),
    ann('animal_beta', 'huddling', 40, 58, 0.8, 'Contact with alpha.'),
    ann('animal_alpha', 'pacing', 80, 110, 0.55,
        'Possible welfare-relevant observation; requires human interpretation. Path repeats along wall.'),
    ann('animal_beta', 'restlessness', 88, 100, 0.6, 'Frequent posture changes.'),
    ann('animal_alpha', 'drinking', 132, 140, 0.9, 'Bottle B.'),
    ann('animal_beta', 'resting', 130, 160, 0.85, ''),
    ann('animal_alpha', 'unknown', 145, 152, 0.4, 'Occluded by enrichment object.'),
    ann('animal_beta', 'grooming', 162, 174, 0.85, ''),
    ann('animal_alpha', 'isolation', 158, 178, 0.6,
        'Distance from beta exceeds baseline; expert review needed.'),
  ];

  return {
    session_id,
    video_filename,
    fps: FPS,
    duration_seconds: DURATION,
    poseRows: rows,
    annotations,
  };
}

/** Serialise a `DemoBundle` to the canonical WelfareTrace CSV string. */
export function bundleToCsv(b: DemoBundle): string {
  const header =
    'session_id,video_filename,frame,timestamp_seconds,animal_id,bodypart,x,y,confidence\n';
  const lines = b.poseRows.map(
    (r) =>
      `${r.session_id},${r.video_filename},${r.frame},${r.timestamp_seconds},${r.animal_id},${r.bodypart},${r.x},${r.y},${r.confidence}`,
  );
  return header + lines.join('\n') + '\n';
}
