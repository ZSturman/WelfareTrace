/**
 * Helpers for loading real-dataset demo CSVs that ship with the app.
 *
 * Every demo CSV is bundled in the repository under `examples/demo/` and
 * imported via Vite's `?url` suffix so it is served from the same origin
 * the app itself is served from. The runtime never makes a third-party
 * network request — the only network step is the optional, build-time
 * `npm run fetch-demo-data` that regenerates these CSVs from upstream.
 *
 * Sources: see `examples/demo/PROVENANCE.json` for URL, sha256, license,
 * and citation per source.
 */
import calms21PoseUrl from '../../examples/demo/calms21_pose.csv?url';
import calms21AnnotationsUrl from '../../examples/demo/calms21_annotations.csv?url';
import dlcOpenfieldPoseUrl from '../../examples/demo/dlc_openfield_pose.csv?url';
import { welfareTraceCsvImporter } from '@/importers/welfaretrace-csv';
import type { ImportResult } from '@/importers/base';
import type { Annotation } from '@/core/types';
import { nowIso, uuid } from '@/core/util';

export const REAL_DEMO_URLS = {
  calms21Pose: calms21PoseUrl,
  calms21Annotations: calms21AnnotationsUrl,
  dlcOpenfieldPose: dlcOpenfieldPoseUrl,
};

/** Fetch a bundled CSV (same origin) and parse it through the canonical importer. */
export async function loadBundledPoseCsv(
  url: string,
  filename: string,
  session_id: string,
  lowConfidenceThreshold = 0.6,
): Promise<{ result: ImportResult; text: string }> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(
      `Could not load bundled demo CSV ${filename} (HTTP ${res.status}). Run \`npm run fetch-demo-data\` to regenerate it.`,
    );
  }
  const text = await res.text();
  const file = new File([text], filename, { type: 'text/csv' });
  const result = await welfareTraceCsvImporter.parse(file, {
    session_id,
    lowConfidenceThreshold,
    coordinateGapFrames: 30,
  });
  return { result, text };
}

/** Minimal CSV-line parser that supports the single double-quote-escaped notes field. */
function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (inQuotes) {
      if (c === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') {
        inQuotes = false;
      } else {
        cur += c;
      }
    } else {
      if (c === '"') inQuotes = true;
      else if (c === ',') {
        out.push(cur);
        cur = '';
      } else cur += c;
    }
  }
  out.push(cur);
  return out;
}

/**
 * Parse the paired CalMS21 annotations CSV into `Annotation` records for a
 * given session. Expected header:
 *   animal_id,behavior_label,start_frame,end_frame,
 *   start_time_seconds,end_time_seconds,observer_confidence,notes
 */
export async function loadBundledAnnotationsCsv(
  url: string,
  session_id: string,
  observer: string,
): Promise<Annotation[]> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(
      `Could not load bundled annotations CSV (HTTP ${res.status}). Run \`npm run fetch-demo-data\` to regenerate.`,
    );
  }
  const text = await res.text();
  const lines = text.replace(/\r\n/g, '\n').split('\n').filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const now = nowIso();
  const out: Annotation[] = [];
  for (let i = 1; i < lines.length; i++) {
    const f = splitCsvLine(lines[i]);
    if (f.length < 8) continue;
    out.push({
      annotation_id: uuid(),
      session_id,
      animal_id: f[0],
      behavior_label: f[1],
      start_frame: Number(f[2]),
      end_frame: Number(f[3]),
      start_time_seconds: Number(f[4]),
      end_time_seconds: Number(f[5]),
      observer,
      observer_confidence: Number(f[6]),
      notes: f[7],
      created_at: now,
      updated_at: now,
      source: 'imported',
    });
  }
  return out;
}
