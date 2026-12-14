import type { Ethogram, EthogramEntry } from '../types';

/**
 * Ethogram for the CalMS21 mouse dyadic social-interaction demo.
 *
 * The four labels follow the CalMS21 annotation scheme (Sun et al. 2021):
 *  0 = attack, 1 = investigation, 2 = mount, 3 = other.
 *
 * Definitions are paraphrased from the CalMS21 readme and the resident–
 * intruder ethology literature; they are *not* normative diagnoses.
 */
export const CALMS21_ETHOGRAM_ID = 'calms21-resident-intruder-1.0';

const entries: EthogramEntry[] = [
  {
    label: 'attack',
    definition:
      'Forceful contact directed at the conspecific, typically including biting, lunging, or rapid pursuit.',
    inclusion_criteria:
      'Rapid approach with biting or lunging contact directed at the other mouse.',
    exclusion_criteria:
      'Play-fighting with relaxed body cues; defensive responses to handling.',
    welfare_relevance:
      'Aggressive contact is welfare-relevant for both initiator and recipient.',
    caution:
      'Distinguishing aggression from rough play and ritualised contact is species- and strain-dependent and requires expert review.',
    category: 'expert-review-needed',
    species_context: 'Mus musculus, resident–intruder assay',
    color: '#f25f5c',
  },
  {
    label: 'investigation',
    definition:
      'Non-contact or light-contact exploration of the conspecific, frequently including anogenital sniffing or facial sniffing.',
    inclusion_criteria:
      'Snout-to-body or snout-to-snout orientation with sustained close approach.',
    exclusion_criteria:
      'Brief incidental approaches without directed sniffing; mounting (use the mount label).',
    welfare_relevance:
      'A normal component of social behavior; deviation from baseline may be informative.',
    caution: '',
    category: 'observation-only',
    species_context: 'Mus musculus, resident–intruder assay',
    color: '#5ec88c',
  },
  {
    label: 'mount',
    definition:
      'One mouse climbs onto the dorsal surface of the other with the forelimbs in contact with the partner.',
    inclusion_criteria:
      'Forelimb contact on the dorsal trunk of the partner with raised body posture.',
    exclusion_criteria:
      'Brief passing contact; aggression (use the attack label).',
    welfare_relevance:
      'Welfare interpretation depends on partner sex, strain, and social context. May reflect social hierarchy, sexual behavior, or aggression.',
    caution:
      'Welfare interpretation requires species- and context-specific expert review.',
    category: 'expert-review-needed',
    species_context: 'Mus musculus, resident–intruder assay',
    color: '#f5a524',
  },
  {
    label: 'other',
    definition:
      'Behavior that is not categorised as attack, investigation, or mount. Includes locomotion, resting, grooming, and non-social activity.',
    inclusion_criteria:
      'Any behavior that does not meet the inclusion criteria for the other three labels.',
    exclusion_criteria: '',
    welfare_relevance: '',
    caution:
      'The "other" category aggregates many distinct behaviors and is intentionally non-informative on its own.',
    category: 'observation-only',
    species_context: 'Mus musculus, resident–intruder assay',
    color: '#9aa3c7',
  },
];

export function getCalms21Ethogram(): Ethogram {
  const now = new Date().toISOString();
  return {
    ethogram_id: CALMS21_ETHOGRAM_ID,
    name: 'CalMS21 resident–intruder (4 labels)',
    description:
      'Four-label ethogram matching the Caltech Mouse Social Interactions (CalMS21) annotation scheme. Use with mouse resident–intruder assays.',
    version: '1.0.0',
    created_at: now,
    updated_at: now,
    entries,
  };
}
