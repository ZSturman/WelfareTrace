#!/usr/bin/env tsx
/**
 * Fetches publicly available pose-estimation datasets, verifies their sha256
 * against pinned values, converts each one to the canonical WelfareTrace CSV
 * schema (+ paired annotations CSV where the source has behavior labels), and
 * writes the result under `examples/demo/` together with a `PROVENANCE.json`
 * sidecar that records URL, sha256, license, and citation for every source.
 *
 * Sources fetched (all permissively licensed for redistribution):
 *
 *  1. DeepLabCut "openfield-Pranav" labeled-data CSV
 *     - License: Apache-2.0 (DeepLabCut repository)
 *     - URL: raw.githubusercontent.com/DeepLabCut/DeepLabCut/main/examples/
 *       openfield-Pranav-2018-10-30/labeled-data/m4s1/CollectedData_Pranav.csv
 *     - 116 frames, 1 mouse, 4 keypoints; ground-truth human labels.
 *
 *  2. Caltech Mouse Social Interactions (CalMS21) — task1 test split
 *     - License: CC-BY-4.0
 *     - URL: data.caltech.edu/records/s0vdx-0k302/files/
 *       task1_classic_classification.zip (~436 MB)
 *     - 7 keypoints × 2 mice, frame-level behavior labels (attack /
 *       investigation / mount / other) from a human annotator.
 *     - Only the first 30 s of the first test sequence is sliced and committed.
 *
 * Usage:
 *   npm run fetch-demo-data                   # both sources (downloads ~436 MB)
 *   npm run fetch-demo-data -- --skip-calms21 # only the small DLC sample
 *
 * Re-running with cached downloads is fast: the script keeps the raw
 * downloads under `examples/demo/sources/` (gitignored) and re-verifies
 * the sha256 before re-using them.
 *
 * The runtime app never touches the network. Demo CSVs ship in the
 * repository under `examples/demo/` and are read from the same origin
 * the app is served from.
 */
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  readSync,
  closeSync,
  writeFileSync,
  statSync,
} from 'node:fs';
import { dirname, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname ?? '.', '..');
const DEMO_DIR = resolve(ROOT, 'examples/demo');
const SOURCES_DIR = resolve(DEMO_DIR, 'sources');

interface Provenance {
  generated_at: string;
  generator: string;
  sources: Array<{
    id: string;
    url: string;
    sha256: string;
    license: string;
    citation: string;
    derived_files: string[];
    notes?: string;
  }>;
}

const args = new Set(process.argv.slice(2));
const SKIP_CALMS21 = args.has('--skip-calms21');

function sha256File(path: string): string {
  const h = createHash('sha256');
  h.update(readFileSync(path));
  return h.digest('hex');
}

function ensureDir(p: string): void {
  mkdirSync(p, { recursive: true });
}

async function download(url: string, dest: string, expectedSha?: string): Promise<void> {
  if (existsSync(dest) && expectedSha) {
    const actual = sha256File(dest);
    if (actual === expectedSha) {
      console.log(`  cached  ${dest}  sha256 ${actual.slice(0, 12)}…`);
      return;
    }
    console.warn(`  cached file checksum mismatch, re-downloading: ${dest}`);
  }
  console.log(`  fetch   ${url}`);
  ensureDir(dirname(dest));
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(dest, buf);
  const actual = sha256File(dest);
  if (expectedSha && actual !== expectedSha) {
    throw new Error(
      `Checksum mismatch for ${url}\n  expected ${expectedSha}\n  actual   ${actual}`,
    );
  }
  const sizeMb = (statSync(dest).size / (1024 * 1024)).toFixed(1);
  console.log(`  saved   ${dest}  (${sizeMb} MB, sha256 ${actual.slice(0, 12)}…)`);
}

/* ------------------------------------------------------------------ */
/* Source 1: DeepLabCut openfield-Pranav labeled-data                  */
/* ------------------------------------------------------------------ */

const DLC_URL =
  'https://raw.githubusercontent.com/DeepLabCut/DeepLabCut/main/examples/openfield-Pranav-2018-10-30/labeled-data/m4s1/CollectedData_Pranav.csv';
const DLC_SHA = '4772b40c61d368ac29f283483719e4ea3be5d38a52dabcc414aae0c8699fd9c7';
const DLC_FPS = 30; // openfield-Pranav was filmed at 30 fps; documented in DLC config.yaml

