# Welfare evidence report

> WelfareTrace Behavior Review Workbench v0.1.0 · schema 1.0
> Generated 2026-05-19T15:46:22.878Z

## Project

- **Project:** WelfareTrace Demo
- **Description:** Synthetic two-animal demo session with an intentional low-confidence span and an intentional missing-data gap.
- **Observer of record:** Demo Reviewer

## Session

- **Session:** Demo session — two animals, 3 minutes
- **Source file:** demo_clip_pose.csv
- **Source format:** `welfaretrace-csv`
- **Source SHA-256:** `6ace955c45943d91616bfdf9d2f31db729668c4b32169f07d3e9c2210c1fad20`
- **Video filename:** demo_clip.mp4
- **FPS:** 30
- **Total frames:** 5400
- **Duration:** 3m 0.0s
- **Imported at:** 2026-05-19T15:46:22.817Z

## Ethogram

- **Name:** WelfareTrace Default (welfare-oriented) (v1.0.0)
- **Ethogram ID:** `welfaretrace-default-1.0`
- **Labels:** pacing, freezing, limping, grooming, feeding, drinking, huddling, play, restlessness, isolation, aggression, stereotypy, resting, unknown

Definitions, inclusion/exclusion criteria, welfare relevance, and caution
notes are stored with the ethogram. Annotations below should be read in
conjunction with those definitions.

## Annotation summary — by behavior

| Behavior | Count | Total duration | Mean observer confidence |
| --- | --- | --- | --- |
| resting | 2 | 46.00s | 0.88 |
| pacing | 1 | 30.00s | 0.55 |
| grooming | 2 | 25.00s | 0.85 |
| isolation | 1 | 20.00s | 0.60 |
| huddling | 1 | 18.00s | 0.80 |
| play | 1 | 16.00s | 0.70 |
| feeding | 1 | 14.00s | 0.95 |
| restlessness | 1 | 12.00s | 0.60 |
| drinking | 1 | 8.00s | 0.90 |
| unknown | 1 | 7.00s | 0.40 |

## Annotation summary — by animal

| Animal | Annotations | Total duration | Observed labels |
| --- | --- | --- | --- |
| animal_alpha | 7 | 1m 48.0s | resting, grooming, feeding, pacing, drinking, unknown, isolation |
| animal_beta | 5 | 1m 28.0s | play, huddling, restlessness, resting, grooming |

## Annotations (full table)

| Animal | Behavior | Start (s) | End (s) | Frames | Observer | Conf. | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| animal_alpha | resting | 2.00 | 18.00 | 60–540 | Demo Reviewer | 0.90 | Lying near enclosure wall. |
| animal_alpha | grooming | 22.00 | 35.00 | 660–1050 | Demo Reviewer | 0.85 | Self-grooming flanks. |
| animal_alpha | feeding | 38.00 | 52.00 | 1140–1560 | Demo Reviewer | 0.95 | Bowl A. |
| animal_beta | play | 12.00 | 28.00 | 360–840 | Demo Reviewer | 0.70 | Bouncy approach to alpha. |
| animal_beta | huddling | 40.00 | 58.00 | 1200–1740 | Demo Reviewer | 0.80 | Contact with alpha. |
| animal_alpha | pacing | 80.00 | 110.00 | 2400–3300 | Demo Reviewer | 0.55 | Possible welfare-relevant observation; requires human interpretation. Path repeats along wall. |
| animal_beta | restlessness | 88.00 | 100.00 | 2640–3000 | Demo Reviewer | 0.60 | Frequent posture changes. |
| animal_alpha | drinking | 132.00 | 140.00 | 3960–4200 | Demo Reviewer | 0.90 | Bottle B. |
| animal_beta | resting | 130.00 | 160.00 | 3900–4800 | Demo Reviewer | 0.85 |  |
| animal_alpha | unknown | 145.00 | 152.00 | 4350–4560 | Demo Reviewer | 0.40 | Occluded by enrichment object. |
| animal_beta | grooming | 162.00 | 174.00 | 4860–5220 | Demo Reviewer | 0.85 |  |
| animal_alpha | isolation | 158.00 | 178.00 | 4740–5340 | Demo Reviewer | 0.60 | Distance from beta exceeds baseline; expert review needed. |

## Low-confidence tracking spans

These are spans where mean per-frame pose confidence fell below
`0.60`. They are surfaced here so that reviewers do
not silently rely on uncertain tracking. Each span requires human
interpretation before drawing conclusions.

| Animal | Start (s) | End (s) | Frames | Mean conf. |
| --- | --- | --- | --- | --- |
| animal_alpha | 60.00 | 75.03 | 1800–2250 | 0.35 |
| animal_beta | 60.00 | 75.03 | 1800–2250 | 0.35 |

## Import warnings

| Severity | Code | Animal | Frames | Message |
| --- | --- | --- | --- | --- |
| info | parser_best_effort |  |  | Synthetic demo data — for demonstration only. Not a real animal observation. |
| warn | low_confidence_span | animal_alpha | 1800–2250 | Low-confidence pose for animal "animal_alpha" frames 1800–2250 (mean 0.35 < 0.60) |
| warn | low_confidence_span | animal_beta | 1800–2250 | Low-confidence pose for animal "animal_beta" frames 1800–2250 (mean 0.35 < 0.60) |
| info | coordinate_gap | animal_beta | 3599–3751 | Coordinate gap of 152 frames for animal "animal_beta" bodypart "nose" (frames 3599→3751) |
| info | coordinate_gap | animal_beta | 3599–3751 | Coordinate gap of 152 frames for animal "animal_beta" bodypart "spine" (frames 3599→3751) |
| info | coordinate_gap | animal_beta | 3599–3751 | Coordinate gap of 152 frames for animal "animal_beta" bodypart "tail_base" (frames 3599→3751) |

## Reproducibility metadata

- **App:** WelfareTrace Behavior Review Workbench
- **App version:** 0.1.0
- **Schema version:** 1.0
- **Ethogram ID:** `welfaretrace-default-1.0` (v1.0.0)
- **Session ID:** `demo_session_001`
- **Project ID:** `demo_project`
- **Source SHA-256:** `6ace955c45943d91616bfdf9d2f31db729668c4b32169f07d3e9c2210c1fad20`
- **Generated at:** 2026-05-19T15:46:22.878Z

## Ethical and scientific boundary statement

This report describes **observed behavior patterns** annotated by a human
reviewer. Every section of this report **requires human interpretation** by
qualified personnel and must not be read as a clinical or welfare
conclusion on its own.

- Pose data alone does not determine welfare state.
- Annotations are observations, not diagnoses.
- The reviewer is responsible for domain interpretation.
- WelfareTrace supports review and reproducibility, **not** automated
  welfare decisions.
- Veterinary, shelter, laboratory, or welfare professionals should make
  final decisions about animal care.

Any segments labelled as expert-review-needed in the ethogram, and any
low-confidence tracking spans noted below, should be reviewed by a
qualified person before drawing conclusions.
