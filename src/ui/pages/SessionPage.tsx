import { Link, useParams } from 'react-router-dom';
import { useStorage } from '../StorageProvider';
import { ErrorPanel, Loading, PageHeader, useAsync } from '../util';
import {
  detectLowConfidenceSpans,
  summariseByAnimal,
  summariseByBehavior,
} from '@/core/analytics';
import { formatDuration } from '@/core/util';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';

export default function SessionPage() {
  const { id } = useParams();
  const storage = useStorage();
  const { data, loading, error } = useAsync(async () => {
    const session = await storage.getSession(id!);
    if (!session) return null;
    const project = await storage.getProject(session.project_id);
    const animals = await storage.listAnimals(id!);
    const annotations = await storage.listAnnotations(id!);
    const warnings = await storage.listWarnings(id!);
    const poseSample = await storage.queryPose({ session_id: id!, limit: 20_000 });
    return { session, project, animals, annotations, warnings, poseSample };
  }, [id]);

  if (loading) return <Loading />;
  if (error) return <ErrorPanel error={error} />;
  if (!data || !data.session) return <ErrorPanel error={new Error('Session not found.')} />;

  const { session, project, animals, annotations, warnings, poseSample } = data;
  const byBehavior = summariseByBehavior(annotations);
  const byAnimal = summariseByAnimal(annotations);
  const lc = detectLowConfidenceSpans(poseSample, { threshold: 0.6 });
  const wCounts = warnings.reduce(
    (acc, w) => {
      acc[w.severity] = (acc[w.severity] ?? 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );

  return (
    <>
      <PageHeader
        title={session.name}
        subtitle={`${project?.name ?? ''} · ${session.source_format} · ${session.total_frames} frames · ${formatDuration(
          session.duration_seconds,
        )}`}
        actions={
          <>
            <Link to={`/session/${session.session_id}/annotate`} className="btn-ghost">
              Annotate
            </Link>
            <Link to={`/session/${session.session_id}/report`} className="btn-primary">
              Build report
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Stat label="Animals" value={animals.length} />
        <Stat label="Annotations" value={annotations.length} />
        <Stat
          label="Warnings"
          value={`${wCounts.error ?? 0} err · ${wCounts.warn ?? 0} warn · ${wCounts.info ?? 0} info`}
        />
        <Stat label="FPS" value={session.fps ?? '—'} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="panel-pad">
          <h2 className="mb-3 text-sm font-semibold">Behavior duration (s)</h2>
          {byBehavior.length === 0 ? (
            <div className="text-sm text-ink-muted">No annotations yet.</div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer>
                <BarChart data={byBehavior}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                  <XAxis dataKey="behavior_label" stroke="#9aa3c7" tick={{ fontSize: 11 }} />
                  <YAxis stroke="#9aa3c7" tick={{ fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      background: '#11172e',
                      border: '1px solid #ffffff10',
                      color: '#e6ecff',
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="total_duration_seconds" fill="#7aa2ff" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
        <div className="panel-pad">
          <h2 className="mb-3 text-sm font-semibold">Behavior count</h2>
          {byBehavior.length === 0 ? (
            <div className="text-sm text-ink-muted">No annotations yet.</div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer>
                <BarChart data={byBehavior}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                  <XAxis dataKey="behavior_label" stroke="#9aa3c7" tick={{ fontSize: 11 }} />
                  <YAxis stroke="#9aa3c7" tick={{ fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      background: '#11172e',
                      border: '1px solid #ffffff10',
                      color: '#e6ecff',
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="count" fill="#5ec88c" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="panel-pad">
          <h2 className="mb-2 text-sm font-semibold">By animal</h2>
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-ink-muted">
              <tr>
                <th className="py-1">Animal</th>
                <th>Annotations</th>
                <th>Duration</th>
                <th>Labels</th>
              </tr>
            </thead>
            <tbody>
              {byAnimal.map((r) => (
                <tr key={r.animal_id} className="border-t border-white/5">
                  <td className="py-1 font-mono text-xs">{r.animal_id}</td>
                  <td>{r.annotation_count}</td>
                  <td>{formatDuration(r.total_duration_seconds)}</td>
                  <td className="text-ink-dim">{r.observed_behaviors.join(', ')}</td>
                </tr>
              ))}
              {byAnimal.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-3 text-ink-muted">
                    No annotations yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="panel-pad">
          <h2 className="mb-2 text-sm font-semibold">
            Low-confidence tracking spans
            <span className="ml-2 text-xs font-normal text-ink-muted">
              (from sampled pose; threshold 0.6)
            </span>
          </h2>
          {lc.length === 0 ? (
            <div className="text-sm text-ink-muted">None detected at this threshold.</div>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-ink-muted">
                <tr>
                  <th className="py-1">Animal</th>
                  <th>Start</th>
                  <th>End</th>
                  <th>Mean conf.</th>
                </tr>
              </thead>
              <tbody>
                {lc.map((s, i) => (
                  <tr key={i} className="border-t border-white/5">
                    <td className="py-1 font-mono text-xs">{s.animal_id}</td>
                    <td>{s.start_time_seconds.toFixed(2)}s</td>
                    <td>{s.end_time_seconds.toFixed(2)}s</td>
                    <td>{s.mean_confidence.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="panel-pad mt-4">
        <h2 className="mb-2 text-sm font-semibold">Import warnings</h2>
        {warnings.length === 0 ? (
          <div className="text-sm text-ink-muted">No warnings recorded.</div>
        ) : (
          <ul className="space-y-1 text-sm">
            {warnings.slice(0, 20).map((w) => (
              <li key={w.warning_id} className="flex items-start gap-2">
                <span
                  className={
                    w.severity === 'error'
                      ? 'pill-danger'
                      : w.severity === 'warn'
                        ? 'pill-warn'
                        : 'pill-info'
                  }
                >
                  {w.severity}
                </span>
                <div>
                  <div className="font-mono text-[11px] text-ink-muted">{w.code}</div>
                  <div className="text-ink-dim">{w.message}</div>
                </div>
              </li>
            ))}
            {warnings.length > 20 && (
              <li className="text-xs text-ink-muted">… and {warnings.length - 20} more.</li>
            )}
          </ul>
        )}
      </div>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="panel-pad">
      <div className="label-xs">{label}</div>
      <div className="mt-1 text-lg font-semibold text-ink">{value}</div>
    </div>
  );
}
