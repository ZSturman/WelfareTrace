# Architecture

WelfareTrace is a single-page React application backed by a typed
storage adapter. It runs entirely in the browser; there is no server and
no background worker by default.

## Module diagram

```mermaid
flowchart TB
  subgraph UI [React + Tailwind UI]
    Home[HomePage]
    Import[ImportPage]
    Session[SessionPage]
    Annotate[AnnotatePage<br/>video · timeline · editor]
    Ethograms[EthogramsPage]
    EthogramEditor[EthogramEditorPage]
    Report[ReportPage]
    About[AboutPage]
    Settings[SettingsPage]
  end

  subgraph Importers [Importers]
    WT[welfaretrace-csv]
    DLC[deeplabcut-csv]
    SLEAP[sleap-csv]
    SimBA[simba-csv]
  end

  subgraph Core [Domain core · pure TS]
    Types[types &amp; Zod schemas]
    Analytics[analytics]
    Lint[ethical-lint]
    ReportBuilder[report builder]
    Ethogram[default ethogram]
  end

  subgraph Storage [Storage adapter]
    Iface[StorageAdapter interface]
    IDB[IndexedDBAdapter · Dexie]
    Mem[MemoryAdapter · tests]
    SQLite[(SQLite · planned, Tauri)]
  end

  UI --> Importers
  UI --> Iface
  UI --> Core
  Importers --> Core
  Core --> Iface
  Iface --> IDB
  Iface --> Mem
  Iface -. planned .-> SQLite
```

## Data flow on import

1. User picks a CSV file in `ImportPage`.
2. `chooseImporter(file)` reads a header sample and scores each importer.
3. The selected `Importer.parse(file, ctx)` produces
   `{ rows, warnings, bodyparts, animals, fps }`.
4. The page persists `Project`, `Session`, `Animal[]`, `PoseRow[]`
   (chunked), and `ImportWarning[]` through the `StorageAdapter`.
5. The user is navigated to `SessionPage` for that session.

Importers never throw on malformed input. Every parser failure becomes
an `ImportWarning` with one of twelve typed codes.

## Annotation workbench

`AnnotatePage` composes three independent pieces:

- **Video element.** Local file via `URL.createObjectURL`. Frame steps
  are computed from `session.fps`.
- **Timeline canvas** (`Timeline.tsx`). Single `<canvas>` redrawn on
  prop change. One row per animal. Annotation bars are coloured from
  the active ethogram. Low-confidence spans are drawn *twice*: once
  beneath annotations and once above them with higher alpha so they
  remain visible regardless of overlap.
- **Editor panel.** Plain React form. Selection is held in React state
  and committed to storage on **Save**.

The three panes share state through plain props — no global stores
beyond the storage context — which keeps the component tree
straightforward to test.

## Report builder

`buildReport({ project, session, ethogram, annotations, warnings,
poseRows? })` returns `{ markdown, html, meta }`. The markdown body is:

1. Header (project + session metadata, generated-at, app version).
2. Session statistics derived by `computeSessionStats`.
3. Per-behavior table (`summariseByBehavior`).
4. Per-animal table (`summariseByAnimal`).
5. Warnings grouped by severity.
6. Low-confidence spans (from `poseRows` if supplied, else from
   warnings of code `low_confidence_span`).
7. Hard-coded ethical-boundary statement appended verbatim. This block
   cannot be removed from the UI.

The HTML is produced from the markdown via `marked` with a small
inline-CSS wrapper for print.

## Storage adapter contract

`StorageAdapter` is the seam between UI and persistence. The interface
is small on purpose:

- `init()`
- CRUD: `Project`, `Session`, `Animal`, `Ethogram`, `Annotation`,
  `ImportWarning`.
- `bulkAddPoseRows(rows)` — chunked, 10 000 rows per transaction in the
  IndexedDB implementation.
- `queryPose({session_id, animal_id?, start_frame?, end_frame?, limit?})`
  — `limit` triggers stride downsampling.
- `deleteProject(id)` cascades to sessions, animals, pose rows,
  annotations, and warnings inside one transaction.

The same interface is implemented by `MemoryAdapter` for tests and by
`IndexedDBAdapter` (Dexie 4) for the browser. A SQLite-backed adapter
is planned for the desktop build (see ROADMAP).

## Determinism and testability

- All analytics functions are pure. Same input → same output.
- All importers are pure with respect to `(file, ctx)`.
- IDs that need to be generated (annotations, warnings, projects) flow
  through `uuid()` / `shortId()` in `src/core/util.ts`. Tests pass
  fixed IDs directly.
- The demo generator uses a seeded `mulberry32` PRNG so the demo bundle
  is identical across machines.

## Demo data

Three demos ship with the app, all loadable from the home page or the
`/welcome` walkthrough:

| Loader                  | Project ID            | Source                                            |
| ----------------------- | --------------------- | ------------------------------------------------- |
| `loadCalms21Demo`       | `demo_calms21`        | CalMS21 (Sun et al. 2021, CC-BY-4.0)              |
| `loadDlcOpenfieldDemo`  | `demo_dlc_openfield`  | DLC openfield-Pranav (Mathis et al. 2018, LGPL-3) |
| `loadSyntheticDemo`     | `demo_synthetic`      | Deterministic in-app generator                    |

The two real-data demos read their pose from CSVs bundled under
`examples/demo/`. Vite serves these as same-origin static assets at
build time — there are **no third-party network requests at runtime**.

The bundled CSVs are produced by the opt-in `npm run fetch-demo-data`
script (`scripts/fetch-real-data.ts`), which:

1. Downloads each upstream source to `examples/demo/sources/`
   (gitignored), verifying a pinned sha256.
2. For CalMS21, uses the system `unzip -p` to extract one JSON file
   from the 436 MB zip to disk, then locates and parses just the first
   sequence's bytes (V8's ~512 MB string-length limit makes loading the
   full 632 MB JSON impractical).
3. Converts each source into canonical WelfareTrace CSV. CalMS21's
   per-frame integer behavior labels are run-length-encoded into
   `Annotation` spans attributed to the focal `resident` animal.
4. Writes `examples/demo/PROVENANCE.json` recording each source URL,
   sha256, license, and citation.

`loadCalms21Demo` and `loadDlcOpenfieldDemo` use `fetch()` against the
bundled CSV URL (resolved via Vite's `?url` import), then run the
response through the canonical `welfaretrace-csv` importer so the demo
follows the same code path as a real user import — including warning
emission.
