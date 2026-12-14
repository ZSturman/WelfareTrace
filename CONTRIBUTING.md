# Contributing to WelfareTrace

Thanks for your interest. WelfareTrace is small on purpose. Contributions
are welcome when they fit the project's two non-negotiables:

1. **Descriptive, not diagnostic.** Nothing in this app may infer welfare
   state, recommend treatment, or make adoption / euthanasia decisions.
   See `docs/ethics.md`.
2. **Local-first.** No required telemetry, no required accounts, no
   required cloud inference.

## Development

```bash
npm install
npm run dev
npm test
npm run typecheck
npm run lint
npm run build
```

The codebase is TypeScript-strict. The CI must pass before merge.

## Project layout

```
src/
  core/         Pure domain logic — types, Zod schemas, analytics,
                report builder, ethical-language linter.
  storage/      StorageAdapter interface + IndexedDB / Memory impls.
  importers/    CSV parsers. One file per source format.
  demo/         Deterministic demo generator.
  ui/           React components and pages. No business logic.
tests/          Vitest suites. Add a test next to any behavior change.
scripts/        Node CLIs (e.g. demo data emitter).
docs/           Architecture and ethics documents.
```

## Adding a new importer

1. Create `src/importers/<format>-csv.ts`. Implement the `Importer`
   interface from `src/importers/base.ts`.
2. Register it in `src/importers/index.ts` (`ALL_IMPORTERS`).
3. Add a fixture and tests in `tests/importers.test.ts` covering
   (a) the happy path, (b) at least one malformed input, and
   (c) the sniffer.
4. Document the new source format in `README.md`.

Importers must **never throw on malformed input**. Emit a warning with
the appropriate code, severity, and human-readable message.

## Adding to the default ethogram

Open `src/core/default-ethogram.ts`. Bump the version string. Every
entry needs `definition`, `inclusion_criteria`, `exclusion_criteria`,
`welfare_relevance`, `caution`, and `category`. The `caution` field is
not optional — even `observation-only` labels can be misread without
context.

## Reports and ethical-language lint

If you change report text (`src/core/report.ts`):

- All forbidden phrases in `src/core/ethical-lint.ts` must stay absent.
- Both required phrases must remain present.
- `tests/report.test.ts` must still pass.

If you want to add a new forbidden phrase, update
`FORBIDDEN_PHRASES`, add a test in `tests/ethical-lint.test.ts`, and
mention the rationale in your PR description.

## Pull-request checklist

The PR template will ask you to confirm:

- [ ] Tests pass (`npm test`)
- [ ] Typecheck clean (`npm run typecheck`)
- [ ] Lint clean (`npm run lint`)
- [ ] No change crosses the descriptive-not-diagnostic boundary
- [ ] No required network call has been introduced
- [ ] `CHANGELOG.md` updated under *Unreleased* if user-visible

## Code of conduct

By participating you agree to abide by the project's
[Code of Conduct](./CODE_OF_CONDUCT.md).
