/**
 * Pure in-memory storage adapter — used in tests and as a deterministic
 * reference. Not exposed in the production UI.
 */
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

export class MemoryAdapter implements StorageAdapter {
  private projects = new Map<string, Project>();
  private sessions = new Map<string, Session>();
  private animals = new Map<string, Animal>();
  private poseRows: PoseRow[] = [];
  private ethograms = new Map<string, Ethogram>();
  private annotations = new Map<string, Annotation>();
  private warnings = new Map<string, ImportWarning>();

  async init(): Promise<void> {}

  async listProjects() {
    return Array.from(this.projects.values());
  }
  async getProject(id: string) {
    return this.projects.get(id);
  }
  async upsertProject(p: Project) {
    this.projects.set(p.project_id, p);
  }
  async deleteProject(id: string) {
    this.projects.delete(id);
    for (const s of Array.from(this.sessions.values())) {
      if (s.project_id === id) await this.deleteSession(s.session_id);
    }
  }

  async listSessions(projectId: string) {
    return Array.from(this.sessions.values()).filter((s) => s.project_id === projectId);
  }
  async getSession(id: string) {
    return this.sessions.get(id);
  }
  async upsertSession(s: Session) {
    this.sessions.set(s.session_id, s);
  }
  async deleteSession(id: string) {
    this.sessions.delete(id);
    this.poseRows = this.poseRows.filter((r) => r.session_id !== id);
    for (const key of Array.from(this.animals.keys())) {
      if (this.animals.get(key)!.session_id === id) this.animals.delete(key);
    }
    for (const [k, v] of this.annotations) if (v.session_id === id) this.annotations.delete(k);
    for (const [k, v] of this.warnings) if (v.session_id === id) this.warnings.delete(k);
  }

  async listAnimals(sessionId: string) {
    return Array.from(this.animals.values()).filter((a) => a.session_id === sessionId);
  }
  async upsertAnimals(animals: Animal[]) {
    for (const a of animals) this.animals.set(`${a.session_id}::${a.animal_id}`, a);
  }

  async bulkAddPoseRows(rows: PoseRow[]) {
    this.poseRows.push(...rows);
  }
  async queryPose(q: PoseQuery) {
    let rows = this.poseRows.filter((r) => r.session_id === q.session_id);
    if (q.animal_id) rows = rows.filter((r) => r.animal_id === q.animal_id);
    if (q.start_frame != null) rows = rows.filter((r) => r.frame >= q.start_frame!);
    if (q.end_frame != null) rows = rows.filter((r) => r.frame <= q.end_frame!);
    rows.sort((a, b) => a.frame - b.frame);
    if (q.limit && rows.length > q.limit) {
      const stride = Math.ceil(rows.length / q.limit);
      rows = rows.filter((_, i) => i % stride === 0);
    }
    return rows;
  }
  async countPose(sessionId: string) {
    return this.poseRows.filter((r) => r.session_id === sessionId).length;
  }
  async deletePoseForSession(sessionId: string) {
    this.poseRows = this.poseRows.filter((r) => r.session_id !== sessionId);
  }

  async listEthograms() {
    return Array.from(this.ethograms.values());
  }
  async getEthogram(id: string) {
    return this.ethograms.get(id);
  }
  async upsertEthogram(e: Ethogram) {
    this.ethograms.set(e.ethogram_id, e);
  }
  async deleteEthogram(id: string) {
    this.ethograms.delete(id);
  }

  async listAnnotations(sessionId: string) {
    return Array.from(this.annotations.values())
      .filter((a) => a.session_id === sessionId)
      .sort((a, b) => a.start_time_seconds - b.start_time_seconds);
  }
  async upsertAnnotation(a: Annotation) {
    assertValidAnnotation(a);
    this.annotations.set(a.annotation_id, a);
  }
  async deleteAnnotation(id: string) {
    this.annotations.delete(id);
  }

  async listWarnings(sessionId: string) {
    return Array.from(this.warnings.values()).filter((w) => w.session_id === sessionId);
  }
  async addWarnings(warnings: ImportWarning[]) {
    for (const w of warnings) this.warnings.set(w.warning_id, w);
  }
  async clearWarningsForSession(sessionId: string) {
    for (const [k, v] of this.warnings) if (v.session_id === sessionId) this.warnings.delete(k);
  }
}
