import { describe, it, expect } from 'vitest';
import {
  lintReportLanguage,
  FORBIDDEN_PHRASES,
  REQUIRED_PHRASES,
} from '@/core/ethical-lint';

const goodReport = `
# Behavior review

This summary is descriptive only and requires human interpretation by a
qualified reviewer. Pose tracking is imperfect; low-confidence tracking
spans are surfaced in the warnings section below.
`;

describe('lintReportLanguage', () => {
  it('passes a well-formed descriptive report', () => {
    const r = lintReportLanguage(goodReport);
    expect(r.ok).toBe(true);
    expect(r.forbidden).toEqual([]);
    expect(r.missingRequired).toEqual([]);
  });

  it('catches every forbidden phrase', () => {
    for (const phrase of FORBIDDEN_PHRASES) {
      const text = `${goodReport}\n\nThe reviewer wrote: ${phrase}.`;
      const r = lintReportLanguage(text);
      expect(r.ok).toBe(false);
      expect(r.forbidden.some((f) => f.phrase === phrase)).toBe(true);
    }
  });

  it('is case-insensitive on forbidden phrases', () => {
    const text = `${goodReport}\n\nThe Animal IS Suffering today.`;
    const r = lintReportLanguage(text);
    expect(r.ok).toBe(false);
    expect(r.forbidden.length).toBeGreaterThan(0);
  });

  it('flags missing required uncertainty language', () => {
    const text = '# Report\n\nNo annotations recorded.';
    const r = lintReportLanguage(text);
    expect(r.ok).toBe(false);
    expect(r.missingRequired).toEqual([...REQUIRED_PHRASES]);
  });

  it('returns context around forbidden matches for review', () => {
    const r = lintReportLanguage(
      `${goodReport}\n\nThe clinician offered a treatment recommendation in section 3.`,
    );
    const finding = r.forbidden.find((f) => f.phrase === 'treatment recommendation');
    expect(finding).toBeDefined();
    expect(finding!.context.toLowerCase()).toContain('treatment recommendation');
  });
});
