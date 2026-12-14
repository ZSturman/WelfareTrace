import { useState } from 'react';
import { defaultLowConfidenceThreshold, defaultObserver } from '../preferences';
import { useNavigate } from 'react-router-dom';
import { useStorage } from '../StorageProvider';
import { PageHeader } from '../util';
import { ALL_IMPORTERS, chooseImporter, type Importer, type ImporterContext } from '@/importers';
import { nowIso, sha256, shortId, uuid } from '@/core/util';
import { DEFAULT_ETHOGRAM_ID, getDefaultEthogram } from '@/core/default-ethogram';
import type { Animal, ImportWarning, Project, Session } from '@/core/types';

export default function ImportPage() {
  const storage = useStorage();
  const navigate = useNavigate();
  const [file, setFile] = useState<File | null>(null);
  const [chosen, setChosen] = useState<Importer | null>(null);
  const [scores, setScores] = useState<{ key: string; score: number }[]>([]);
  const [projectName, setProjectName] = useState('');
  const [sessionName, setSessionName] = useState('');
  const [observer, setObserver] = useState(defaultObserver);
  const [busy, setBusy] = useState(false);
  const [warnings, setWarnings] = useState<ImportWarning[] | null>(null);
  const [threshold, setThreshold] = useState(() => defaultLowConfidenceThreshold());

  const onFile = async (f: File) => {
    setFile(f);
    setSessionName(f.name.replace(/\.[^.]+$/, ''));
    setWarnings(null);
    const pick = await chooseImporter(f);
    setChosen(pick.importer);
    setScores(pick.scores);
  };

  const doImport = async () => {
    if (!file || !chosen) return;
    setBusy(true);
    try {
      const session_id = shortId('sess');
      const project_id = shortId('proj');
      const ctx: ImporterContext = {
        session_id,
        lowConfidenceThreshold: threshold,
        coordinateGapFrames: 30,
      };
      const result = await chosen.parse(file, ctx);
      // Nothing is written for a fatal or empty import: show the warnings and stop.
      const fatal = result.warnings.some((w) => w.severity === 'error');
      if (fatal || result.rows.length === 0) {
        setWarnings(
          result.rows.length === 0 && !fatal
            ? [
                ...result.warnings,
                {
                  warning_id: uuid(),
                  session_id,
                  severity: 'error',
                  code: 'empty_file',
                  message: 'The file contains no pose rows, so nothing was imported.',
                  details: {},
                  created_at: nowIso(),
                },
              ]
            : result.warnings,
        );
        return;
      }
      const text = await file.text();
      const source_sha256 = await sha256(text);
      const now = nowIso();

      // Ensure default ethogram seeded.
      if (!(await storage.getEthogram(DEFAULT_ETHOGRAM_ID))) {
        await storage.upsertEthogram(getDefaultEthogram());
      }

      const project: Project = {
        project_id,
        name: projectName || `Imported · ${new Date().toLocaleDateString()}`,
        description: '',
        default_ethogram_id: DEFAULT_ETHOGRAM_ID,
        observer_name: observer,
        created_at: now,
        updated_at: now,
      };
      const totalFrames =
        result.rows.length === 0
          ? 0
          : Math.max(...result.rows.map((r) => r.frame)) + 1;
      const durationSeconds =
        result.rows.length === 0 ? 0 : Math.max(...result.rows.map((r) => r.timestamp_seconds));
      const session: Session = {
        session_id,
        project_id,
        name: sessionName || file.name,
        source_filename: file.name,
        source_format: chosen.key,
        source_sha256,
        video_filename: '',
        fps: result.fps ?? undefined,
        total_frames: totalFrames,
        duration_seconds: durationSeconds,
        ethogram_id: DEFAULT_ETHOGRAM_ID,
        notes: '',
        imported_at: now,
      };
      await storage.upsertProject(project);
      await storage.upsertSession(session);
      if (result.rows.length > 0) await storage.bulkAddPoseRows(result.rows);
      const animals: Animal[] = result.animals.map((id) => ({
        animal_id: id,
        session_id,
        display_name: id,
        bodyparts: result.bodyparts,
        frame_count: totalFrames,
      }));
      await storage.upsertAnimals(animals);
      await storage.addWarnings(result.warnings);
      setWarnings(result.warnings);

      navigate(`/session/${session_id}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Import pose data"
        subtitle="Select a local CSV file. WelfareTrace will try to auto-detect the format and surface every validation warning."
      />

      <div className="panel-pad space-y-4">
        <div>
          <div className="label-xs mb-1">Source file</div>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
            className="block w-full text-sm text-ink-dim file:mr-3 file:rounded-md file:border-0 file:bg-accent
                       file:px-3 file:py-1.5 file:text-bg file:hover:bg-accent/90"
          />
        </div>

        {file && (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            <div>
              <div className="label-xs mb-1">Importer</div>
              <select
                className="input"
                value={chosen?.key ?? ''}
                onChange={(e) =>
                  setChosen(ALL_IMPORTERS.find((i) => i.key === e.target.value) ?? null)
                }
              >
                <option value="">— Select —</option>
                {ALL_IMPORTERS.map((i) => {
                  const score = scores.find((s) => s.key === i.key)?.score ?? 0;
                  return (
                    <option key={i.key} value={i.key}>
                      {i.label} {score > 0 ? `(match ${(score * 100).toFixed(0)}%)` : ''}
                    </option>
                  );
                })}
              </select>
            </div>
            <div>
              <div className="label-xs mb-1">Project name</div>
              <input
                className="input"
                placeholder={`Imported · ${new Date().toLocaleDateString()}`}
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
              />
            </div>
            <div>
              <div className="label-xs mb-1">Session name</div>
              <input
                className="input"
                value={sessionName}
                onChange={(e) => setSessionName(e.target.value)}
              />
            </div>
            <div>
              <div className="label-xs mb-1">Observer of record</div>
              <input
                className="input"
                placeholder="Your name"
                value={observer}
                onChange={(e) => setObserver(e.target.value)}
              />
            </div>
            <div>
              <div className="label-xs mb-1">
                Low-confidence threshold ({threshold.toFixed(2)})
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={threshold}
                onChange={(e) => setThreshold(Number(e.target.value))}
                className="w-full"
              />
            </div>
          </div>
        )}

        <div className="flex items-center gap-2">
          <button className="btn-primary" disabled={!file || !chosen || busy} onClick={doImport}>
            {busy ? 'Importing…' : 'Import'}
          </button>
          {file && (
            <span className="text-xs text-ink-muted">
              {file.name} · {(file.size / 1024).toFixed(1)} KB
            </span>
          )}
        </div>
      </div>

      {warnings && warnings.length > 0 && (
        <div className="panel-pad mt-5">
          <h2 className="mb-2 text-sm font-semibold">
            Import warnings ({warnings.length})
          </h2>
          <ul className="space-y-1 text-sm">
            {warnings.map((w) => (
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
          </ul>
        </div>
      )}
    </>
  );
}
