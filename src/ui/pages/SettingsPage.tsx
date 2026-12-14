import { useEffect, useState } from 'react';
import { useStorage } from '../StorageProvider';
import { PageHeader } from '../util';
import { loadDemoData, DEMO_PROJECT_ID } from '@/demo/loadDemo';
import { annotationProblem, ProjectBundleSchema, type ProjectBundle } from '@/core/types';
import { APP_VERSION, SCHEMA_VERSION } from '@/core/version';
import { nowIso } from '@/core/util';

import { LS_OBSERVER, LS_THRESHOLD } from '../preferences';

export default function SettingsPage() {
  const storage = useStorage();
  const [observer, setObserver] = useState('');
  const [threshold, setThreshold] = useState(0.6);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    setObserver(localStorage.getItem(LS_OBSERVER) ?? '');
    const t = Number(localStorage.getItem(LS_THRESHOLD));
    if (!Number.isNaN(t) && t > 0) setThreshold(t);
  }, []);

  const savePrefs = () => {
    localStorage.setItem(LS_OBSERVER, observer);
    localStorage.setItem(LS_THRESHOLD, String(threshold));
    setStatus('Preferences saved.');
  };

  const loadDemo = async () => {
    await loadDemoData(storage);
    setStatus('Demo project loaded.');
  };

  const clearAll = async () => {
    if (
      !confirm(
        'This will permanently delete all projects, sessions, pose data, annotations, and ethograms stored in this browser. Continue?',
      )
    )
      return;
    const projects = await storage.listProjects();
    for (const p of projects) await storage.deleteProject(p.project_id);
    const ethograms = await storage.listEthograms();
    for (const e of ethograms) await storage.deleteEthogram(e.ethogram_id);
    setStatus('All local data cleared.');
  };

  const exportProject = async (projectId: string) => {
    const project = await storage.getProject(projectId);
    if (!project) return;
    const sessions = await storage.listSessions(projectId);
    const ethogramIds = new Set<string>();
    if (project.default_ethogram_id) ethogramIds.add(project.default_ethogram_id);
    sessions.forEach((s) => s.ethogram_id && ethogramIds.add(s.ethogram_id));
    const ethograms = (
      await Promise.all([...ethogramIds].map((id) => storage.getEthogram(id)))
    ).filter(Boolean) as ProjectBundle['ethograms'];

    const animals: ProjectBundle['animals'] = [];
    const annotations: ProjectBundle['annotations'] = [];
    const warnings: ProjectBundle['warnings'] = [];
    for (const s of sessions) {
      animals.push(...(await storage.listAnimals(s.session_id)));
      annotations.push(...(await storage.listAnnotations(s.session_id)));
      warnings.push(...(await storage.listWarnings(s.session_id)));
    }
    const bundle: ProjectBundle = {
      schema_version: SCHEMA_VERSION,
      app_version: APP_VERSION,
      exported_at: nowIso(),
      project,
      sessions,
      animals,
      ethograms,
      annotations,
      warnings,
      // Pose rows intentionally excluded by default — large; re-import source CSV.
      pose_rows: [],
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.project_id}.welfaretrace.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importBundle = async (file: File) => {
    // Validate the whole bundle before writing anything, so a bad file
    // never leaves a partial project behind.
    let parsed: ProjectBundle;
    try {
      parsed = ProjectBundleSchema.parse(JSON.parse(await file.text()));
    } catch (err) {
      setStatus(`Bundle not imported: ${err instanceof SyntaxError ? 'the file is not valid JSON' : 'it does not match the WelfareTrace bundle format'}.`);
      return;
    }
    for (const a of parsed.annotations) {
      const session = parsed.sessions.find((x) => x.session_id === a.session_id);
      const problem = annotationProblem(a, session);
      if (problem) {
        setStatus(`Bundle not imported: annotation ${a.annotation_id} — ${problem}`);
        return;
      }
    }
    await storage.upsertProject(parsed.project);
    for (const s of parsed.sessions) await storage.upsertSession(s);
    for (const e of parsed.ethograms) await storage.upsertEthogram(e);
    await storage.upsertAnimals(parsed.animals);
    for (const a of parsed.annotations) await storage.upsertAnnotation(a);
    await storage.addWarnings(parsed.warnings);
    if (parsed.pose_rows?.length) await storage.bulkAddPoseRows(parsed.pose_rows);
    setStatus(`Imported bundle for project "${parsed.project.name}".`);
  };

  return (
    <>
      <PageHeader title="Settings" subtitle="Local preferences and data management." />

      <div className="panel-pad mb-4 space-y-3">
        <h2 className="text-sm font-semibold">Defaults</h2>
        <div>
          <div className="label-xs mb-1">Default observer name</div>
          <input
            className="input"
            value={observer}
            onChange={(e) => setObserver(e.target.value)}
            placeholder="Your name"
          />
        </div>
        <div>
          <div className="label-xs mb-1">
            Default low-confidence threshold ({threshold.toFixed(2)})
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={threshold}
            onChange={(e) => setThreshold(Number(e.target.value))}
            className="w-full max-w-xs"
          />
        </div>
        <button className="btn-primary" onClick={savePrefs}>
          Save preferences
        </button>
      </div>

      <div className="panel-pad mb-4 space-y-3">
        <h2 className="text-sm font-semibold">Demo data</h2>
        <p className="text-sm text-ink-dim">
          Loads a synthetic 2-animal, 180-second pose session along with twelve example
          annotations. Project id: <code>{DEMO_PROJECT_ID}</code>.
        </p>
        <button className="btn-ghost" onClick={loadDemo}>
          Load demo data
        </button>
      </div>

      <div className="panel-pad mb-4 space-y-3">
        <h2 className="text-sm font-semibold">Project bundles</h2>
        <p className="text-sm text-ink-dim">
          Export and import <code>.welfaretrace.json</code> bundles for backup or
          sharing. Pose rows are omitted by default — re-import the source CSV after
          loading the bundle.
        </p>
        <div className="flex gap-2">
          <ExportPicker storage={storage} onExport={exportProject} />
          <label className="btn-ghost cursor-pointer">
            Import bundle…
            <input
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && importBundle(e.target.files[0])}
            />
          </label>
        </div>
      </div>

      <div className="panel-pad mb-4 space-y-3">
        <h2 className="text-sm font-semibold text-accent-danger">Danger zone</h2>
        <p className="text-sm text-ink-dim">
          Removes every project, session, ethogram, and annotation stored in this
          browser. There is no undo.
        </p>
        <button className="btn-danger" onClick={clearAll}>
          Clear all local data
        </button>
      </div>

      {status && (
        <div className="rounded-md border border-accent/30 bg-accent/10 p-3 text-sm text-ink">
          {status}
        </div>
      )}
    </>
  );
}

function ExportPicker({
  storage,
  onExport,
}: {
  storage: ReturnType<typeof useStorage>;
  onExport: (id: string) => void;
}) {
  const [projects, setProjects] = useState<{ project_id: string; name: string }[]>([]);
  const [id, setId] = useState('');
  useEffect(() => {
    storage.listProjects().then((ps) => {
      setProjects(ps);
      if (ps[0]) setId(ps[0].project_id);
    });
  }, [storage]);
  if (projects.length === 0)
    return <span className="text-xs text-ink-muted">No projects to export.</span>;
  return (
    <div className="flex items-center gap-2">
      <select className="input" value={id} onChange={(e) => setId(e.target.value)}>
        {projects.map((p) => (
          <option key={p.project_id} value={p.project_id}>
            {p.name}
          </option>
        ))}
      </select>
      <button className="btn-ghost" onClick={() => onExport(id)}>
        Export selected
      </button>
    </div>
  );
}
