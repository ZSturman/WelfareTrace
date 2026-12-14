/**
 * Demo loaders. Three flavors:
 *
 *  1. `loadCalms21Demo` — real mouse social-interaction data from the
 *     Caltech CalMS21 dataset (CC-BY-4.0). Two mice × 7 keypoints, with
 *     real human-annotator behavior labels (attack / investigation /
 *     mount / other) run-length-encoded into annotation spans.
 *
 *  2. `loadDlcOpenfieldDemo` — real single-mouse open-field pose from
 *     the DeepLabCut `openfield-Pranav` example dataset (Apache-2.0).
 *     Pose only — no upstream behavior labels. Designed to demonstrate
 *     the "import → review warnings → annotate from scratch" workflow.
 *
 *  3. `loadSyntheticDemo` — deterministically-generated two-animal data
 *     with an engineered low-confidence span and an engineered missing-
 *     data gap. Demonstrates how WelfareTrace surfaces uncertainty.
 *
 * Each loader is idempotent: re-running it replaces the demo project's
 * sessions and warnings but does not duplicate. The default ethogram
 * (and the CalMS21 ethogram for that demo) are seeded once per call.
 *
 * Provenance, license, and citation for every real source live in
 * `examples/demo/PROVENANCE.json` and are surfaced in the demo session's
 * notes field and in the About page references list.
 */
import type { StorageAdapter } from '@/storage';
import {
  type Animal,
  type Ethogram,
  type ImportWarning,
  type Project,
  type Session,
} from '@/core/types';
import {
  getDefaultEthogram,
  DEFAULT_ETHOGRAM_ID,
} from '@/core/default-ethogram';
import { getCalms21Ethogram, CALMS21_ETHOGRAM_ID } from '@/core/ethograms/calms21';
import { nowIso, sha256 } from '@/core/util';
import { generateDemoBundle, bundleToCsv } from './generate';
import {
  emitCoordinateGapWarnings,
  emitLowConfidenceWarnings,
  makeWarning,
} from '@/importers/base';
import {
  loadBundledAnnotationsCsv,
  loadBundledPoseCsv,
  REAL_DEMO_URLS,
} from './realData';

/* ------------------------------------------------------------------ */
/* Shared metadata                                                     */
/* ------------------------------------------------------------------ */

export const DEMO_PROJECT_IDS = {
  calms21: 'demo_calms21',
  dlcOpenfield: 'demo_dlc_openfield',
  synthetic: 'demo_synthetic',
} as const;

export type DemoKind = keyof typeof DEMO_PROJECT_IDS;

export interface DemoLoadResult {
  project: Project;
  session: Session;
}

/* ------------------------------------------------------------------ */
/* 1. CalMS21                                                          */
/* ------------------------------------------------------------------ */

const CALMS21_SESSION_ID = 'calms21_mouse071_first30s';

