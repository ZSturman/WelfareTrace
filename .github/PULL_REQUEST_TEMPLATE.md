## Summary

<!-- What does this PR do, in one paragraph? -->

## Related issue

Closes #

## Changes

- 

## Testing

- [ ] `npm test` passes locally
- [ ] `npm run typecheck` clean
- [ ] `npm run lint` clean
- [ ] `npm run build` clean

## Ethical-boundary review

WelfareTrace is **descriptive, not diagnostic**. See
[`docs/ethics.md`](../docs/ethics.md).

- [ ] This change does **not** introduce diagnostic, clinical, or
  welfare-conclusion inference.
- [ ] This change does **not** weaken the report's ethical-language lint
  (no removed forbidden phrases, no removed required phrases).
- [ ] This change does **not** add a required network call, telemetry,
  or paid API dependency.
- [ ] If this changes report text, the report still passes its own lint
  (`tests/report.test.ts`).

## Changelog

- [ ] Added an entry under *Unreleased* in `CHANGELOG.md`, or this PR is
  not user-visible.
