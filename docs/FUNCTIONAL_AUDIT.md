# WelfareTrace functional audit — 2026-10-07

<!-- WORKSPACE-RECONCILIATION:2026-10-10 -->

Reconciliation 2026-10-10: [current details and actual task links](<WORKSPACE_RECONCILIATION.md>) · [flow plans and scoped results](<APP_FLOWS.md>). Historical audit instructions below retain their dates; the linked current records govern next work.

Full audit capped at 15 minutes, audit/task creation only. Supported target: React/Vite browser app with IndexedDB and localStorage. Tauri is a roadmap idea, not an existing runnable target. No backend, native app or cross-device synchronization. Fixtures used a fresh port/origin 4430; original sources and personal data preserved.

| Flow | Result |
|---|---|
| Walkthrough and synthetic demo | 5400 frames, two animals,12 annotations; confidence spans and gap warnings displayed |
| Create annotation | Resting0.00–0.03s, observer/notes/confidence saved; reload and cold production preserved exact row |
| Invalid interval | **FAIL:**0.07→0.03s saved, frames2–1 included in report |
| Local video | Bundled3.866s video attached, loaded and Space playback reached end |
| Ethogram edit | Custom name, version0.1.1 and description persisted reload |
| CSV import | Canonical116-frame,1-animal,30fps file successfully imported with0 warnings |
| Empty CSV | Warning displayed, but **FAIL:** fatal import still persisted an empty project/session |
| Settings | Observer saved/reloaded, but **FAIL:** not consumed by new import |
| Project bundle | Checked-in example rejected missing app_version/exported_at, console-only error. Schema-valid isolated remapped fixture succeeded and persisted cold restart |
| Reports | Actual tables/provenance/SHA/warnings rendered; Copy Markdown returned report |
| Ethical lint | Prohibited synthetic phrase detected; report and download buttons still available—explicit warn/block policy needed |
| Untrusted markup | Note `<b>Audit markup</b>` rendered as HTML; source has unsanitized marked output. Active content not tested |
| Validation |41 existing related tests passed; production build/preview passed.859KB JS chunk warning |

Browser origin storage retains synthetic fixtures (15 annotations and four projects), including deliberate invalid fixtures for reproducibility. No destructive clearing. Video attachment itself is ephemeral and must be reattached after reload. Production preview used the same origin; app/process closed after evidence collection.

## Current state and ONE next work

Incomplete workbench with useful real local flows. **Validate untrusted inputs before persistence and report rendering:** reject reversed/out-of-range annotation intervals, prevent fatal imports from committing partial projects, and sanitize/escape report content. Then retest with the retained synthetic cases. No engineering fixes made this pass.

Other queued work: wire saved defaults; show recoverable errors for invalid JSON/ethograms/storage; update checked-in bundle schema; verify browser downloads/backup restore; review language-lint policy. USER must review scientific interpretation, uncertainty/provenance adequacy, real pose/video usability, phone/tablet layout and retain/consolidate/archive choice. No production-ready or scientific-validity claim.

## Run and expected results

```sh
cd .WelfareTrace
npm ci
npm run dev -- --host 127.0.0.1 --port 4430 --strictPort
npm test -- tests/storage.test.ts tests/report.test.ts tests/importers.test.ts tests/ethical-lint.test.ts tests/analytics.test.ts
npm run build
# Stop dev before preview:
npm run preview -- --host 127.0.0.1 --port 4430 --strictPort
```

Tests should report41 passing; build emits a large-chunk warning. Open Projects after preview restart and confirm imported projects and synthetic15 annotation records. New fixes must reject the reversed-range fixture and leave project count unchanged on fatal import. Downloaded files, actual export→import round-trip, all vendor CSV formats in browser, quota/migration/large data and responsive accessibility remain unverified.

![Saved annotation](images/functional-annotation.jpg)
![Rejected import residue](images/functional-import-residue.jpg)
![Detected prohibited test phrase](images/functional-report-lint.jpg)
![Cold production saved annotations](images/functional-production-persistence.jpg)