export async function loadCalms21Demo(storage: StorageAdapter): Promise<DemoLoadResult> {
  const { result, text } = await loadBundledPoseCsv(
    REAL_DEMO_URLS.calms21Pose,
    'calms21_pose.csv',
    CALMS21_SESSION_ID,
  );
  const source_sha256 = await sha256(text);
  const now = nowIso();

  await ensureEthograms(storage, [getCalms21Ethogram(), getDefaultEthogram()]);

  const project: Project = {
    project_id: DEMO_PROJECT_IDS.calms21,
    name: 'Demo — CalMS21 mouse social interaction',
    description:
      'Real mouse dyadic social-interaction data from the Caltech CalMS21 dataset (Sun et al. 2021; CC-BY-4.0). First 30 s of test sequence mouse071_task1_annotator1. Behavior labels are from a single human annotator.',
    default_ethogram_id: CALMS21_ETHOGRAM_ID,
    observer_name: 'CalMS21 annotator-id_0',
    created_at: now,
    updated_at: now,
  };
  await storage.upsertProject(project);

  const totalFrames =
    result.rows.length === 0 ? 0 : Math.max(...result.rows.map((r) => r.frame)) + 1;
  const durationSeconds =
    result.rows.length === 0 ? 0 : Math.max(...result.rows.map((r) => r.timestamp_seconds));
  const session: Session = {
    session_id: CALMS21_SESSION_ID,
    project_id: project.project_id,
    name: 'CalMS21 · mouse071 · first 30 s',
    source_filename: 'calms21_pose.csv',
    source_format: 'welfaretrace-csv',
    source_sha256,
    video_filename: 'calms21_mouse071_task1_annotator1.mp4',
    fps: result.fps ?? 30,
    total_frames: totalFrames,
    duration_seconds: durationSeconds,
    ethogram_id: CALMS21_ETHOGRAM_ID,
    notes:
      'Source: Caltech CalMS21 (Sun et al. 2021), licensed CC-BY-4.0. Real two-mouse pose and human-annotator behavior labels — interpretation for any specific study still requires human expert review. CalMS21 distributes ground-truth pose without per-frame confidence, so every row records confidence = 1.0.',
    imported_at: now,
  };
  await replaceSession(storage, session);

  await storage.bulkAddPoseRows(result.rows);

  const animals: Animal[] = result.animals.map((id) => ({
    animal_id: id,
    session_id: session.session_id,
    display_name: id === 'resident' ? 'Resident' : id === 'intruder' ? 'Intruder' : id,
    bodyparts: result.bodyparts,
    frame_count: totalFrames,
  }));
  await storage.upsertAnimals(animals);

  const annotations = await loadBundledAnnotationsCsv(
    REAL_DEMO_URLS.calms21Annotations,
    session.session_id,
    'CalMS21 annotator-id_0',
  );
  for (const a of annotations) await storage.upsertAnnotation(a);

  const provenanceWarning = makeWarning({
    session_id: session.session_id,
    code: 'parser_best_effort',
    severity: 'info',
    message:
      'Real CalMS21 data — labels (attack/investigation/mount/other) were assigned by a single human annotator and apply to the resident–intruder dyad. Treat any welfare interpretation as requiring human review.',
  });
  await storage.addWarnings([provenanceWarning, ...result.warnings]);

  return { project, session };
}

/* ------------------------------------------------------------------ */
/* 2. DeepLabCut openfield                                             */
/* ------------------------------------------------------------------ */

const DLC_SESSION_ID = 'dlc_openfield_m4s1';

export async function loadDlcOpenfieldDemo(
  storage: StorageAdapter,
): Promise<DemoLoadResult> {
  const { result, text } = await loadBundledPoseCsv(
    REAL_DEMO_URLS.dlcOpenfieldPose,
    'dlc_openfield_pose.csv',
    DLC_SESSION_ID,
  );
  const source_sha256 = await sha256(text);
  const now = nowIso();

  await ensureEthograms(storage, [getDefaultEthogram()]);

  const project: Project = {
    project_id: DEMO_PROJECT_IDS.dlcOpenfield,
    name: 'Demo — DeepLabCut openfield (single mouse)',
    description:
      'Real single-mouse open-field pose from the DeepLabCut openfield-Pranav example dataset (Mathis et al. 2018; LGPL-3.0). Ground-truth human-labelled keypoints — no behavior annotations upstream, so this demo is the place to practise the annotation workflow.',
    default_ethogram_id: DEFAULT_ETHOGRAM_ID,
    observer_name: '',
    created_at: now,
    updated_at: now,
  };
  await storage.upsertProject(project);

  const totalFrames =
    result.rows.length === 0 ? 0 : Math.max(...result.rows.map((r) => r.frame)) + 1;
  const durationSeconds =
    result.rows.length === 0 ? 0 : Math.max(...result.rows.map((r) => r.timestamp_seconds));
  const session: Session = {
    session_id: DLC_SESSION_ID,
    project_id: project.project_id,
    name: 'DLC openfield · m4s1 · 116 frames',
    source_filename: 'dlc_openfield_pose.csv',
    source_format: 'welfaretrace-csv',
    source_sha256,
    video_filename: 'm4s1.mp4',
    fps: result.fps ?? 30,
    total_frames: totalFrames,
    duration_seconds: durationSeconds,
    ethogram_id: DEFAULT_ETHOGRAM_ID,
    notes:
      'Source: DeepLabCut openfield-Pranav example (Mathis et al. 2018), distributed with the DeepLabCut repository under LGPL-3.0. Ground-truth human-labelled keypoints — confidence is 1.0 because the upstream CSV records labels, not model predictions. No upstream behavior annotations.',
    imported_at: now,
  };
  await replaceSession(storage, session);

  await storage.bulkAddPoseRows(result.rows);

  const animals: Animal[] = result.animals.map((id) => ({
    animal_id: id,
    session_id: session.session_id,
    display_name: 'm4s1 mouse',
    bodyparts: result.bodyparts,
    frame_count: totalFrames,
  }));
  await storage.upsertAnimals(animals);

  await storage.addWarnings([
    makeWarning({
      session_id: session.session_id,
      code: 'parser_best_effort',
      severity: 'info',
      message:
        'Real DeepLabCut openfield-Pranav data. No behavior annotations were supplied upstream — use the Annotate page to practise the annotation workflow on a real video.',
    }),
    ...result.warnings,
  ]);

  return { project, session };
}

