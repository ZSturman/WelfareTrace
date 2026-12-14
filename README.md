# WelfareTrace



<!-- WORKSPACE-VERIFICATION:START -->
## Current state — 2026-12-14

**Try it:** https://zsturman.github.io/WelfareTrace/ — runs entirely in your browser; data stays in this browser's IndexedDB.

Research prototype. Browser annotation, ethogram save/reload, CSV and bundle import, report generation and video playback work locally.
Untrusted input is validated before it is stored or rendered: reversed or out-of-range annotation intervals are rejected,
fatal or empty imports write nothing, bundle files are fully validated before any record is saved, and report HTML escapes
raw markup and unsafe links from imported files and notes. Settings' default observer and low-confidence threshold now
pre-fill new imports. 46 automated tests pass.

Not yet verified: all vendor CSV formats in a real browser, very large datasets and storage quota, phone/tablet layout,
and screen-reader accessibility. Scientific and ethical claims have not had independent expert review.
<!-- WORKSPACE-VERIFICATION:END -->

**Local-first behavior review workbench for animal pose data.**

WelfareTrace sits *downstream* of pose-estimation tools like
[SLEAP](https://sleap.ai), [DeepLabCut](https://www.mackenziemathislab.org/deeplabcut),
[idtracker.ai](https://idtracker.ai), and [SimBA](https://github.com/sgoldenlab/simba).
It does **not** do pose estimation. It helps a qualified human reviewer
**annotate behavior, summarise it with an ethogram, surface low-confidence
tracking, and produce a structured, citable report** — entirely in the
browser, with no server and no telemetry.

> **Scope statement.** WelfareTrace is descriptive, not diagnostic. It does
> not infer pain, distress, or disease, and it does not recommend
> treatment, adoption, or euthanasia. Every report is linted for forbidden
> clinical language and required uncertainty language before it is shown.

---

## Quickstart

```bash
npm install
npm run dev
```

Open the printed URL. On first launch you'll be taken through a five-step
walkthrough that explains what WelfareTrace does, how data flows through
the app, and how to load a demo. You can revisit it any time from the
**Walkthrough** entry in the sidebar.

Three demos ship with the app, all loadable from the home page or the
walkthrough:

| Demo                          | Source                                                                                         | Size                          | Behavior labels?         |
| ----------------------------- | ---------------------------------------------------------------------------------------------- | ----------------------------- | ------------------------ |
| **CalMS21 mouse social**      | Caltech CalMS21 (Sun et al. 2021, CC-BY-4.0)                                                   | 2 mice · 7 keypoints · 30 s   | Yes (human annotator)    |
| **DeepLabCut openfield**      | DLC `openfield-Pranav` example (Mathis et al. 2018, LGPL-3.0)                                  | 1 mouse · 4 keypoints · 116 f | No — practise annotating |
| **Synthetic uncertainty**     | Deterministic, generated on the fly                                                            | 2 animals · 3 min             | Yes (demo)               |

The first two demos use real published data. The bundled CSVs are
committed to the repository; if you want to regenerate them from
upstream (e.g. after a CalMS21 dataset update), run:

```bash
# Build-time only — downloads ~436 MB once, verifies sha256, and writes
# canonical CSVs under examples/demo/. Requires `unzip` on PATH.
npm run fetch-demo-data
```

The fetch step writes `examples/demo/PROVENANCE.json` recording every
upstream URL, sha256, license, and citation. The runtime app itself
**never makes a third-party network request** — the only network step is
this opt-in build-time script.

To build the static site:

```bash
npm run build
npm run preview
```

---

## What you can do

1. **Import pose data** from a local CSV.
   - WelfareTrace canonical CSV (lossless round-trip)
   - DeepLabCut single- and multi-animal exports
   - SLEAP CSV exports (best-effort)
   - SimBA flat-feature CSVs (best-effort)
   - SLEAP `.slp` HDF5 files — *planned, see [ROADMAP](./ROADMAP.md)*

2. **Review every import warning.** Twelve warning codes (missing columns,
   impossible timestamps, duplicate rows, FPS mismatch, low-confidence
   spans, coordinate gaps, …) are surfaced with severity pills. Nothing is
   silently dropped.

3. **Annotate behavior** against an ethogram. Three-pane workbench:
   - Local-file video (frame-accurate scrubbing)
   - Canvas timeline with one row per animal; behavior bars and
     **hatched low-confidence overlays drawn *on top* of annotations** so
     uncertainty stays visible
   - Editor with animal · behavior · observer · observer-confidence ·
     notes; keyboard shortcuts (`,` `.` step frame, `I` / `O` in/out,
     `J K L` shuttle, `Space` play/pause)

4. **Use or edit ethograms.** A default 14-label ethogram ships with the
   app, organised into three categories: `observation-only`,
   `welfare-relevant`, `expert-review-needed`. Each entry has a
   definition, inclusion/exclusion criteria, welfare relevance, and a
   caution note. Ethograms are JSON; import/export from the UI.

5. **Review session dashboards.** Per-behavior duration/count charts,
   per-animal summaries, low-confidence span tables, and the full
   warning log.

6. **Build a report.** Markdown + HTML output with project metadata,
   session stats, behavior tables, animal tables, warnings, low-confidence
   spans, and a **hard-coded ethical-boundary statement** appended to
   every report. The report is linted for forbidden phrases (`treatment
   recommendation`, `is in pain`, `should be euthanised`, …) and required
   uncertainty phrases (`requires human interpretation`,
   `low-confidence tracking`) before it leaves the app.

---

## Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│                          UI (React + Tailwind)                   │
│   HomePage · ImportPage · SessionPage · AnnotatePage             │
│   EthogramsPage · EthogramEditorPage · ReportPage · AboutPage    │
└────────────────────────────┬─────────────────────────────────────┘
                             │
              ┌──────────────┴──────────────┐
              │                             │
        Importers                      Storage adapter
        (CSV parsers)                  ┌──────────────────┐
        ┌──────────────┐               │ StorageAdapter   │
        │ welfaretrace │               │ ── IndexedDB     │
        │ deeplabcut   │               │ ── Memory (test) │
        │ sleap        │               │ ── SQLite (Tauri,│
        │ simba        │               │    planned)      │
        └──────┬───────┘               └────────┬─────────┘
               │                                │
               ▼                                ▼
        ┌──────────────────────────────────────────────────┐
        │              Domain core (pure TS)               │
        │  types · Zod schemas · analytics · ethical-lint  │
        │              report builder · util               │
        └──────────────────────────────────────────────────┘
```

Everything is local. Pose rows, annotations, ethograms, and warnings live
in IndexedDB on your machine. No third-party requests at runtime.

---

## Schema (canonical CSV)

| column              | type    | required | notes                                |
| ------------------- | ------- | -------- | ------------------------------------ |
| `session_id`        | string  | yes      |                                      |
| `frame`             | int     | yes      | 0-indexed                            |
| `timestamp_seconds` | float   | yes      | nonnegative                          |
| `animal_id`         | string  | yes      |                                      |
| `bodypart`          | string  | yes      |                                      |
| `x`, `y`            | float   | yes      | image / world coords (consistent)    |
| `confidence`        | float   | yes      | clamped to `[0,1]`                   |
| `video_filename`    | string  | no       | optional, helps stable cross-ref     |

Annotations and warnings use the schemas in
[`src/core/types.ts`](./src/core/types.ts) and are validated with Zod on
the way in *and* on the way out.

---

## Tests

```bash
npm test          # run once
npm run test:watch
npm run typecheck
```

The repository ships with 39 unit tests covering the analytics primitives,
the ethical-language linter, every importer (round-trip + malformed
inputs), the report builder, and the full `StorageAdapter` contract
against both the in-memory and IndexedDB implementations
(`fake-indexeddb`).

---

## What this is **not**

- It does **not** perform pose estimation. Use SLEAP / DeepLabCut.
- It does **not** diagnose pain, distress, or disease.
- It does **not** make adoption, euthanasia, or treatment decisions.
- It does **not** upload your data. Everything stays in your browser.

See [`docs/ethics.md`](./docs/ethics.md) for the full boundary statement
and the rationale.

---

## References & prior art

- Pereira et al. (2022). *SLEAP: A deep learning system for multi-animal
  pose tracking.* Nature Methods.
- Mathis et al. (2018). *DeepLabCut: markerless pose estimation of
  user-defined body parts with deep learning.* Nature Neuroscience.
- Nilsson et al. (2020). *SimBA — Simple Behavioral Analysis.*
- Romero-Ferrero et al. (2019). *idtracker.ai: tracking all individuals
  in small or large collectives of unmarked animals.* Nature Methods.
- Ng et al. (2022). *Animal Kingdom* benchmark for animal behavior
  understanding.
- Luxem et al. (2023). *Open-source tools for behavioral video analysis:
  setup, methods, and best practices.* eLife.
- Wilkinson et al. (2016). *The FAIR Guiding Principles for scientific
  data management and stewardship.* Scientific Data.

If WelfareTrace contributed to your work, please cite it via
[`CITATION.cff`](./CITATION.cff) **and** the upstream pose-estimation
tool you used.

---

## License

MIT — see [`LICENSE`](./LICENSE).
