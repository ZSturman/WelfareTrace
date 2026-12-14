#!/usr/bin/env tsx
/**
 * Generates example exports under examples/exports/ from the deterministic
 * demo bundle: report.md, report.html, and a project-bundle.json.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { generateDemoBundle, bundleToCsv } from '../src/demo/generate';
import { buildReport } from '../src/core/report';
import { getDefaultEthogram, DEFAULT_ETHOGRAM_ID } from '../src/core/default-ethogram';
import { nowIso, sha256 } from '../src/core/util';
import {
  emitCoordinateGapWarnings,
  emitLowConfidenceWarnings,
  makeWarning,
} from '../src/importers/base';
import type { Animal, ImportWarning, Project, Session } from '../src/core/types';

const b = generateDemoBundle();
const outDir = resolve('examples/exports');
mkdirSync(outDir, { recursive: true });

const now = nowIso();
const project: Project = {
  project_id: 'demo_project',
  name: 'WelfareTrace Demo',
  description:
    'Synthetic two-animal demo session with an intentional low-confidence span and an intentional missing-data gap.',
  default_ethogram_id: DEFAULT_ETHOGRAM_ID,
  observer_name: 'Demo Reviewer',
  created_at: now,
  updated_at: now,
};

const csv = bundleToCsv(b);
const source_sha256 = await sha256(csv);

const session: Session = {
  session_id: b.session_id,
  project_id: project.project_id,
  name: 'Demo session — two animals, 3 minutes',
  source_filename: 'demo_clip_pose.csv',
  source_format: 'welfaretrace-csv',
  source_sha256,
  video_filename: b.video_filename,
  fps: b.fps,
  total_frames: b.fps * b.duration_seconds,
  duration_seconds: b.duration_seconds,
  ethogram_id: DEFAULT_ETHOGRAM_ID,
  notes:
    'Bundled synthetic data — intentionally contains a low-confidence tracking span and a missing-data gap so reviewers can see how WelfareTrace surfaces uncertainty.',
  imported_at: now,
};

const animals: Animal[] = ['animal_alpha', 'animal_beta'].map((animal_id) => ({
  animal_id,
  session_id: session.session_id,
  display_name: animal_id.replace('animal_', '').toUpperCase(),
  bodyparts: ['nose', 'spine', 'tail_base'],
  frame_count: b.fps * b.duration_seconds,
}));

const ctx = {
  session_id: session.session_id,
  lowConfidenceThreshold: 0.6,
  coordinateGapFrames: 30,
};
const warnings: ImportWarning[] = [
  makeWarning({
    session_id: session.session_id,
    code: 'parser_best_effort',
    severity: 'info',
    message:
      'Synthetic demo data — for demonstration only. Not a real animal observation.',
  }),
  ...emitLowConfidenceWarnings(b.poseRows, ctx),
  ...emitCoordinateGapWarnings(b.poseRows, ctx),
];

const ethogram = getDefaultEthogram();

const { markdown, html } = buildReport({
  project,
  session,
  ethogram,
  annotations: b.annotations,
  warnings,
  poseRows: b.poseRows,
});

writeFileSync(resolve(outDir, 'report.md'), markdown);
writeFileSync(resolve(outDir, 'report.html'), html);

const bundle = {
  schema_version: '1.0',
  project,
  sessions: [session],
  animals,
  ethograms: [ethogram],
  annotations: b.annotations,
  warnings,
  pose_rows: [], // omitted from JSON example for size; see the demo CSV.
};
writeFileSync(
  resolve(outDir, 'project-bundle.json'),
  JSON.stringify(bundle, null, 2),
);

// eslint-disable-next-line no-console
console.log(
  `Wrote report.md, report.html, project-bundle.json under ${outDir}`,
);
