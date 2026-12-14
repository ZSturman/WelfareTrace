import type { Ethogram, EthogramEntry } from './types';

/**
 * Default welfare-oriented ethogram bundled with WelfareTrace.
 *
 * Definitions are intentionally conservative. Reviewers are expected to
 * adapt them for species, context, and study question. Every label that
 * carries welfare interpretation is marked `welfare-relevant` or
 * `expert-review-needed` with a caution note.
 */
export const DEFAULT_ETHOGRAM_ID = 'welfaretrace-default-1.0';

const entries: EthogramEntry[] = [
  {
    label: 'pacing',
    definition:
      'Repetitive locomotion along a fixed, narrow path with no apparent functional goal.',
    inclusion_criteria:
      'At least three repetitions of the same path within a short interval, no environmental change between repetitions.',
    exclusion_criteria:
      'Exploratory locomotion in response to a new stimulus; locomotion toward food, water, or a conspecific.',
    welfare_relevance:
      'Often associated with restricted environments or chronic stress, but interpretation is highly species- and context-dependent.',
    caution:
      'Pacing is not a diagnosis. Requires confirmation by a domain expert and contextual information about the enclosure and animal history.',
    category: 'expert-review-needed',
    species_context: '',
    color: '#f25f5c',
  },
  {
    label: 'freezing',
    definition: 'Sudden cessation of voluntary movement while remaining upright and alert.',
    inclusion_criteria: 'No locomotion or limb movement for ≥1 second; head and trunk still.',
    exclusion_criteria: 'Resting postures; grooming pauses; sleep.',
    welfare_relevance: 'May indicate acute fear or startle.',
    caution:
      'Freezing also occurs during normal attention and predator vigilance. Context is required for interpretation.',
    category: 'welfare-relevant',
    species_context: '',
    color: '#f5a524',
  },
  {
    label: 'limping',
    definition: 'Asymmetric gait with reduced weight-bearing on one or more limbs.',
    inclusion_criteria: 'Visible gait asymmetry across ≥3 consecutive strides.',
    exclusion_criteria: 'Single mis-step; gait change on uneven substrate.',
    welfare_relevance: 'Possible musculoskeletal injury, foot lesion, or neurological issue.',
    caution:
      'Veterinary examination is required to determine cause. Pose data alone cannot establish injury.',
    category: 'expert-review-needed',
    species_context: '',
    color: '#f25f5c',
  },
  {
    label: 'grooming',
    definition: 'Self-directed cleaning behavior involving licking, scratching, or wiping.',
    inclusion_criteria: 'Repetitive contact between the body and mouth, paws, or substrate.',
    exclusion_criteria: 'Brief incidental contact; allogrooming (directed at another animal).',
    welfare_relevance:
      'Normal in moderation. Excessive or self-injurious grooming may be welfare-relevant.',
    caution: 'Distinguishing normal from excessive grooming requires baseline observation.',
    category: 'observation-only',
    species_context: '',
    color: '#5ec88c',
  },
  {
    label: 'feeding',
    definition: 'Ingestion of food items.',
    inclusion_criteria: 'Direct contact between mouth and food source with apparent ingestion.',
    exclusion_criteria: 'Investigating food without ingestion; food hoarding without ingestion.',
    welfare_relevance: 'Absence over expected intervals may be welfare-relevant.',
    caution: '',
    category: 'observation-only',
    species_context: '',
    color: '#5ec88c',
  },
  {
    label: 'drinking',
    definition: 'Ingestion of water or other fluid.',
    inclusion_criteria: 'Contact between mouth and water source consistent with lapping or sipping.',
    exclusion_criteria: 'Investigating water without ingestion.',
    welfare_relevance: 'Absence over expected intervals may be welfare-relevant.',
    caution: '',
    category: 'observation-only',
    species_context: '',
    color: '#7aa2ff',
  },
  {
    label: 'huddling',
    definition: 'Close physical contact with one or more conspecifics with reduced movement.',
    inclusion_criteria: 'Body-to-body contact maintained for ≥3 seconds.',
    exclusion_criteria: 'Brief passing contact; aggressive contact.',
    welfare_relevance:
      'Often a normal social/thermoregulatory behavior; deviation from baseline may be informative.',
    caution: '',
    category: 'observation-only',
    species_context: '',
    color: '#7aa2ff',
  },
  {
    label: 'play',
    definition: 'Spontaneous, non-functional movement or social interaction with relaxed posture.',
    inclusion_criteria:
      'Bouncy or exaggerated movement; repeated approach-retreat with a conspecific; relaxed face/body cues.',
    exclusion_criteria: 'Aggression; stereotypy; locomotion toward food or shelter.',
    welfare_relevance: 'Presence often associated with positive welfare states.',
    caution: 'Play–aggression distinction is species-specific and can be subtle.',
    category: 'welfare-relevant',
    species_context: '',
    color: '#5ec88c',
  },
  {
    label: 'restlessness',
    definition: 'Frequent posture changes or short bouts of locomotion without sustained activity.',
    inclusion_criteria: '≥3 posture changes within 30 seconds without a clear external trigger.',
    exclusion_criteria: 'Response to a disturbance; transition between defined behaviors.',
    welfare_relevance: 'May indicate discomfort, agitation, or disturbed rest.',
    caution: 'Highly context-dependent. Not interpretable from pose alone.',
    category: 'welfare-relevant',
    species_context: '',
    color: '#f5a524',
  },
  {
    label: 'isolation',
    definition: 'Sustained spatial separation from conspecifics in a group setting.',
    inclusion_criteria: 'Distance from nearest conspecific exceeds baseline for ≥30 seconds.',
    exclusion_criteria: 'Brief separations; solitary species in normal context.',
    welfare_relevance: 'May indicate illness, social conflict, or other welfare-relevant change.',
    caution: 'Requires knowledge of normal social structure and enclosure layout.',
    category: 'welfare-relevant',
    species_context: '',
    color: '#f5a524',
  },
  {
    label: 'aggression',
    definition: 'Forceful contact or threat directed at a conspecific.',
    inclusion_criteria:
      'Lunging, biting, pinning, or sustained threat posture directed at another animal.',
    exclusion_criteria: 'Play-fighting with relaxed cues; defensive responses to handling.',
    welfare_relevance: 'Welfare-relevant for both initiator and recipient.',
    caution:
      'Aggression vs play vs ritualised contact varies by species and group structure.',
    category: 'expert-review-needed',
    species_context: '',
    color: '#f25f5c',
  },
  {
    label: 'stereotypy',
    definition:
      'Repetitive, invariant behavior with no apparent function (other than pacing, which is annotated separately).',
    inclusion_criteria: '≥3 identical repetitions of a non-functional motor pattern.',
    exclusion_criteria: 'Pacing (use the pacing label); repetitive normal behavior (e.g. chewing food).',
    welfare_relevance: 'A recognised welfare indicator in many species.',
    caution:
      'Interpretation requires species-specific knowledge and ruling out medical and environmental causes.',
    category: 'expert-review-needed',
    species_context: '',
    color: '#f25f5c',
  },
  {
    label: 'resting',
    definition: 'Sustained low-activity posture, including lying and sitting.',
    inclusion_criteria: 'Recumbent or settled posture for ≥10 seconds with minimal limb movement.',
    exclusion_criteria: 'Freezing; brief pauses between activities.',
    welfare_relevance: 'Normal in moderation; deviation from baseline may be informative.',
    caution: '',
    category: 'observation-only',
    species_context: '',
    color: '#7aa2ff',
  },
  {
    label: 'unknown',
    definition: 'Behavior is observed but cannot be confidently labelled.',
    inclusion_criteria: 'Use when uncertain. Add notes describing what is observed.',
    exclusion_criteria: '',
    welfare_relevance: '',
    caution:
      'Prefer "unknown" over a guessed label. Unknown segments preserve reviewer uncertainty.',
    category: 'observation-only',
    species_context: '',
    color: '#9aa3c7',
  },
];

export function getDefaultEthogram(): Ethogram {
  const now = new Date().toISOString();
  return {
    ethogram_id: DEFAULT_ETHOGRAM_ID,
    name: 'WelfareTrace Default (welfare-oriented)',
    description:
      'A conservative starting ethogram for welfare review. Adapt for species, context, and study question.',
    version: '1.0.0',
    created_at: now,
    updated_at: now,
    entries,
  };
}
