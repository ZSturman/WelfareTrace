/**
 * IndexedDB-backed storage adapter (default in the browser build).
 *
 * Pose rows are stored in their own table with a compound index so that
 * range queries over (session_id, animal_id, frame) stay cheap even for
 * sessions with millions of rows. Writes are batched in 10k-row chunks
 * via `bulkAdd` so a large CSV import never blocks the main thread for
 * more than a few tens of milliseconds at a time.
 */
import Dexie, { type Table } from 'dexie';
import type {
  Animal,
  Annotation,
  Ethogram,
  ImportWarning,
  PoseRow,
  Project,
  Session,
} from '@/core/types';
import { assertValidAnnotation } from '@/core/types';
import type { PoseQuery, StorageAdapter } from './StorageAdapter';

const CHUNK = 10_000;

interface PoseRowRecord extends PoseRow {
  /** Auto-incrementing key. */
  id?: number;
}

class WelfareTraceDB extends Dexie {
  projects!: Table<Project, string>;
  sessions!: Table<Session, string>;
  animals!: Table<Animal, [string, string]>;
  poseRows!: Table<PoseRowRecord, number>;
  ethograms!: Table<Ethogram, string>;
  annotations!: Table<Annotation, string>;
  warnings!: Table<ImportWarning, string>;

  constructor(name = 'welfaretrace') {
    super(name);
    this.version(1).stores({
      projects: 'project_id, name, created_at',
      sessions: 'session_id, project_id, imported_at',
      animals: '[session_id+animal_id], session_id',
      poseRows: '++id, [session_id+frame], [session_id+animal_id+frame], session_id',
      ethograms: 'ethogram_id, name, updated_at',
      annotations:
        'annotation_id, session_id, [session_id+animal_id], behavior_label, updated_at',
      warnings: 'warning_id, session_id, severity, code',
    });
  }
}

export class IndexedDBAdapter implements StorageAdapter {
  private db: WelfareTraceDB;

  constructor(name = 'welfaretrace') {
    this.db = new WelfareTraceDB(name);
  }

  async init(): Promise<void> {
    await this.db.open();
  }

  // ---------- Projects ----------
  listProjects() {
    return this.db.projects.orderBy('created_at').reverse().toArray();
  }
  getProject(id: string) {
    return this.db.projects.get(id);
  }
  async upsertProject(p: Project) {
    await this.db.projects.put(p);
  }
  async deleteProject(id: string) {
    await this.db.transaction(
      'rw',
      [
        this.db.projects,
        this.db.sessions,
        this.db.animals,
        this.db.poseRows,
        this.db.annotations,
        this.db.warnings,
      ],
      async () => {
        const sessions = await this.db.sessions.where('project_id').equals(id).toArray();
        for (const s of sessions) {
          await this.deleteSession(s.session_id);
        }
        await this.db.projects.delete(id);
      },
    );
  }

  // ---------- Sessions ----------
  listSessions(projectId: string) {
    return this.db.sessions.where('project_id').equals(projectId).toArray();
  }
  getSession(id: string) {
    return this.db.sessions.get(id);
  }
  async upsertSession(s: Session) {
    await this.db.sessions.put(s);
  }
  async deleteSession(id: string) {
    await this.db.transaction(
      'rw',
      [
        this.db.sessions,
        this.db.animals,
        this.db.poseRows,
        this.db.annotations,
        this.db.warnings,
      ],
      async () => {
        await this.db.poseRows.where('session_id').equals(id).delete();
        await this.db.animals.where('session_id').equals(id).delete();
        await this.db.annotations.where('session_id').equals(id).delete();
        await this.db.warnings.where('session_id').equals(id).delete();
        await this.db.sessions.delete(id);
      },
    );
  }

  // ---------- Animals ----------
  listAnimals(sessionId: string) {
    return this.db.animals.where('session_id').equals(sessionId).toArray();
  }
  async upsertAnimals(animals: Animal[]) {
    if (animals.length === 0) return;
    await this.db.animals.bulkPut(animals);
  }

  // ---------- Pose rows ----------
  async bulkAddPoseRows(rows: PoseRow[]) {
    for (let i = 0; i < rows.length; i += CHUNK) {
      const slice = rows.slice(i, i + CHUNK);
      await this.db.poseRows.bulkAdd(slice as PoseRowRecord[]);
    }
  }

  async queryPose(q: PoseQuery): Promise<PoseRow[]> {
    const coll = q.animal_id
      ? this.db.poseRows
          .where('[session_id+animal_id+frame]')
          .between(
            [q.session_id, q.animal_id, q.start_frame ?? 0],
            [q.session_id, q.animal_id, q.end_frame ?? Infinity],
            true,
            true,
          )
      : this.db.poseRows
          .where('[session_id+frame]')
          .between(
            [q.session_id, q.start_frame ?? 0],
            [q.session_id, q.end_frame ?? Infinity],
            true,
            true,
          );
    const rows = (await coll.toArray()) as PoseRow[];
    if (q.limit && rows.length > q.limit) {
      const stride = Math.ceil(rows.length / q.limit);
      return rows.filter((_, i) => i % stride === 0);
    }
    return rows;
  }

  countPose(sessionId: string) {
    return this.db.poseRows.where('session_id').equals(sessionId).count();
  }

  async deletePoseForSession(sessionId: string) {
    await this.db.poseRows.where('session_id').equals(sessionId).delete();
  }

  // ---------- Ethograms ----------
  listEthograms() {
    return this.db.ethograms.toArray();
  }
  getEthogram(id: string) {
    return this.db.ethograms.get(id);
  }
  async upsertEthogram(e: Ethogram) {
    await this.db.ethograms.put(e);
  }
  async deleteEthogram(id: string) {
    await this.db.ethograms.delete(id);
  }

  // ---------- Annotations ----------
  listAnnotations(sessionId: string) {
    return this.db.annotations
      .where('session_id')
      .equals(sessionId)
      .toArray()
      .then((rows) => rows.sort((a, b) => a.start_time_seconds - b.start_time_seconds));
  }
  async upsertAnnotation(a: Annotation) {
    assertValidAnnotation(a);
    await this.db.annotations.put(a);
  }
  async deleteAnnotation(id: string) {
    await this.db.annotations.delete(id);
  }

  // ---------- Warnings ----------
  listWarnings(sessionId: string) {
    return this.db.warnings.where('session_id').equals(sessionId).toArray();
  }
  async addWarnings(warnings: ImportWarning[]) {
    if (warnings.length === 0) return;
    await this.db.warnings.bulkPut(warnings);
  }
  async clearWarningsForSession(sessionId: string) {
    await this.db.warnings.where('session_id').equals(sessionId).delete();
  }
}
