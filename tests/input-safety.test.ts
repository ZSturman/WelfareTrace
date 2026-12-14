import { describe, it, expect } from 'vitest';
import { buildReport } from '@/core/report';
import { getDefaultEthogram } from '@/core/default-ethogram';
import { annotationProblem, type Annotation, type Project, type Session } from '@/core/types';
import { MemoryAdapter } from '@/storage/MemoryAdapter';

const project: Project = {
  project_id: 'proj_x',
  name: '<img src=x onerror="alert(1)"> Lab',
  description: '',
  default_ethogram_id: 'welfaretrace-default-1.0',
  observer_name: '<script>alert(2)</script>',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};
const session: Session = {
  session_id: 'sess_x',
  project_id: 'proj_x',
  name: 'Session <b>bold</b>',
  source_filename: 'synthetic.csv',
  source_format: 'welfaretrace-csv',
  source_sha256: 'deadbeef',
  video_filename: '',
  fps: 30,
  total_frames: 300,
  duration_seconds: 10,
  ethogram_id: 'welfaretrace-default-1.0',
  notes: '',
  imported_at: '2026-01-01T00:00:00Z',
};
const base: Annotation = {
  annotation_id: '00000000-0000-4000-8000-000000000001',
  session_id: 'sess_x',
  animal_id: 'a1',
  behavior_label: 'resting',
  start_frame: 30,
  end_frame: 60,
  start_time_seconds: 1,
  end_time_seconds: 2,
  observer: 'Synthetic Reviewer',
  observer_confidence: 0.8,
  notes: '[click](javascript:alert(3)) <iframe src="https://example.com"></iframe>',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  source: 'human',
};

describe('report rendering escapes untrusted text', () => {
  it('never emits executable HTML from project, session or annotation fields', () => {
    const { html } = buildReport({
      project,
      session,
      ethogram: getDefaultEthogram(),
      annotations: [base],
      warnings: [],
    } as unknown as Parameters<typeof buildReport>[0]);
    const body = html.slice(html.indexOf('<body>'));
    expect(body).not.toMatch(/<script/i);
    expect(body).not.toMatch(/<img/i);
    expect(body).not.toMatch(/<iframe/i);
    expect(body).not.toMatch(/href="javascript:/i);
    expect(body).not.toMatch(/onerror="/i);
    expect(body).toContain("&lt;script&gt;");
  });
});

describe('annotation interval validation', () => {
  it('accepts a forward interval inside the recording', () => {
    expect(annotationProblem(base, session)).toBeNull();
  });
  it('rejects a reversed interval (0.07 s -> 0.03 s)', () => {
    const reversed = { ...base, start_time_seconds: 0.07, end_time_seconds: 0.03, start_frame: 2, end_frame: 1 };
    expect(annotationProblem(reversed, session)).toMatch(/ends before it starts/);
  });
  it('rejects an interval past the end of the recording', () => {
    const late = { ...base, end_time_seconds: 12, end_frame: 360 };
    expect(annotationProblem(late, session)).toMatch(/after the recording/);
  });
  it('storage refuses to persist a reversed interval', async () => {
    const s = new MemoryAdapter();
    await s.init();
    const reversed = { ...base, start_time_seconds: 2, end_time_seconds: 1, start_frame: 60, end_frame: 30 };
    await expect(s.upsertAnnotation(reversed)).rejects.toThrow(/ends before it starts/);
    expect(await s.listAnnotations('sess_x')).toHaveLength(0);
  });
});