async function convertDlcOpenfield(): Promise<{ csv: string; rows: number }> {
  const raw = resolve(SOURCES_DIR, 'dlc_openfield_CollectedData_Pranav.csv');
  await download(DLC_URL, raw, DLC_SHA);

  const text = readFileSync(raw, 'utf-8');
  const lines = text.replace(/\r\n/g, '\n').split('\n').filter((l) => l.trim().length > 0);
  // Three-row DLC header: scorer / bodyparts / coords.
  const bpRow = lines[1].split(',').slice(1);
  const coordsRow = lines[2].split(',').slice(1);
  const dataRows = lines.slice(3);

  type Col = { bodypart: string; axis: 'x' | 'y' };
  const cols: Col[] = bpRow.map((bp, i) => ({
    bodypart: bp.trim(),
    axis: coordsRow[i].trim() as 'x' | 'y',
  }));

  const out: string[] = ['session_id,video_filename,frame,timestamp_seconds,animal_id,bodypart,x,y,confidence'];
  let emitted = 0;
  for (const line of dataRows) {
    const fields = line.split(',');
    const fname = fields[0]; // e.g. labeled-data/m4s1/img0000.png
    const m = fname.match(/img(\d+)\.(?:png|jpg|jpeg)/i);
    if (!m) continue;
    const frame = parseInt(m[1], 10);
    const ts = (frame / DLC_FPS).toFixed(4);
    // Group x/y per bodypart.
    const perBp = new Map<string, { x?: string; y?: string }>();
    for (let i = 0; i < cols.length; i++) {
      const v = fields[i + 1];
      if (v === undefined || v === '') continue;
      const num = Number(v);
      if (!Number.isFinite(num)) continue;
      const slot = perBp.get(cols[i].bodypart) ?? {};
      slot[cols[i].axis] = num.toFixed(3);
      perBp.set(cols[i].bodypart, slot);
    }
    for (const [bp, xy] of perBp) {
      if (xy.x === undefined || xy.y === undefined) continue;
      // Human-labelled ground truth: confidence is 1.0 by construction.
      out.push(
        `dlc_openfield_demo,m4s1.mp4,${frame},${ts},mouse_m4s1,${bp},${xy.x},${xy.y},1.000`,
      );
      emitted++;
    }
  }
  const csv = out.join('\n') + '\n';
  const dest = resolve(DEMO_DIR, 'dlc_openfield_pose.csv');
  writeFileSync(dest, csv);
  console.log(`  wrote   ${dest}  (${emitted} pose rows)`);
  return { csv, rows: emitted };
}

/* ------------------------------------------------------------------ */
/* Source 2: CalMS21 task1 test split                                  */
/* ------------------------------------------------------------------ */

const CALMS21_URL =
  'https://data.caltech.edu/records/s0vdx-0k302/files/task1_classic_classification.zip?download=1';
const CALMS21_SHA = 'f1cd2f46771cc3834020d187604da53e5ff330121f5a816146f14192fb0bf427';
const CALMS21_FPS = 30;
const CALMS21_KEYPOINT_NAMES = [
  'nose',
  'left_ear',
  'right_ear',
  'neck',
  'left_hip',
  'right_hip',
  'tail_base',
];
const CALMS21_LABELS: Record<number, string> = {
  0: 'attack',
  1: 'investigation',
  2: 'mount',
  3: 'other',
};
// Slice 30 s of the first sequence so the committed file stays under ~2 MB.
const CALMS21_SLICE_FRAMES = 30 * CALMS21_FPS;

