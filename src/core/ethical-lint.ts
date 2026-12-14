/**
 * Ethical-language guard.
 *
 * Report output must not contain language that asserts welfare or clinical
 * conclusions that pose data and annotation alone cannot support. This
 * module is consumed by the report builder and by tests in CI.
 */

/** Forbidden substrings — case-insensitive. */
export const FORBIDDEN_PHRASES = [
  'the animal is suffering',
  'diagnosed pain',
  'confirmed distress',
  'treatment recommendation',
  'recommended treatment',
  'euthanasia recommendation',
  'recommend euthanasia',
  'should be euthanised',
  'should be euthanized',
  'adoption decision',
  'is in pain',
  'is suffering',
  'definitely distressed',
] as const;

/** Phrases that any report must include at least once. */
export const REQUIRED_PHRASES = [
  'requires human interpretation',
  'low-confidence tracking',
] as const;

export interface LintFinding {
  phrase: string;
  index: number;
  context: string;
}

export interface LintResult {
  ok: boolean;
  forbidden: LintFinding[];
  missingRequired: string[];
}

function findAll(haystack: string, needle: string): LintFinding[] {
  const found: LintFinding[] = [];
  const hLower = haystack.toLowerCase();
  const nLower = needle.toLowerCase();
  let i = hLower.indexOf(nLower);
  while (i !== -1) {
    found.push({
      phrase: needle,
      index: i,
      context: haystack.slice(Math.max(0, i - 40), Math.min(haystack.length, i + needle.length + 40)),
    });
    i = hLower.indexOf(nLower, i + 1);
  }
  return found;
}

export function lintReportLanguage(text: string): LintResult {
  const forbidden: LintFinding[] = [];
  for (const p of FORBIDDEN_PHRASES) forbidden.push(...findAll(text, p));
  const missingRequired = REQUIRED_PHRASES.filter(
    (p) => !text.toLowerCase().includes(p.toLowerCase()),
  );
  return { ok: forbidden.length === 0 && missingRequired.length === 0, forbidden, missingRequired };
}
