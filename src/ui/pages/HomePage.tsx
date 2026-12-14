import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStorage } from '../StorageProvider';
import { useAsync, ErrorPanel, Loading, PageHeader, Empty } from '../util';
import {
  loadCalms21Demo,
  loadDlcOpenfieldDemo,
  loadSyntheticDemo,
} from '@/demo/loadDemo';
import { formatDuration } from '@/core/util';

type DemoKey = 'calms21' | 'dlc' | 'synthetic';

export default function HomePage() {
  const storage = useStorage();
  const navigate = useNavigate();
  const [busy, setBusy] = useState<DemoKey | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const { data, loading, error, reload } = useAsync(async () => {
    const projects = await storage.listProjects();
    const withSessions = await Promise.all(
      projects.map(async (p) => ({
        project: p,
        sessions: await storage.listSessions(p.project_id),
      })),
    );
    return withSessions;
  }, []);

  if (loading) return <Loading />;
  if (error) return <ErrorPanel error={error} />;

  const loadDemo = async (which: DemoKey) => {
    setBusy(which);
    setLoadError(null);
    try {
      const { session } =
        which === 'calms21'
          ? await loadCalms21Demo(storage)
          : which === 'dlc'
            ? await loadDlcOpenfieldDemo(storage)
            : await loadSyntheticDemo(storage);
      navigate(`/session/${session.session_id}`);
    } catch (e) {
      setLoadError(
        e instanceof Error
          ? e.message
          : 'Demo failed to load. Run `npm run fetch-demo-data` to regenerate the bundled CSVs.',
      );
    } finally {
      setBusy(null);
    }
  };

  const empty = !data || data.length === 0;

  return (
    <>
      <PageHeader
        title="Projects"
        subtitle="Local projects stored in your browser. Nothing is uploaded."
        actions={
          <>
            <Link to="/welcome" className="btn-ghost">
              Walkthrough
            </Link>
            <Link to="/import" className="btn-primary">
              + Import pose data
            </Link>
          </>
        }
      />

      {empty && (
        <>
          <Empty>
            <div className="space-y-3 text-left">
              <div className="text-base text-ink">No projects yet.</div>
              <p className="text-ink-dim">
                You can either <strong>import your own pose CSV</strong> (WelfareTrace,
                SLEAP, DeepLabCut, or SimBA formats) — or load one of three demos so
                you can explore the workflow first.
              </p>
              <div className="text-xs text-ink-muted">
                New to WelfareTrace?{' '}
                <Link to="/welcome" className="text-accent hover:underline">
                  Take the 5-step walkthrough →
                </Link>
              </div>
            </div>
          </Empty>

          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <DemoButton
              title="CalMS21 (real)"
              subtitle="Two mice · 30 s · with annotations"
              detail="Real Caltech CalMS21 social-interaction data (CC-BY-4.0)."
              recommended
              busy={busy === 'calms21'}
              disabled={busy !== null}
              onClick={() => loadDemo('calms21')}
            />
            <DemoButton
              title="DLC openfield (real)"
              subtitle="One mouse · 116 frames · no annotations"
              detail="Real DeepLabCut openfield-Pranav example data."
              busy={busy === 'dlc'}
              disabled={busy !== null}
              onClick={() => loadDemo('dlc')}
            />
            <DemoButton
              title="Synthetic"
              subtitle="Two animals · 3 min · uncertainty showcase"
              detail="Deterministic synthetic data engineered to surface low-confidence spans and gaps."
              busy={busy === 'synthetic'}
              disabled={busy !== null}
              onClick={() => loadDemo('synthetic')}
            />
          </div>
        </>
      )}

      {loadError && (
        <div className="mt-3 rounded-md border border-accent-danger/40 bg-accent-danger/10 p-3 text-xs text-accent-danger">
          {loadError}
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        {data?.map(({ project, sessions }) => (
          <div key={project.project_id} className="panel-pad">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink">{project.name}</h2>
              <button
                className="text-xs text-ink-muted hover:text-accent-danger"
                onClick={async () => {
                  if (!confirm(`Delete project "${project.name}" and all its sessions?`)) return;
                  await storage.deleteProject(project.project_id);
                  reload();
                }}
              >
                Delete
              </button>
            </div>
            <p className="mt-1 text-xs text-ink-dim">
              {project.description || 'No description.'}
            </p>
            <div className="mt-3 space-y-2">
              {sessions.length === 0 && (
                <div className="text-xs text-ink-muted">No sessions yet.</div>
              )}
              {sessions.map((s) => (
                <Link
                  key={s.session_id}
                  to={`/session/${s.session_id}`}
                  className="flex items-center justify-between rounded-md border border-white/5 bg-bg-soft px-3 py-2 text-sm transition hover:border-accent/40"
                >
                  <div className="min-w-0">
                    <div className="truncate text-ink">{s.name}</div>
                    <div className="text-[11px] text-ink-muted">
                      {s.total_frames} frames · {formatDuration(s.duration_seconds)} ·{' '}
                      {s.source_format}
                    </div>
                  </div>
                  <span className="text-ink-muted">›</span>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div>

      {!empty && (
        <div className="mt-6 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
          <span>Load another demo:</span>
          <button
            className="btn-ghost text-xs"
            onClick={() => loadDemo('calms21')}
            disabled={busy !== null}
          >
            CalMS21
          </button>
          <button
            className="btn-ghost text-xs"
            onClick={() => loadDemo('dlc')}
            disabled={busy !== null}
          >
            DLC openfield
          </button>
          <button
            className="btn-ghost text-xs"
            onClick={() => loadDemo('synthetic')}
            disabled={busy !== null}
          >
            Synthetic
          </button>
        </div>
      )}
    </>
  );
}

function DemoButton({
  title,
  subtitle,
  detail,
  onClick,
  disabled,
  busy,
  recommended,
}: {
  title: string;
  subtitle: string;
  detail: string;
  onClick: () => void;
  disabled?: boolean;
  busy?: boolean;
  recommended?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`group flex flex-col rounded-md border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${
        recommended
          ? 'border-accent/40 bg-accent/5 hover:border-accent'
          : 'border-white/5 bg-bg-soft hover:border-accent/40'
      }`}
    >
      <div className="flex items-center justify-between">
        <div className="text-sm font-semibold text-ink">{title}</div>
        {recommended && <span className="pill-info text-[10px]">recommended</span>}
      </div>
      <div className="mt-1 text-[11px] text-ink-muted">{subtitle}</div>
      <div className="mt-2 text-xs text-ink-dim">{detail}</div>
      <div className="mt-2 text-xs text-accent group-hover:underline">
        {busy ? 'Loading…' : 'Load this demo →'}
      </div>
    </button>
  );
}
