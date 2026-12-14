/**
 * Storage adapter contract.
 *
 * The same UI talks to the IndexedDB-backed adapter in the browser (the
 * default in this repository) and to a SQLite-backed adapter in the
 * desktop build (planned via Tauri + `tauri-plugin-sql`; see ROADMAP).
 *
 * The interface is small on purpose: pose rows are bulk-inserted in
 * chunks; queries return plain JS objects matching the Zod-validated
 * domain types in `core/types.ts`.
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

export interface PoseQuery {
  session_id: string;
  animal_id?: string;
  start_frame?: number;
  end_frame?: number;
  /** When set, results are downsampled to at most `limit` rows by stride. */
  limit?: number;
}

export interface StorageAdapter {
  init(): Promise<void>;

  // Projects
  listProjects(): Promise<Project[]>;
  getProject(id: string): Promise<Project | undefined>;
  upsertProject(p: Project): Promise<void>;
  deleteProject(id: string): Promise<void>;

  // Sessions
  listSessions(projectId: string): Promise<Session[]>;
  getSession(id: string): Promise<Session | undefined>;
  upsertSession(s: Session): Promise<void>;
  deleteSession(id: string): Promise<void>;

  // Animals
  listAnimals(sessionId: string): Promise<Animal[]>;
  upsertAnimals(animals: Animal[]): Promise<void>;

  // Pose rows
  bulkAddPoseRows(rows: PoseRow[]): Promise<void>;
  queryPose(q: PoseQuery): Promise<PoseRow[]>;
  countPose(sessionId: string): Promise<number>;
  deletePoseForSession(sessionId: string): Promise<void>;

  // Ethograms
  listEthograms(): Promise<Ethogram[]>;
  getEthogram(id: string): Promise<Ethogram | undefined>;
  upsertEthogram(e: Ethogram): Promise<void>;
  deleteEthogram(id: string): Promise<void>;

  // Annotations
  listAnnotations(sessionId: string): Promise<Annotation[]>;
  upsertAnnotation(a: Annotation): Promise<void>;
  deleteAnnotation(id: string): Promise<void>;

  // Import warnings
  listWarnings(sessionId: string): Promise<ImportWarning[]>;
  addWarnings(warnings: ImportWarning[]): Promise<void>;
  clearWarningsForSession(sessionId: string): Promise<void>;
}
