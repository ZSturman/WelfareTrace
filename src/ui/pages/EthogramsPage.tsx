import { Link } from 'react-router-dom';
import { useStorage } from '../StorageProvider';
import { ErrorPanel, Loading, PageHeader, useAsync } from '../util';
import { DEFAULT_ETHOGRAM_ID, getDefaultEthogram } from '@/core/default-ethogram';
import { EthogramSchema } from '@/core/types';

export default function EthogramsPage() {
  const storage = useStorage();
  const { data, loading, error, reload } = useAsync(async () => {
    // Seed default if missing.
    if (!(await storage.getEthogram(DEFAULT_ETHOGRAM_ID))) {
      await storage.upsertEthogram(getDefaultEthogram());
    }
    return storage.listEthograms();
  }, []);

  if (loading) return <Loading />;
  if (error) return <ErrorPanel error={error} />;

  const createNew = async () => {
    const base = getDefaultEthogram();
    const id = `eth_${Math.random().toString(36).slice(2, 8)}`;
    const now = new Date().toISOString();
    await storage.upsertEthogram({
      ...base,
      ethogram_id: id,
      name: 'New ethogram',
      version: '0.1.0',
      created_at: now,
      updated_at: now,
    });
    reload();
  };

  const exportEthogram = async (id: string) => {
    const e = await storage.getEthogram(id);
    if (!e) return;
    const blob = new Blob([JSON.stringify(e, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${e.ethogram_id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importEthogram = async (file: File) => {
    const text = await file.text();
    const obj = JSON.parse(text);
    const parsed = EthogramSchema.parse(obj);
    await storage.upsertEthogram(parsed);
    reload();
  };

  return (
    <>
      <PageHeader
        title="Ethograms"
        subtitle="Behavior label dictionaries with definitions, criteria, and welfare notes."
        actions={
          <>
            <label className="btn-ghost cursor-pointer">
              Import JSON
              <input
                type="file"
                accept="application/json"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && importEthogram(e.target.files[0])}
              />
            </label>
            <button className="btn-primary" onClick={createNew}>
              + New ethogram
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {data?.map((e) => (
          <div key={e.ethogram_id} className="panel-pad">
            <div className="flex items-start justify-between">
              <div>
                <Link to={`/ethograms/${e.ethogram_id}`} className="text-base font-semibold text-ink hover:text-accent">
                  {e.name}
                </Link>
                <div className="text-[11px] text-ink-muted">
                  v{e.version} · {e.entries.length} labels · <span className="font-mono">{e.ethogram_id}</span>
                </div>
              </div>
              <div className="flex gap-2">
                <button className="btn-ghost" onClick={() => exportEthogram(e.ethogram_id)}>
                  Export
                </button>
                {e.ethogram_id !== DEFAULT_ETHOGRAM_ID && (
                  <button
                    className="text-xs text-ink-muted hover:text-accent-danger"
                    onClick={async () => {
                      if (!confirm(`Delete ethogram "${e.name}"?`)) return;
                      await storage.deleteEthogram(e.ethogram_id);
                      reload();
                    }}
                  >
                    Delete
                  </button>
                )}
              </div>
            </div>
            {e.description && (
              <p className="mt-2 text-sm text-ink-dim">{e.description}</p>
            )}
            <div className="mt-3 flex flex-wrap gap-1">
              {e.entries.map((entry) => (
                <span
                  key={entry.label}
                  className="chip border border-white/10 bg-bg-soft text-[11px]"
                  style={{ color: entry.color ?? '#9aa3c7' }}
                  title={entry.definition}
                >
                  {entry.label}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
