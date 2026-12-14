# Changelog

All notable changes to this project are documented here. The format is
based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the
project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.0] — 2026-05-19

### Added

- **Real-dataset demos.** Two new demos ship with the app alongside the
  existing synthetic showcase:
  - **CalMS21 mouse social interaction** — first 30 s of test sequence
    `mouse071_task1_annotator1` from the Caltech CalMS21 dataset
    (Sun et al. 2021, CC-BY-4.0). Two-mouse resident–intruder dyad with
    seven keypoints per mouse and human-annotator behavior labels
    (`attack` / `investigation` / `mount` / `other`).
  - **DeepLabCut openfield-Pranav** — single-mouse open-field pose from
    the DLC example dataset (Mathis et al. 2018, LGPL-3.0). No upstream
    behavior labels; designed for practising the annotation workflow on a
    real video.
- **CalMS21 ethogram** (4 entries) bundled with the app. Categorises
  `attack` and `mount` as `expert-review-needed`; `investigation` and
  `other` as `observation-only`.
- **`npm run fetch-demo-data`** build-time script. Downloads CalMS21
  (~436 MB) and DLC example data, verifies sha256, slices the first 30 s
  of the first CalMS21 sequence, converts both to canonical WelfareTrace
  CSV, and writes `examples/demo/PROVENANCE.json` recording every source
  URL, hash, license, and citation. Runtime app makes no third-party
  network requests — fetch is opt-in at build time.
- **First-run walkthrough** at `/welcome` (five steps: what WelfareTrace
  is, data flow, pick a demo, annotation shortcuts, report + ethical
  lint). First-time visitors are auto-redirected from `/`; the
  walkthrough is always reachable from the sidebar.
- **Three demo buttons** on the Projects page (CalMS21 recommended, DLC
  openfield, synthetic) replacing the single "Load demo data" button.
- Two round-trip vitest cases verifying the bundled real-dataset CSVs
  parse cleanly through the canonical importer. Auto-skipped when the
  files are absent.

### Changed

- `src/demo/loadDemo.ts` split into `loadCalms21Demo`,
  `loadDlcOpenfieldDemo`, and `loadSyntheticDemo`. The old
  `loadDemoData` export is kept as a deprecated shim aliasing the
  synthetic loader.
- About page references list expanded with CalMS21 (Sun et al. 2021).
- `APP_VERSION` bumped to `0.2.0`.

## [0.1.0] — 2026-05-19

### Added

- Initial public release of WelfareTrace.
- Vite + React + TypeScript single-page app with HashRouter (deployable
  as a static site).
- Local-first persistence via IndexedDB (Dexie). Adapter interface keeps
  the door open for SQLite-backed desktop builds (Tauri, planned).
- Importers: WelfareTrace canonical CSV, DeepLabCut single- and
  multi-animal CSV, SLEAP CSV (best-effort), SimBA flat-feature CSV
  (best-effort). Twelve warning codes; nothing is silently dropped.
- 14-label default ethogram with three categories and per-label caution
  notes. JSON import/export.
- Annotation workbench with frame-accurate video scrubbing, canvas
  timeline, hatched low-confidence overlays drawn on top of annotations,
  keyboard shortcuts (`,` `.` `I` `O` `J` `K` `L` `Space`).
- Session dashboard (Recharts) with per-behavior and per-animal
  summaries, low-confidence spans, and full warning log.
- Report builder (Markdown + HTML) with hard-coded ethical-boundary
  statement appended to every report.
- **Ethical-language lint** blocking forbidden clinical/treatment
  phrases and requiring uncertainty language. Reports are linted before
  they leave the app.
- Deterministic demo data generator (`npm run demo:generate`) and
  in-app "Load demo data" path.
- Vitest test suite: 39 tests across analytics, ethical lint, importers,
  report, and the full `StorageAdapter` contract on both `MemoryAdapter`
  and `IndexedDBAdapter` (via `fake-indexeddb`).
- GitHub Actions: CI (typecheck + lint + test + build), Pages deploy.
- Docs: README, ROADMAP, CITATION.cff, CONTRIBUTING, CODE_OF_CONDUCT,
  `docs/ethics.md`, `docs/architecture.md`.
