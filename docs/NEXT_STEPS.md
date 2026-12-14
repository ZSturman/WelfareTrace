## Functional audit current state — 2026-10-07

<!-- WORKSPACE-RECONCILIATION:2026-10-10 -->

Reconciliation 2026-10-10: [current details and actual task links](<WORKSPACE_RECONCILIATION.md>) · [flow plans and scoped results](<APP_FLOWS.md>). Historical audit instructions below retain their dates; the linked current records govern next work.

[Actual flows, failures and exact commands](FUNCTIONAL_AUDIT.md). ONE next: validate untrusted input before persistence and report rendering (range checks, fatal-import transaction, sanitized markup). USER review scientific/ethical meaning, real video/pose use and responsive layout. Previous startup/planning notes below are historical.

# Next steps

<!-- WORKSPACE-VERIFICATION:START -->
## Workspace verification continuation — 2026-10-05

Current state: Web application; earlier REVIEW REQUIRED. Startup observations and commands are in [README](<../README.md>).

### Completed

- Reviewed the retained project inventory and earlier validation evidence.
- Added current install/start instructions and preserved existing documentation.
- Saved available real startup screenshots in `docs/images/`; failed targets retain diagnostic evidence.
- Better Workspace task IDs below use its canonical service records.

### Remaining work

- **WelfareTrace — Verify app flows with isolated fixtures** (`800dd64a-0203-5f28-8739-910ef9fa7140`; AGENT).
  Codex: Current startup follow-up: The app UI opened. Prepare and run the isolated candidate flows in docs/NEXT_STEPS.md with success/error/persistence assertions; startup alone does not establish release readiness.
- **WelfareTrace — Prepare simulated app flows from startup evidence** (`fd5b441d-8f65-5946-8c11-0e07c214d095`; AGENT).
  Codex: Use docs/NEXT_STEPS.md and APP_FLOW_CANDIDATES.json to prepare isolated fixtures and explicit assertions for welfaretrace. Resolve recorded startup/configuration blockers first, then run each candidate success/error/persistence flow and capture results.
- **WelfareTrace — Run isolated analytics.test checks** (`3358f3c4-bd60-52b2-8457-633f0c38332f`; AGENT).
  Codex: Establish fixture-only storage and disabled remote integrations before running tests/analytics.test.ts. Exercise the existing test assertions and capture the smallest failing assertion. Hosted XCTest must not launch against the personal store; inspect its Test Host and injection options first.
- **WelfareTrace — Investigate NWB-Behavior export (Neurodata Without Borders) of annotations and ethogram for cross-lab interchange.** (`0de0758d-4e00-51c1-b72d-daf206d733f7`; AGENT).
  Codex: Inspect ROADMAP.md:20 and prepare the technical portion of: Investigate NWB-Behavior export (Neurodata Without Borders) of annotations and ethogram for cross-lab interchange.. Use a disposable acceptance fixture.
- **WelfareTrace — Investigate Tauri desktop build** (`19168bb7-976e-5dfa-8544-f5618ba85c96`; AGENT).
  Codex: Inspect ROADMAP.md:15 and prepare the technical portion of: Investigate Tauri desktop build. Use a disposable acceptance fixture.

### welfaretrace / web

Startup: **opened**. Startup evidence only; candidate flows not run. Production acceptance is not established.

Candidate next-run flow: Import a synthetic pose/annotation dataset, inspect confidence gaps, annotate one behavior, export a report, reload, and verify IndexedDB persistence and report provenance.

Fixture requirements: Synthetic data and isolated storage. Use mock/emulator auth, API, mail and paid-provider endpoints. No live automation, deletion of user data, or external submissions.

Codex: Turn this candidate into a fixture-backed simulated flow with explicit assertions and capture its result.

User: Follow the walkthrough, import one known pose/annotation dataset, inspect confidence gaps, and export a report; confirm data survives reload.

### Evidence and expected outcomes

- Current project findings and task links: [project reconciliation](WORKSPACE_RECONCILIATION.md). Startup evidence and candidate plans: [app flows](APP_FLOWS.md).
- Rerun the README install/start sequence; expected result is its described UI/service or the same recorded blocker until repaired.
- Then perform the bounded canonical next action, keeping fixtures isolated.
- Product purpose, duplicate/consolidation decisions and any archive request need user judgment; no archive/publication was performed.

<!-- WORKSPACE-VERIFICATION:END -->

