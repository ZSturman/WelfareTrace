# WelfareTrace

## Scope and map

Preserve the project purpose, existing source, configuration and unrelated edits. This repository contains JavaScript / TypeScript.
Use `README.md` for actual install/start instructions and `docs/NEXT_STEPS.md` for the current blockers and work ownership.

- `package.json`
- `src/core/index.ts`
- `src/importers/index.ts`
- `src/main.tsx`
- `src/storage/index.ts`

## Development

- Use the cheapest meaningful check for the affected component; do not run a full suite by default.
- Derive commands from the real manifests and scripts; no guessed setup commands or blanket dependency upgrades.
- Keep secrets, credentials, user data and local service responses out of source control.
- Keep startup observations distinct from user-flow and production validation.
- Use isolated fixtures for persistence, permissions and external services.
- Preserve existing data after startup or migration failure.
- Update README setup, actual screenshots in `docs/images/`, and continuation notes when behavior changes.
- Restore dependencies with the declared lockfile owner. Preserve lockfiles unless a dependency change is specifically required.
- Keep browser-only and desktop/mobile bridge behavior separate; a frontend preview does not validate native commands.