/* ------------------------------------------------------------------ */
/* 3. Synthetic uncertainty showcase                                   */
/* ------------------------------------------------------------------ */

export async function loadSyntheticDemo(storage: StorageAdapter): Promise<DemoLoadResult> {
  const bundle = generateDemoBundle();
  const csv = bundleToCsv(bundle);
  const source_sha256 = await sha256(csv);
  const now = nowIso();

  await ensureEthograms(storage, [getDefaultEthogram()]);

  const project: Project = {
    project_id: DEMO_PROJECT_IDS.synthetic,
    name: 'Demo — synthetic uncertainty showcase',
    description:
      'Deterministically generated two-animal session that intentionally contains a low-confidence tracking span and a missing-data gap so reviewers can see how WelfareTrace surfaces uncertainty in the timeline, warnings, and report.',
    default_ethogram_id: DEFAULT_ETHOGRAM_ID,
    observer_name: 'Demo Reviewer',
    created_at: now,
    updated_at: now,
  };
  await storage.upsertProject(project);

  const session: Session = {
    session_id: bundle.session_id,
    project_id: project.project_id,
    name: 'Synthetic · two animals · 3 minutes',
    source_filename: 'welfaretrace_demo.csv',
    source_format: 'welfaretrace-csv',
    source_sha256,
    video_filename: bundle.video_filename,
    fps: bundle.fps,
    total_frames: bundle.fps * bundle.duration_seconds,
    duration_seconds: bundle.duration_seconds,
    ethogram_id: DEFAULT_ETHOGRAM_ID,
    notes:
      'Synthetic data — for demonstration only, not a real animal observation. Contains an engineered low-confidence span and a missing-data gap.',
    imported_at: now,
  };
  await replaceSession(storage, session);

  await storage.bulkAddPoseRows(bundle.poseRows);

  const animals: Animal[] = ['animal_alpha', 'animal_beta'].map((animal_id) => ({
    animal_id,
    session_id: session.session_id,
    display_name: animal_id.replace('animal_', '').toUpperCase(),
    bodyparts: ['nose', 'spine', 'tail_base'],
    frame_count: bundle.fps * bundle.duration_seconds,
  }));
  await storage.upsertAnimals(animals);

  for (const a of bundle.annotations) await storage.upsertAnnotation(a);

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
    ...emitLowConfidenceWarnings(bundle.poseRows, ctx),
    ...emitCoordinateGapWarnings(bundle.poseRows, ctx),
  ];
  await storage.addWarnings(warnings);

  return { project, session };
}

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

async function ensureEthograms(
  storage: StorageAdapter,
  ethograms: Ethogram[],
): Promise<void> {
  for (const e of ethograms) {
    const existing = await storage.getEthogram(e.ethogram_id);
    if (!existing) await storage.upsertEthogram(e);
  }
}

async function replaceSession(storage: StorageAdapter, session: Session): Promise<void> {
  await storage.upsertSession(session);
  await storage.deletePoseForSession(session.session_id);
  await storage.clearWarningsForSession(session.session_id);
}

/* ------------------------------------------------------------------ */
/* Back-compat shims                                                   */
/* ------------------------------------------------------------------ */

/**
 * @deprecated Prefer `loadCalms21Demo`, `loadDlcOpenfieldDemo`, or
 *   `loadSyntheticDemo`. Kept so older callers keep compiling.
 */
export async function loadDemoData(storage: StorageAdapter): Promise<DemoLoadResult> {
  return loadSyntheticDemo(storage);
}

export const DEMO_PROJECT_ID = DEMO_PROJECT_IDS.synthetic;
