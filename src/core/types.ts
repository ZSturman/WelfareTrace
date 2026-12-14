/**
 * WelfareTrace domain types and Zod schemas.
 *
 * These are the canonical shapes that flow through the entire application.
 * Importers produce `PoseRow`s and `ImportWarning`s; the storage layer
 * persists them; the UI consumes them; the report builder serialises them.
 *
 * All field names match the schema documented in the project README so that
 * exported CSVs are interchangeable with external tooling.
 */
import { z } from 'zod';

/* ------------------------------------------------------------------ */
/* Pose rows                                                           */
/* ------------------------------------------------------------------ */

export const PoseRowSchema = z.object({
  session_id: z.string().min(1),
  video_filename: z.string().optional().default(''),
  frame: z.number().int().nonnegative(),
  timestamp_seconds: z.number().nonnegative(),
  animal_id: z.string().min(1),
  bodypart: z.string().min(1),
  x: z.number(),
  y: z.number(),
  confidence: z.number().min(0).max(1),
});
export type PoseRow = z.infer<typeof PoseRowSchema>;

/* ------------------------------------------------------------------ */
/* Annotations                                                         */
/* ------------------------------------------------------------------ */

export const ObserverConfidence = z.number().min(0).max(1);

export const AnnotationSchema = z.object({
  annotation_id: z.string().uuid(),
  session_id: z.string().min(1),
  animal_id: z.string().min(1),
  behavior_label: z.string().min(1),
  start_frame: z.number().int().nonnegative(),
  end_frame: z.number().int().nonnegative(),
  start_time_seconds: z.number().nonnegative(),
  end_time_seconds: z.number().nonnegative(),
  observer: z.string().min(1),
  observer_confidence: ObserverConfidence,
  notes: z.string().default(''),
  created_at: z.string(), // ISO 8601
  updated_at: z.string(),
  source: z.enum(['human', 'imported', 'demo']).default('human'),
});
export type Annotation = z.infer<typeof AnnotationSchema>;

/* ------------------------------------------------------------------ */
/* Ethogram                                                            */
/* ------------------------------------------------------------------ */

export const EthogramCategory = z.enum([
  'observation-only',
  'welfare-relevant',
  'expert-review-needed',
]);
export type EthogramCategory = z.infer<typeof EthogramCategory>;

export const EthogramEntrySchema = z.object({
  label: z.string().min(1),
  definition: z.string().min(1),
  inclusion_criteria: z.string().default(''),
  exclusion_criteria: z.string().default(''),
  welfare_relevance: z.string().default(''),
  caution: z.string().default(''),
  category: EthogramCategory,
  species_context: z.string().default(''),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
});
export type EthogramEntry = z.infer<typeof EthogramEntrySchema>;

export const EthogramSchema = z.object({
  ethogram_id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().default(''),
  version: z.string().default('1.0.0'),
  created_at: z.string(),
  updated_at: z.string(),
  entries: z.array(EthogramEntrySchema).min(1),
});
export type Ethogram = z.infer<typeof EthogramSchema>;

/* ------------------------------------------------------------------ */
/* Import warnings                                                     */
/* ------------------------------------------------------------------ */

export const ImportWarningCode = z.enum([
  'missing_required_column',
  'unsupported_file_type',
  'impossible_timestamp',
  'duplicate_frame_row',
  'missing_animal_id',
  'missing_confidence',
  'low_confidence_span',
  'coordinate_gap',
  'fps_mismatch',
  'parser_best_effort',
  'unknown_column_ignored',
  'empty_file',
]);
export type ImportWarningCode = z.infer<typeof ImportWarningCode>;

export const ImportWarningSeverity = z.enum(['info', 'warn', 'error']);
export type ImportWarningSeverity = z.infer<typeof ImportWarningSeverity>;

