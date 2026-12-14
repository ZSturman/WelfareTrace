# Roadmap

WelfareTrace is intentionally small in v1. The items below are *candidate*
features that have to clear two bars before they land:

1. They must not blur the descriptive / diagnostic boundary stated in the
   README and `docs/ethics.md`.
2. They must keep the app local-first. No required telemetry, accounts,
   or remote inference.

## v0.2 — desktop & native ingest

- **Real-dataset demos. ✅ Done (0.2.0).** CalMS21 and DLC openfield
  bundled CSVs + first-run walkthrough.
- **Tauri desktop build.** Reuses the same UI; swaps the storage adapter
  to a SQLite-backed `StorageAdapter` (planned via `tauri-plugin-sql`).
  Gives O(10⁷)+ pose rows without IndexedDB latency.
- **SLEAP `.slp` HDF5 ingest** in the browser via `h5wasm`. Today only
  SLEAP's CSV export is supported.
- **NWB-Behavior export** (Neurodata Without Borders) of annotations and
  ethogram for cross-lab interchange.

## v0.3 — multi-observer review

- Multiple observers per session, with explicit
  `observer_confidence` distributions per annotation.
- **Inter-observer agreement** (Cohen's κ, intra-class correlation for
  duration). Reported as descriptive statistics only.
- Conflict view that surfaces disagreements rather than auto-resolving
  them.

## v0.4 — reproducibility & provenance

- Project bundle (`.welfaretrace.json`) signing + content-addressed
  hashes for source CSVs (already partially in place via
  `source_sha256`).
- One-click reproducibility check: re-import the same source file and
  diff against the persisted pose rows.

## Considered but not on the roadmap (yet)

- **Automated welfare classification.** Out of scope on purpose. Any
  classifier output would need an external, peer-reviewed validation
  pipeline that does not exist for most species/contexts; shipping one
  inside this app would invert the boundary statement.
- **Cloud sync.** Local-first is a feature, not a limitation. Project
  bundles already let users move data between machines manually.
- **Pose estimation.** SLEAP and DeepLabCut do this far better and are
  rightly the upstream tools.

## AI / ML — constrained roadmap

If, and only if, the following constraints are met, we would consider
adding *assistive* (never autonomous) ML features:

- Runs **locally** (WebGPU / WebNN / WASM); no cloud inference required.
- Output is always presented as a **suggestion that requires human
  confirmation**, written into an annotation only after the human
  reviewer accepts it.
- Comes with a peer-reviewed validation study for the relevant species
  and setting, cited in the UI next to the suggestion.
- Subject to the same ethical-language lint as the rest of the app.

Candidate v1 of this is "behavior segment proposal": given pose data,
suggest candidate temporal windows that *might* be worth a human review.
It does not propose labels.

---

Want something here? Open an issue using the `feature.yml` template and
explain how it fits within the boundary statement.
