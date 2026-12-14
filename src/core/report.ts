/**
 * Welfare evidence report builder.
 *
 * Output is intentionally cautious. The report restates *what was observed
 * and annotated by a human reviewer*. It does not assert welfare states,
 * diagnose conditions, or recommend interventions.
 *
 * A hard-coded ethical-boundary statement is appended to every report and
 * cannot be removed via the UI. A linter (`ethical-lint.ts`) enforces that
 * forbidden phrases never appear and required phrases always do; this is
 * verified in unit tests so violations break CI.
 */
import { Marked } from 'marked';

/**
 * Report Markdown embeds user- and file-supplied text (project names, notes,
 * behavior labels from imported CSVs). Raw HTML in that text is escaped and
 * only http(s)/mailto/relative links are kept, so the rendered report cannot
 * run script when shown in the app or opened as a downloaded file.
 */
const SAFE_URL = /^(https?:|mailto:|#|\/|\.\/)/i;
const safeMarked = new Marked({
  async: false,
  useNewRenderer: true,
  renderer: {
    html(token) {
      return escapeHtml(token.text);
    },
    link(token) {
      const text = this.parser.parseInline(token.tokens);
      if (!SAFE_URL.test(token.href.trim())) return text;
      const title = token.title ? ` title="${escapeHtml(token.title)}"` : '';
      return `<a href="${escapeHtml(token.href)}"${title} rel="noopener noreferrer">${text}</a>`;
    },
    image(token) {
      return escapeHtml(token.text || '');
    },
  },
});
import type {
  Annotation,
  Ethogram,
  ImportWarning,
  Project,
  Session,
} from './types';
import {
  detectLowConfidenceSpans,
  summariseByAnimal,
  summariseByBehavior,
  type ConfidenceSpan,
} from './analytics';
import type { PoseRow } from './types';
import { APP_NAME, APP_VERSION, SCHEMA_VERSION } from './version';
import { formatDuration, nowIso } from './util';

export interface BuildReportInput {
  project: Project;
  session: Session;
  ethogram: Ethogram;
  annotations: Annotation[];
  warnings: ImportWarning[];
  /** Optional — when provided, used for low-confidence span detection.
   *  When absent, spans from `warnings` are used instead. */
  poseRows?: PoseRow[];
  lowConfidenceThreshold?: number;
}

export interface BuildReportOutput {
  markdown: string;
  html: string;
  meta: {
    generated_at: string;
    app_name: string;
    app_version: string;
    schema_version: string;
  };
}

const ETHICAL_BOUNDARY = `## Ethical and scientific boundary statement

This report describes **observed behavior patterns** annotated by a human
reviewer. Every section of this report **requires human interpretation** by
qualified personnel and must not be read as a clinical or welfare
conclusion on its own.

- Pose data alone does not determine welfare state.
- Annotations are observations, not diagnoses.
- The reviewer is responsible for domain interpretation.
- WelfareTrace supports review and reproducibility, **not** automated
  welfare decisions.
- Veterinary, shelter, laboratory, or welfare professionals should make
  final decisions about animal care.

Any segments labelled as expert-review-needed in the ethogram, and any
low-confidence tracking spans noted below, should be reviewed by a
qualified person before drawing conclusions.`;

function table(headers: string[], rows: (string | number)[][]): string {
  if (rows.length === 0) return '_No rows._';
  const head = `| ${headers.join(' | ')} |`;
  const sep = `| ${headers.map(() => '---').join(' | ')} |`;
  const body = rows
    .map((r) => `| ${r.map((c) => String(c).replace(/\|/g, '\\|')).join(' | ')} |`)
    .join('\n');
  return [head, sep, body].join('\n');
}

export function buildReport(input: BuildReportInput): BuildReportOutput {
  const { project, session, ethogram, annotations, warnings, poseRows } = input;
  const threshold = input.lowConfidenceThreshold ?? 0.6;

  const behaviorRows = summariseByBehavior(annotations);
  const animalRows = summariseByAnimal(annotations);

  const lcSpans: ConfidenceSpan[] = poseRows
    ? detectLowConfidenceSpans(poseRows, { threshold })
    : [];

  const generated_at = nowIso();
  const ethogramLabels = ethogram.entries.map((e) => e.label).join(', ');

  const md = `# Welfare evidence report

> ${APP_NAME} v${APP_VERSION} · schema ${SCHEMA_VERSION}
> Generated ${generated_at}

## Project

- **Project:** ${project.name}
- **Description:** ${project.description || '_none_'}
- **Observer of record:** ${project.observer_name || '_unspecified_'}

## Session

- **Session:** ${session.name}
- **Source file:** ${session.source_filename || '_unspecified_'}
- **Source format:** \`${session.source_format}\`
- **Source SHA-256:** \`${session.source_sha256 ?? 'n/a'}\`
- **Video filename:** ${session.video_filename || '_none_'}
- **FPS:** ${session.fps ?? '_unspecified_'}
- **Total frames:** ${session.total_frames}
- **Duration:** ${formatDuration(session.duration_seconds)}
- **Imported at:** ${session.imported_at}

## Ethogram

- **Name:** ${ethogram.name} (v${ethogram.version})
- **Ethogram ID:** \`${ethogram.ethogram_id}\`
- **Labels:** ${ethogramLabels}

Definitions, inclusion/exclusion criteria, welfare relevance, and caution
notes are stored with the ethogram. Annotations below should be read in
conjunction with those definitions.

## Annotation summary — by behavior

${table(
  ['Behavior', 'Count', 'Total duration', 'Mean observer confidence'],
  behaviorRows.map((r) => [
    r.behavior_label,
    r.count,
    formatDuration(r.total_duration_seconds),
    r.mean_observer_confidence.toFixed(2),
  ]),
)}

## Annotation summary — by animal

${table(
  ['Animal', 'Annotations', 'Total duration', 'Observed labels'],
  animalRows.map((r) => [
    r.animal_id,
    r.annotation_count,
    formatDuration(r.total_duration_seconds),
    r.observed_behaviors.join(', '),
  ]),
)}

## Annotations (full table)

${table(
  [
    'Animal',
    'Behavior',
    'Start (s)',
    'End (s)',
    'Frames',
    'Observer',
    'Conf.',
    'Notes',
  ],
  annotations.map((a) => [
    a.animal_id,
    a.behavior_label,
    a.start_time_seconds.toFixed(2),
    a.end_time_seconds.toFixed(2),
    `${a.start_frame}–${a.end_frame}`,
    a.observer,
    a.observer_confidence.toFixed(2),
    a.notes.replace(/\n/g, ' ').slice(0, 120),
  ]),
)}

## Low-confidence tracking spans

These are spans where mean per-frame pose confidence fell below
\`${threshold.toFixed(2)}\`. They are surfaced here so that reviewers do
not silently rely on uncertain tracking. Each span requires human
interpretation before drawing conclusions.

${
  lcSpans.length === 0
    ? '_No low-confidence tracking spans detected at the configured threshold, or pose rows were not provided to the report builder._'
    : table(
        ['Animal', 'Start (s)', 'End (s)', 'Frames', 'Mean conf.'],
        lcSpans.map((s) => [
          s.animal_id,
          s.start_time_seconds.toFixed(2),
          s.end_time_seconds.toFixed(2),
          `${s.start_frame}–${s.end_frame}`,
          s.mean_confidence.toFixed(2),
        ]),
      )
}

## Import warnings

${
  warnings.length === 0
    ? '_No warnings recorded for this session._'
    : table(
        ['Severity', 'Code', 'Animal', 'Frames', 'Message'],
        warnings.map((w) => [
          w.severity,
          w.code,
          w.animal_id ?? '',
          w.start_frame != null && w.end_frame != null
            ? `${w.start_frame}–${w.end_frame}`
            : '',
          w.message,
        ]),
      )
}

## Reproducibility metadata

- **App:** ${APP_NAME}
- **App version:** ${APP_VERSION}
- **Schema version:** ${SCHEMA_VERSION}
- **Ethogram ID:** \`${ethogram.ethogram_id}\` (v${ethogram.version})
- **Session ID:** \`${session.session_id}\`
- **Project ID:** \`${project.project_id}\`
- **Source SHA-256:** \`${session.source_sha256 ?? 'n/a'}\`
- **Generated at:** ${generated_at}

${ETHICAL_BOUNDARY}
`;

  const html = renderHtml(md, project, session);
  return {
    markdown: md,
    html,
    meta: {
      generated_at,
      app_name: APP_NAME,
      app_version: APP_VERSION,
      schema_version: SCHEMA_VERSION,
    },
  };
}

function renderHtml(markdown: string, project: Project, session: Session): string {
  const body = safeMarked.parse(markdown) as string;
  const title = `${project.name} — ${session.name} — Welfare evidence report`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
  :root { color-scheme: light; }
  body { font: 14px/1.55 -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif;
         max-width: 920px; margin: 2rem auto; padding: 0 1.25rem; color: #1a1d2b; }
  h1, h2, h3 { color: #0b1020; }
  h1 { border-bottom: 2px solid #d7ddee; padding-bottom: 0.4rem; }
  h2 { border-bottom: 1px solid #e3e7f3; padding-bottom: 0.2rem; margin-top: 2rem; }
  code, pre { font-family: "JetBrains Mono", ui-monospace, monospace; }
  pre { background: #f3f5fb; padding: 0.75rem; border-radius: 6px; overflow-x: auto; }
  table { border-collapse: collapse; width: 100%; margin: 0.75rem 0 1.5rem; }
  th, td { border: 1px solid #d7ddee; padding: 0.4rem 0.6rem; text-align: left; vertical-align: top; }
  th { background: #eef1f9; }
  blockquote { color: #6b7396; border-left: 3px solid #c8d0e6; margin: 0; padding: 0.2rem 0.9rem; }
  @media print {
    body { margin: 0; max-width: none; }
    h2 { page-break-after: avoid; }
    table, tr, td, th { page-break-inside: avoid; }
  }
</style>
</head>
<body>
${body}
</body>
</html>`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