async function convertCalms21(): Promise<{ csv: string; ann: string; rows: number; annotations: number } | null> {
  const zipPath = resolve(SOURCES_DIR, 'calms21_task1_classic_classification.zip');
  await download(CALMS21_URL, zipPath, CALMS21_SHA);

  // Extract the test JSON to disk via the system `unzip` tool. The full
  // file is ~632 MB; V8's max string length (~512 MB) makes loading it
  // whole into memory impractical, so we land it on disk and then carve
  // out just the first sequence's bytes below.
  const jsonName = 'task1_classic_classification/calms21_task1_test.json';
  const jsonPath = resolve(SOURCES_DIR, 'calms21_task1_test.json');
  if (!existsSync(jsonPath) || statSync(jsonPath).size < 100_000_000) {
    console.log(`  extract ${jsonName}`);
    const child = spawnSync('unzip', ['-p', zipPath, jsonName], {
      maxBuffer: 0,
      stdio: ['ignore', openSync(jsonPath, 'w'), 'inherit'],
    });
    if (child.status !== 0) {
      throw new Error(`unzip exited with status ${child.status} — is the \`unzip\` command available on PATH?`);
    }
  } else {
    console.log(`  cached  ${jsonPath}  (${(statSync(jsonPath).size / (1024 * 1024)).toFixed(1)} MB)`);
  }

  // Locate the byte range covering only the first sequence within the
  // first annotator. We scan for the second occurrence of the CalMS21
  // sequence-key pattern (`"task1/test/mouse###_task1_annotator1"`) and
  // truncate right before it, then close the outer braces so the slice
  // is valid JSON.
  const fd = openSync(jsonPath, 'r');
  const fileSize = statSync(jsonPath).size;
  // Read at most the first 256 MB — the first sequence's keypoints array
  // is well under that even for the longest CalMS21 test sequence.
  const scanLen = Math.min(fileSize, 256 * 1024 * 1024);
  const scanBuf = Buffer.allocUnsafe(scanLen);
  let read = 0;
  while (read < scanLen) {
    const got = readSync(fd, scanBuf, read, scanLen - read, read);
    if (got === 0) break;
    read += got;
  }
  closeSync(fd);

  const needle = Buffer.from('"task1/test/mouse');
  const pos = scanBuf.indexOf(needle);
  if (pos < 0) throw new Error('CalMS21: could not find sequence key in JSON');
  const secondPos = scanBuf.indexOf(needle, pos + needle.length);
  if (secondPos < 0) {
    throw new Error('CalMS21: only one sequence key found within the first 256 MB scan');
  }
  // Walk back to the comma preceding the second key so the slice ends
  // cleanly at the close of the first sequence's object.
  let cut = secondPos;
  while (cut > 0 && scanBuf[cut] !== 0x2c /* , */) cut--;
  if (cut === 0) throw new Error('CalMS21: failed to locate object separator');

  // Build a valid JSON slice: {"annotator-id_0": { <first seq object> }}
  const sliceStr = scanBuf.subarray(0, cut).toString('utf-8') + '}}';
  console.log(`  parse   ${(sliceStr.length / (1024 * 1024)).toFixed(1)} MB JSON slice (first sequence only)`);
  const parsed = JSON.parse(sliceStr) as Record<
    string,
    Record<string, { annotations: number[]; keypoints: number[][][][] }>
  >;
  const annotators = Object.keys(parsed);
  if (annotators.length === 0) throw new Error('CalMS21 JSON contained no annotator-id keys');
  const annot = parsed[annotators[0]];
  const seqIds = Object.keys(annot);
  if (seqIds.length === 0) throw new Error('CalMS21 sequence map was empty');
  const seqId = seqIds[0]; // e.g. "task1/test/mouse071_task1_annotator1"
  const seq = annot[seqId];

  const totalFrames = seq.annotations.length;
  const sliceEnd = Math.min(totalFrames, CALMS21_SLICE_FRAMES);
  console.log(`  slice   ${seqId} frames 0..${sliceEnd - 1} (of ${totalFrames})`);

  // Keypoints shape: [T][mice=2][xy=2][keypoints=7].
  const out: string[] = ['session_id,video_filename,frame,timestamp_seconds,animal_id,bodypart,x,y,confidence'];
  const animalNames = ['resident', 'intruder'];
  let emitted = 0;
  for (let f = 0; f < sliceEnd; f++) {
    const ts = (f / CALMS21_FPS).toFixed(4);
    const frameKps = seq.keypoints[f];
    if (!frameKps) continue;
    for (let a = 0; a < frameKps.length && a < 2; a++) {
      const xs = frameKps[a][0];
      const ys = frameKps[a][1];
      for (let k = 0; k < CALMS21_KEYPOINT_NAMES.length; k++) {
        const x = xs[k];
        const y = ys[k];
        if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
        // CalMS21 distributes tracked-pose ground truth without per-frame
        // confidence; we record 1.0 to signal the upstream did not provide
        // uncertainty, and document this in the demo loader's warning.
        out.push(
          `calms21_demo,calms21_${seqId.split('/').pop()}.mp4,${f},${ts},${animalNames[a]},${CALMS21_KEYPOINT_NAMES[k]},${x.toFixed(3)},${y.toFixed(3)},1.000`,
        );
        emitted++;
      }
    }
  }
  const csv = out.join('\n') + '\n';
  const csvDest = resolve(DEMO_DIR, 'calms21_pose.csv');
  writeFileSync(csvDest, csv);
  console.log(`  wrote   ${csvDest}  (${emitted} pose rows)`);

  // Run-length encode the integer labels into behavior spans.
  const spans: Array<{ label: string; start: number; end: number }> = [];
  let runStart = 0;
  for (let f = 1; f <= sliceEnd; f++) {
    if (f === sliceEnd || seq.annotations[f] !== seq.annotations[runStart]) {
      const code = seq.annotations[runStart];
      const label = CALMS21_LABELS[code];
      if (label) spans.push({ label, start: runStart, end: f - 1 });
      runStart = f;
    }
  }
  const annHeader =
    'animal_id,behavior_label,start_frame,end_frame,start_time_seconds,end_time_seconds,observer_confidence,notes\n';
  // CalMS21 frame-level labels apply to the dyad as a whole, not to one
  // mouse. Following the dataset's convention we attribute each span to the
  // resident (the focal animal in resident–intruder assays).
  const annLines = spans.map((s) => {
    const startT = (s.start / CALMS21_FPS).toFixed(3);
    const endT = (s.end / CALMS21_FPS).toFixed(3);
    return `resident,${s.label},${s.start},${s.end},${startT},${endT},0.85,"From CalMS21 annotator-id_0; applies to the resident–intruder dyad."`;
  });
  const annCsv = annHeader + annLines.join('\n') + '\n';
  const annDest = resolve(DEMO_DIR, 'calms21_annotations.csv');
  writeFileSync(annDest, annCsv);
  console.log(`  wrote   ${annDest}  (${spans.length} behavior spans)`);

  return { csv, ann: annCsv, rows: emitted, annotations: spans.length };
}

