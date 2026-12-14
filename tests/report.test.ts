import { describe, it, expect } from 'vitest';
import { buildReport } from '@/core/report';
import { lintReportLanguage } from '@/core/ethical-lint';
import { getDefaultEthogram } from '@/core/default-ethogram';
import type { Annotation, Project, Session } from '@/core/types';

const project: Project = {
  project_id: 'proj_test',
  name: 'Test Project',
  description: '',
  default_ethogram_id: 'welfaretrace-default-1.0',
  observer_name: 'Test Observer',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const session: Session = {
  session_id: 'sess_test',
  project_id: 'proj_test',
  name: 'Test Session',
  source_filename: 'test.csv',
  source_format: 'welfaretrace-csv',
  source_sha256: 'deadbeef',
  video_filename: '',
  fps: 30,
  total_frames: 9000,
  duration_seconds: 300,
  ethogram_id: 'welfaretrace-default-1.0',
  notes: '',
  imported_at: '2026-01-01T00:00:00Z',
};

const annotations: Annotation[] = [
  {
    annotation_id: '00000000-0000-0000-0000-000000000001',
    session_id: 'sess_test',
    animal_id: 'animal_alpha',
    behavior_label: 'resting',
    start_frame: 0,
    end_frame: 300,
    start_time_seconds: 0,
    end_time_seconds: 10,
    observer: 'Test Observer',
    observer_confidence: 0.9,
    notes: '',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    source: 'human',
  },
];

describe('buildReport', () => {
  it('produces markdown, html, and meta', () => {
    const r = buildReport({
      project,
      session,
      ethogram: getDefaultEthogram(),
      annotations,
      warnings: [],
    });
    expect(r.markdown).toContain('Test Project');
    expect(r.markdown).toContain('Test Session');
    expect(r.markdown).toContain('animal_alpha');
    expect(r.markdown).toContain('resting');
    expect(r.html).toContain('<h1');
    expect(r.meta.app_name).toBeDefined();
    expect(r.meta.app_version).toBeDefined();
  });

  it('always appends the ethical-boundary statement', () => {
    const r = buildReport({
      project,
      session,
      ethogram: getDefaultEthogram(),
      annotations: [],
      warnings: [],
    });
    expect(r.markdown.toLowerCase()).toContain('ethical');
    expect(r.markdown.toLowerCase()).toContain('boundary');
  });

  it('passes its own ethical-language lint', () => {
    const r = buildReport({
      project,
      session,
      ethogram: getDefaultEthogram(),
      annotations,
      warnings: [],
    });
    const lint = lintReportLanguage(r.markdown);
    expect(lint.forbidden).toEqual([]);
    expect(lint.missingRequired).toEqual([]);
    expect(lint.ok).toBe(true);
  });
});
