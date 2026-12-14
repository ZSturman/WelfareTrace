import { describe, it, expect, beforeEach } from 'vitest';
import { MemoryAdapter } from '@/storage/MemoryAdapter';
import { IndexedDBAdapter } from '@/storage/IndexedDBAdapter';
import type { StorageAdapter } from '@/storage/StorageAdapter';
import { getDefaultEthogram } from '@/core/default-ethogram';
import type { Project, Session, PoseRow, Annotation } from '@/core/types';

const adapters: Array<{ name: string; make: () => StorageAdapter }> = [
  { name: 'MemoryAdapter', make: () => new MemoryAdapter() },
  {
    name: 'IndexedDBAdapter',
    make: () => new IndexedDBAdapter(`welfaretrace_test_${Math.random().toString(36).slice(2)}`),
  },
];

for (const { name, make } of adapters) {
  describe(`StorageAdapter contract · ${name}`, () => {
    let s: StorageAdapter;

    beforeEach(async () => {
      s = make();
      await s.init();
    });

    it('round-trips a project', async () => {
      const p: Project = {
        project_id: 'p1',
        name: 'P1',
        description: '',
        observer_name: '',
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      };
      await s.upsertProject(p);
      expect(await s.getProject('p1')).toMatchObject({ project_id: 'p1', name: 'P1' });
      expect((await s.listProjects()).length).toBe(1);
    });

    it('cascades session deletes from project delete', async () => {
      await s.upsertProject({
        project_id: 'p1',
        name: 'P1',
        description: '',
        observer_name: '',
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      });
      const sess: Session = {
        session_id: 's1',
        project_id: 'p1',
        name: 'S1',
        source_filename: '',
        source_format: 'welfaretrace-csv',
        video_filename: '',
        total_frames: 0,
        duration_seconds: 0,
        notes: '',
        imported_at: '2026-01-01T00:00:00Z',
      };
      await s.upsertSession(sess);
      expect((await s.listSessions('p1')).length).toBe(1);
      await s.deleteProject('p1');
      expect(await s.getSession('s1')).toBeUndefined();
    });

    it('bulk-adds pose rows and queries by frame range', async () => {
      const rows: PoseRow[] = [];
      for (let f = 0; f < 100; f++) {
        rows.push({
          session_id: 's1',
          video_filename: '',
          frame: f,
          timestamp_seconds: f / 30,
          animal_id: 'a',
          bodypart: 'nose',
          x: 0,
          y: 0,
          confidence: 0.9,
        });
      }
      await s.bulkAddPoseRows(rows);
      expect(await s.countPose('s1')).toBe(100);

      const slice = await s.queryPose({ session_id: 's1', start_frame: 10, end_frame: 19 });
      expect(slice.length).toBe(10);
      expect(slice.every((r) => r.frame >= 10 && r.frame <= 19)).toBe(true);

      const downsampled = await s.queryPose({ session_id: 's1', limit: 10 });
      expect(downsampled.length).toBeLessThanOrEqual(10);
    });

    it('round-trips an ethogram', async () => {
      const e = getDefaultEthogram();
      await s.upsertEthogram(e);
      const back = await s.getEthogram(e.ethogram_id);
      expect(back?.entries.length).toBe(e.entries.length);
      expect((await s.listEthograms()).length).toBeGreaterThanOrEqual(1);
    });

    it('round-trips annotations and deletes them', async () => {
      const a: Annotation = {
        annotation_id: '00000000-0000-0000-0000-000000000099',
        session_id: 's1',
        animal_id: 'a',
        behavior_label: 'rest',
        start_frame: 0,
        end_frame: 30,
        start_time_seconds: 0,
        end_time_seconds: 1,
        observer: 'obs',
        observer_confidence: 0.8,
        notes: '',
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
        source: 'human',
      };
      await s.upsertAnnotation(a);
      expect((await s.listAnnotations('s1')).length).toBe(1);
      await s.deleteAnnotation(a.annotation_id);
      expect((await s.listAnnotations('s1')).length).toBe(0);
    });
  });
}