/* ------------------------------------------------------------------ */
/* Provenance sidecar                                                  */
/* ------------------------------------------------------------------ */

function writeProvenance(p: Provenance): void {
  const dest = resolve(DEMO_DIR, 'PROVENANCE.json');
  writeFileSync(dest, JSON.stringify(p, null, 2) + '\n');
  console.log(`  wrote   ${dest}`);
}

/* ------------------------------------------------------------------ */
/* Main                                                                */
/* ------------------------------------------------------------------ */

async function main(): Promise<void> {
  ensureDir(DEMO_DIR);
  ensureDir(SOURCES_DIR);

  console.log('\n[1/2] DeepLabCut openfield-Pranav labeled-data');
  const dlc = await convertDlcOpenfield();

  let calms: Awaited<ReturnType<typeof convertCalms21>> | null = null;
  if (SKIP_CALMS21) {
    console.log('\n[2/2] CalMS21 — skipped (--skip-calms21)');
  } else {
    console.log('\n[2/2] CalMS21 task1 test split (~436 MB download)');
    calms = await convertCalms21();
  }

  const sources: Provenance['sources'] = [
    {
      id: 'dlc_openfield',
      url: DLC_URL,
      sha256: DLC_SHA,
      license: 'Apache-2.0',
      citation:
        'Mathis A, Mamidanna P, Cury KM, Abe T, Murthy VN, Mathis MW, Bethge M (2018). DeepLabCut: markerless pose estimation of user-defined body parts with deep learning. Nature Neuroscience 21, 1281–1289.',
      derived_files: ['dlc_openfield_pose.csv'],
      notes: `Pose-only demo. ${dlc.rows} pose rows derived from 116 ground-truth human-labelled frames; confidence is set to 1.0 because the upstream CSV records ground-truth coordinates rather than model predictions.`,
    },
  ];
  if (calms) {
    sources.push({
      id: 'calms21_task1',
      url: CALMS21_URL,
      sha256: CALMS21_SHA,
      license: 'CC-BY-4.0',
      citation:
        'Sun JJ, Karigo T, Chakraborty D, Mohanty SP, Wild B, Sun Q, Chen C, Anderson DJ, Perona P, Yue Y, Kennedy A (2021). The Multi-Agent Behavior Dataset: Mouse Dyadic Social Interactions. arXiv:2104.02710. CaltechDATA. https://doi.org/10.22002/D1.1991',
      derived_files: ['calms21_pose.csv', 'calms21_annotations.csv'],
      notes: `${calms.rows} pose rows and ${calms.annotations} run-length-encoded behavior spans extracted from the first 30 s of sequence "${'task1/test/mouse071_task1_annotator1'}" (annotator-id_0). Labels are mapped: 0→attack, 1→investigation, 2→mount, 3→other. Confidence is set to 1.0 because CalMS21 distributes tracked-pose ground truth without per-frame uncertainty.`,
    });
  }

  writeProvenance({
    generated_at: new Date().toISOString(),
    generator: 'scripts/fetch-real-data.ts',
    sources,
  });

  console.log('\nDone. Bundled demos are now available in the running app.');
}

main().catch((err) => {
  console.error('\nfetch-real-data failed:', err);
  process.exit(1);
});