export const ImportWarningSchema = z.object({
  warning_id: z.string().uuid(),
  session_id: z.string().optional(),
  code: ImportWarningCode,
  severity: ImportWarningSeverity,
  message: z.string().min(1),
  /** Optional span the warning applies to. */
  start_frame: z.number().int().nonnegative().optional(),
  end_frame: z.number().int().nonnegative().optional(),
  animal_id: z.string().optional(),
  /** Free-form context for the user (e.g. column name, file path). */
  details: z.record(z.unknown()).default({}),
  created_at: z.string(),
});
export type ImportWarning = z.infer<typeof ImportWarningSchema>;

/* ------------------------------------------------------------------ */
/* Project / Session / Animal                                          */
/* ------------------------------------------------------------------ */

export const ProjectSchema = z.object({
  project_id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().default(''),
  default_ethogram_id: z.string().optional(),
  observer_name: z.string().default(''),
  created_at: z.string(),
  updated_at: z.string(),
});
export type Project = z.infer<typeof ProjectSchema>;

export const SessionSchema = z.object({
  session_id: z.string().min(1),
  project_id: z.string().min(1),
  name: z.string().min(1),
  source_filename: z.string().default(''),
  source_format: z.string().default('welfaretrace-csv'),
  source_sha256: z.string().optional(),
  video_filename: z.string().default(''),
  fps: z.number().positive().optional(),
  total_frames: z.number().int().nonnegative().default(0),
  duration_seconds: z.number().nonnegative().default(0),
  ethogram_id: z.string().optional(),
  notes: z.string().default(''),
  imported_at: z.string(),
});
export type Session = z.infer<typeof SessionSchema>;

export const AnimalSchema = z.object({
  animal_id: z.string().min(1),
  session_id: z.string().min(1),
  display_name: z.string().default(''),
  bodyparts: z.array(z.string()).default([]),
  frame_count: z.number().int().nonnegative().default(0),
});
export type Animal = z.infer<typeof AnimalSchema>;

/* ------------------------------------------------------------------ */
/* Project bundle (export/import portability)                          */
/* ------------------------------------------------------------------ */

export const ProjectBundleSchema = z.object({
  schema_version: z.literal('1.0'),
  app_version: z.string(),
  exported_at: z.string(),
  project: ProjectSchema,
  sessions: z.array(SessionSchema),
  animals: z.array(AnimalSchema),
  ethograms: z.array(EthogramSchema),
  annotations: z.array(AnnotationSchema),
  warnings: z.array(ImportWarningSchema),
  /** Pose rows omitted by default — they can be very large and are
   *  re-derivable from the original source file. */
  pose_rows: z.array(PoseRowSchema).optional(),
});
export type ProjectBundle = z.infer<typeof ProjectBundleSchema>;

/* ------------------------------------------------------------------ */
/* Annotation validation                                               */
/* ------------------------------------------------------------------ */

/**
 * Returns a reason the annotation must not be saved, or null when valid.
 * Rejects malformed records, reversed intervals and, when the session
 * length is known, intervals that start or end outside the recording.
 */
export function annotationProblem(
  a: Annotation,
  session?: { duration_seconds?: number; total_frames?: number },
): string | null {
  const parsed = AnnotationSchema.safeParse(a);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return `Invalid ${issue.path.join('.') || 'annotation'}: ${issue.message}`;
  }
  if (a.end_time_seconds < a.start_time_seconds || a.end_frame < a.start_frame) {
    return 'The interval ends before it starts.';
  }
  const duration = session?.duration_seconds ?? 0;
  if (duration > 0 && a.end_time_seconds > duration + 1e-6) {
    return `The interval ends after the recording (${duration.toFixed(2)} s).`;
  }
  const frames = session?.total_frames ?? 0;
  if (frames > 0 && a.end_frame > frames) {
    return `The interval ends after the last frame (${frames}).`;
  }
  return null;
}

export class InvalidAnnotationError extends Error {}

export function assertValidAnnotation(a: Annotation): void {
  const problem = annotationProblem(a);
  if (problem) throw new InvalidAnnotationError(problem);
}
