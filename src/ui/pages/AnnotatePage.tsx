import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useStorage } from '../StorageProvider';
import { ErrorPanel, Loading, PageHeader, useAsync } from '../util';
import { Timeline } from '../components/Timeline';
import { annotationProblem, type Annotation, type EthogramEntry } from '@/core/types';
import { detectLowConfidenceSpans } from '@/core/analytics';
import { nowIso, uuid, formatDuration } from '@/core/util';
import { DEMO_PROJECT_IDS } from '@/demo/loadDemo';

export default function AnnotatePage() {
  const { id } = useParams();
  const storage = useStorage();
  const { data, loading, error, reload } = useAsync(async () => {
    const session = await storage.getSession(id!);
    if (!session) return null;
    const animals = await storage.listAnimals(id!);
    const annotations = await storage.listAnnotations(id!);
    const ethogram = session.ethogram_id
      ? await storage.getEthogram(session.ethogram_id)
      : undefined;
    const poseSample = await storage.queryPose({ session_id: id!, limit: 50_000 });
    return { session, animals, annotations, ethogram, poseSample };
  }, [id]);

  const [currentTime, setCurrentTime] = useState(0);
  const [selection, setSelection] = useState<{ start: number; end: number } | null>(null);
  const [selectedAnimal, setSelectedAnimal] = useState<string>('');
  const [selectedLabel, setSelectedLabel] = useState<string>('');
  const [observerConf, setObserverConf] = useState(0.8);
  const [notes, setNotes] = useState('');
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [observer, setObserver] = useState('');
  const [saveError, setSaveError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Default selections once data lands.
  useEffect(() => {
    if (!data) return;
    if (!selectedAnimal && data.animals[0]) setSelectedAnimal(data.animals[0].animal_id);
    if (!selectedLabel && data.ethogram?.entries[0])
      setSelectedLabel(data.ethogram.entries[0].label);
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName?.match(/INPUT|TEXTAREA|SELECT/)) return;
      if (!data) return;
      const fps = data.session?.fps ?? 30;
      const v = videoRef.current;
      if (e.key === ' ') {
        e.preventDefault();
        if (v) {
          v.paused ? v.play() : v.pause();
        }
      } else if (e.key === ',') {
        setCurrentTime((t) => Math.max(0, t - 1 / fps));
      } else if (e.key === '.') {
        setCurrentTime((t) => t + 1 / fps);
      } else if (e.key.toLowerCase() === 'j') {
        if (v) v.playbackRate = Math.max(-4, (v.playbackRate || 1) - 1);
      } else if (e.key.toLowerCase() === 'k') {
        if (v) v.playbackRate = 1;
      } else if (e.key.toLowerCase() === 'l') {
        if (v) v.playbackRate = Math.min(4, (v.playbackRate || 1) + 1);
      } else if (e.key.toLowerCase() === 'i') {
        setSelection((s) => ({ start: currentTime, end: s?.end ?? currentTime }));
      } else if (e.key.toLowerCase() === 'o') {
        setSelection((s) => ({ start: s?.start ?? currentTime, end: currentTime }));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [data, currentTime]);

  // Keep video in sync with currentTime when scrubbing from timeline.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (Math.abs(v.currentTime - currentTime) > 0.05) v.currentTime = currentTime;
  }, [currentTime]);

  const lowConfSpans = useMemo(
    () => (data ? detectLowConfidenceSpans(data.poseSample, { threshold: 0.6 }) : []),
    [data],
  );
  const ethogramByLabel = useMemo(() => {
    const map: Record<string, EthogramEntry> = {};
    data?.ethogram?.entries.forEach((e) => (map[e.label] = e));
    return map;
  }, [data]);

  if (loading) return <Loading />;
  if (error) return <ErrorPanel error={error} />;
  if (!data || !data.session) return <ErrorPanel error={new Error('Session not found.')} />;

  const { session, animals, annotations, ethogram } = data;

  const onVideoFile = (f: File) => {
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    setVideoUrl(URL.createObjectURL(f));
  };

  const saveAnnotation = async () => {
    if (!selection || !selectedAnimal || !selectedLabel) return;
    const fps = session.fps ?? 30;
    const now = nowIso();
    const a: Annotation = {
      annotation_id: uuid(),
      session_id: session.session_id,
      animal_id: selectedAnimal,
      behavior_label: selectedLabel,
      start_frame: Math.round(selection.start * fps),
      end_frame: Math.round(selection.end * fps),
      start_time_seconds: Number(selection.start.toFixed(3)),
      end_time_seconds: Number(selection.end.toFixed(3)),
      observer: observer || 'unknown',
      observer_confidence: observerConf,
      notes,
      created_at: now,
      updated_at: now,
      source: 'human',
    };
    const problem =
      a.end_time_seconds <= a.start_time_seconds
        ? 'Select an interval with a positive length (end after start).'
        : annotationProblem(a, session);
    if (problem) {
      setSaveError(problem);
      return;
    }
    setSaveError(null);
    await storage.upsertAnnotation(a);
    setNotes('');
    setSelection(null);
    reload();
  };

  const deleteAnnotation = async (annotation_id: string) => {
    await storage.deleteAnnotation(annotation_id);
    reload();
  };

  const exportAnnotationsCsv = () => {
    const header =
      'annotation_id,session_id,animal_id,behavior_label,start_frame,end_frame,start_time_seconds,end_time_seconds,observer,observer_confidence,notes,created_at,updated_at,source\n';
    const lines = annotations.map((a) =>
      [
        a.annotation_id,
        a.session_id,
        a.animal_id,
        a.behavior_label,
        a.start_frame,
        a.end_frame,
        a.start_time_seconds,
        a.end_time_seconds,
        a.observer,
        a.observer_confidence,
        JSON.stringify(a.notes),
        a.created_at,
        a.updated_at,
        a.source,
      ].join(','),
    );
    const blob = new Blob([header + lines.join('\n') + '\n'], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${session.session_id}_annotations.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <PageHeader
        title={`Annotate · ${session.name}`}
        subtitle={`${session.total_frames} frames · ${formatDuration(session.duration_seconds)} · ${session.fps ?? '—'} fps`}
        actions={
          <>
            <Link to={`/session/${session.session_id}`} className="btn-ghost">
              ← Dashboard
            </Link>
            <button className="btn-ghost" onClick={exportAnnotationsCsv}>
              Export annotations CSV
            </button>
            <Link to={`/session/${session.session_id}/report`} className="btn-primary">
              Build report
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="panel-pad lg:col-span-2">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Video</h2>
            <label className="cursor-pointer text-xs text-accent hover:underline">
              {videoUrl ? 'Replace video file' : 'Attach local video'}
              <input
                type="file"
                accept="video/*"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && onVideoFile(e.target.files[0])}
              />
            </label>
          </div>
          {videoUrl ? (
            <video
              ref={videoRef}
              src={videoUrl}
              controls
              className="w-full rounded-md bg-black"
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            />
          ) : (
            <DemoVideoHint projectId={session.project_id} />
          )}
        </div>

        <div className="panel-pad">
          <h2 className="mb-2 text-sm font-semibold">Annotation editor</h2>
          <div className="space-y-2">
            <div>
              <div className="label-xs mb-1">Animal</div>
              <select
                className="input"
                value={selectedAnimal}
                onChange={(e) => setSelectedAnimal(e.target.value)}
              >
                {animals.map((a) => (
                  <option key={a.animal_id} value={a.animal_id}>
                    {a.animal_id}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <div className="label-xs mb-1">Behavior</div>
              <select
                className="input"
                value={selectedLabel}
                onChange={(e) => setSelectedLabel(e.target.value)}
              >
                {ethogram?.entries.map((en) => (
                  <option key={en.label} value={en.label}>
                    {en.label} · {en.category}
                  </option>
                ))}
              </select>
              {ethogramByLabel[selectedLabel] && (
                <div className="mt-1 space-y-1 text-[11px] text-ink-muted">
                  <div>{ethogramByLabel[selectedLabel].definition}</div>
                  {ethogramByLabel[selectedLabel].caution && (
                    <div className="text-accent-warn">
                      ⚠ {ethogramByLabel[selectedLabel].caution}
                    </div>
                  )}
                </div>
              )}
            </div>
            <div>
              <div className="label-xs mb-1">Observer</div>
              <input
                className="input"
                placeholder="Your name"
                value={observer}
                onChange={(e) => setObserver(e.target.value)}
              />
            </div>
            <div>
              <div className="label-xs mb-1">
                Observer confidence ({observerConf.toFixed(2)})
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={observerConf}
                onChange={(e) => setObserverConf(Number(e.target.value))}
                className="w-full"
              />
            </div>
            <div>
              <div className="label-xs mb-1">Notes</div>
              <textarea
                className="input min-h-[60px]"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
            <div className="rounded-md border border-white/5 bg-bg-soft p-2 text-xs">
              <div className="text-ink-muted">Selection</div>
              <div className="font-mono">
                {selection
                  ? `${selection.start.toFixed(2)}s → ${selection.end.toFixed(2)}s (${(selection.end - selection.start).toFixed(2)}s)`
                  : '— none —'}
              </div>
            </div>
            <button
              className="btn-primary w-full"
              disabled={!selection || !selectedAnimal || !selectedLabel}
              onClick={saveAnnotation}
            >
              Save annotation
            </button>
            {saveError && (
              <div role="alert" className="text-xs text-red-400">
                {saveError}
              </div>
            )}
            <div className="text-[11px] text-ink-muted">
              Shortcuts: <kbd>Space</kbd> play/pause · <kbd>,</kbd> / <kbd>.</kbd> step
              frame · <kbd>I</kbd> / <kbd>O</kbd> set in/out · <kbd>J/K/L</kbd> shuttle
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4">
        <Timeline
          durationSeconds={session.duration_seconds || 1}
          fps={session.fps ?? 30}
          currentTime={currentTime}
          selection={selection}
          animals={animals.map((a) => a.animal_id)}
          annotations={annotations}
          warnings={[]}
          lowConfidenceSpans={lowConfSpans}
          ethogramByLabel={ethogramByLabel}
          onSeek={setCurrentTime}
          onSelectionChange={setSelection}
        />
      </div>

      <div className="panel-pad mt-4">
        <h2 className="mb-2 text-sm font-semibold">Annotations ({annotations.length})</h2>
        <div className="max-h-72 overflow-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-ink-muted">
              <tr>
                <th className="py-1">Animal</th>
                <th>Behavior</th>
                <th>Start</th>
                <th>End</th>
                <th>Observer</th>
                <th>Conf.</th>
                <th>Notes</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {annotations.map((a) => (
                <tr key={a.annotation_id} className="border-t border-white/5">
                  <td className="py-1 font-mono text-xs">{a.animal_id}</td>
                  <td>
                    <span
                      className="chip"
                      style={{
                        background: (ethogramByLabel[a.behavior_label]?.color ?? '#7aa2ff') + '33',
                        color: ethogramByLabel[a.behavior_label]?.color ?? '#7aa2ff',
                      }}
                    >
                      {a.behavior_label}
                    </span>
                  </td>
                  <td>{a.start_time_seconds.toFixed(2)}s</td>
                  <td>{a.end_time_seconds.toFixed(2)}s</td>
                  <td className="text-ink-dim">{a.observer}</td>
                  <td>{a.observer_confidence.toFixed(2)}</td>
                  <td className="max-w-[24ch] truncate text-ink-dim" title={a.notes}>
                    {a.notes}
                  </td>
                  <td>
                    <button
                      className="text-xs text-ink-muted hover:text-accent-danger"
                      onClick={() => deleteAnnotation(a.annotation_id)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {annotations.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-3 text-ink-muted">
                    No annotations yet. Shift-drag on the timeline to start.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// DemoVideoHint — shown in the empty video panel for demo sessions
// ---------------------------------------------------------------------------

const DEMO_VIDEO_FILES: Record<string, string> = {
  [DEMO_PROJECT_IDS.calms21]:     'examples/demo/sources/calms21_mouse071_first30s.mp4',
  [DEMO_PROJECT_IDS.dlcOpenfield]: 'examples/demo/sources/dlc_openfield_m4s1.mp4',
};

function DemoVideoHint({ projectId }: { projectId: string }) {
  const file = DEMO_VIDEO_FILES[projectId];
  if (file) {
    return (
      <div className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-md border border-dashed border-white/10 p-4 text-center text-sm text-ink-muted">
        <div className="text-base">🎬 Demo video available</div>
        <ol className="list-decimal space-y-1 text-left text-xs">
          <li>
            In your terminal run:{' '}
            <code className="rounded bg-bg-soft px-1 py-0.5 font-mono">
              npm run fetch-demo-videos
            </code>
          </li>
          <li>
            Use{' '}
            <span className="text-accent">Attach local video</span> above and open:
            <br />
            <code className="mt-0.5 block rounded bg-bg-soft px-1 py-0.5 font-mono text-[11px] leading-relaxed">
              {file}
            </code>
          </li>
        </ol>
        <div className="text-[11px] text-ink-muted/60">
          Pose-only annotation works without a video — this step is optional.
        </div>
      </div>
    );
  }
  return (
    <div className="grid min-h-64 place-items-center rounded-md border border-dashed border-white/10 text-sm text-ink-muted">
      No video attached. Pose-only annotation works without one.
    </div>
  );
}
