# Ethical and scientific boundary statement

WelfareTrace is **descriptive, not diagnostic**.

This document is normative. Any change to the application that
contradicts the statements below requires a separate proposal,
documented in an issue, with reviewer sign-off.

## What WelfareTrace does

- Imports pose / tracking data produced by upstream tools (SLEAP,
  DeepLabCut, idtracker.ai, SimBA, …).
- Lets a qualified human reviewer annotate behavior against an
  ethogram with explicit observer confidence and notes.
- Surfaces — without hiding — every import warning, low-confidence
  tracking span, and missing-data gap.
- Produces a structured Markdown / HTML report describing what was
  observed, who observed it, when, and with what level of confidence.

## What WelfareTrace does not do

- It does **not** estimate pose. Use SLEAP or DeepLabCut.
- It does **not** infer pain, distress, suffering, or disease.
- It does **not** issue diagnoses.
- It does **not** recommend treatment, euthanasia, or adoption.
- It does **not** automate welfare decisions of any kind.
- It does **not** transmit data off your machine.

## Why these boundaries

Pose data is a *low-bandwidth proxy* for behavior. Behavior is itself a
*low-bandwidth proxy* for internal state. Animal welfare assessment in
practice requires multimodal evidence (clinical history, physiology,
environmental context, validated welfare instruments) and the judgement
of qualified personnel (veterinarians, ethologists, certified applied
animal-behavior specialists). Software that asserts welfare conclusions
from pose alone — however confidently presented — can degrade rather
than improve animal welfare outcomes by lending false certainty to a
single, narrow signal.

For the same reason WelfareTrace surfaces low-confidence tracking spans
prominently and *on top of* annotation bars in the timeline: the
uncertainty must not be hidden by a clean rendering.

## Mechanisms enforcing the boundary

Three mechanisms enforce this boundary in code:

1. **Ethical-language lint** (`src/core/ethical-lint.ts`). A small list of
   forbidden phrases (`treatment recommendation`, `should be euthanised`,
   `is in pain`, `is suffering`, `confirmed distress`, …) and a list of
   required uncertainty phrases (`requires human interpretation`,
   `low-confidence tracking`). Every generated report is linted; the UI
   warns the user if a report would ship with forbidden language or
   without required uncertainty language.

2. **Hard-coded boundary statement** in every report
   (`src/core/report.ts`). The statement cannot be disabled from the UI.

3. **Tests in CI.** `tests/ethical-lint.test.ts` covers each forbidden
   phrase. `tests/report.test.ts` asserts that the default report passes
   its own lint. CI fails if any of these regress.

## When in doubt

If you are uncertain whether a feature crosses the boundary, the answer
is *don't ship it*. Open an issue and discuss it first.
