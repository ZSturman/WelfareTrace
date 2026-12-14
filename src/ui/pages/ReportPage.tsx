import { useParams, Link } from 'react-router-dom';
import { useStorage } from '../StorageProvider';
import { ErrorPanel, Loading, PageHeader, useAsync } from '../util';
import { buildReport } from '@/core/report';
import { lintReportLanguage } from '@/core/ethical-lint';

export default function ReportPage() {
  const { id } = useParams();
  const storage = useStorage();
  const { data, loading, error } = useAsync(async () => {
    const session = await storage.getSession(id!);
    if (!session) return null;
    const project = await storage.getProject(session.project_id);
    const ethogram = session.ethogram_id ? await storage.getEthogram(session.ethogram_id) : undefined;
    const annotations = await storage.listAnnotations(id!);
    const warnings = await storage.listWarnings(id!);
    const poseSample = await storage.queryPose({ session_id: id!, limit: 50_000 });
    if (!project || !ethogram) return null;
    const report = buildReport({
      project,
      session,
      ethogram,
      annotations,
      warnings,
      poseRows: poseSample,
    });
    const lint = lintReportLanguage(report.markdown);
    return { report, lint };
  }, [id]);

  if (loading) return <Loading />;
  if (error) return <ErrorPanel error={error} />;
  if (!data) return <ErrorPanel error={new Error('Could not build report. Missing project or ethogram.')} />;

  const { report, lint } = data;

  const download = (filename: string, content: string, type: string) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <PageHeader
        title="Behavior review report"
        subtitle="Descriptive only — clinical interpretation requires a qualified human reviewer."
        actions={
          <>
            <Link to={`/session/${id}`} className="btn-ghost">← Dashboard</Link>
            <button
              className="btn-ghost"
              onClick={() => navigator.clipboard.writeText(report.markdown)}
            >
              Copy Markdown
            </button>
            <button
              className="btn-ghost"
              onClick={() => download(`${id}_report.md`, report.markdown, 'text/markdown')}
            >
              Download .md
            </button>
            <button
              className="btn-primary"
              onClick={() => download(`${id}_report.html`, report.html, 'text/html')}
            >
              Download .html
            </button>
          </>
        }
      />

      <div className="panel-pad mb-4">
        <h2 className="mb-2 text-sm font-semibold">Ethical-language lint</h2>
        {lint.ok ? (
          <div className="flex items-center gap-2 text-sm">
            <span className="pill-ok">passed</span>
            <span className="text-ink-dim">
              No forbidden clinical/treatment phrases detected. Required uncertainty
              language present.
            </span>
          </div>
        ) : (
          <div className="space-y-2 text-sm">
            <span className="pill-danger">issues found</span>
            {lint.forbidden.length > 0 && (
              <div>
                <div className="text-ink-muted text-xs">Forbidden phrases detected:</div>
                <ul className="ml-4 list-disc text-accent-danger">
                  {lint.forbidden.map((f, i) => (
                    <li key={`${f.phrase}-${i}`} className="font-mono text-xs">
                      “{f.phrase}” — …{f.context}…
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {lint.missingRequired.length > 0 && (
              <div>
                <div className="text-ink-muted text-xs">Required phrases missing:</div>
                <ul className="ml-4 list-disc text-accent-warn">
                  {lint.missingRequired.map((p) => (
                    <li key={p} className="font-mono text-xs">{p}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      <div
        className="panel-pad prose prose-invert max-w-none prose-headings:text-ink prose-p:text-ink-dim prose-strong:text-ink prose-a:text-accent prose-li:text-ink-dim prose-table:text-sm"
        dangerouslySetInnerHTML={{ __html: report.html }}
      />
    </>
  );
}
