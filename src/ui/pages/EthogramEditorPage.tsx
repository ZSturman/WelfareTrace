import { useParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useStorage } from '../StorageProvider';
import { ErrorPanel, Loading, PageHeader, useAsync } from '../util';
import type { Ethogram, EthogramEntry } from '@/core/types';
import { EthogramCategory } from '@/core/types';

export default function EthogramEditorPage() {
  const { id } = useParams();
  const storage = useStorage();
  const { data, loading, error, reload } = useAsync(
    () => storage.getEthogram(id!),
    [id],
  );
  const [draft, setDraft] = useState<Ethogram | null>(null);

  useEffect(() => {
    if (data) setDraft(structuredClone(data));
  }, [data]);

  if (loading) return <Loading />;
  if (error) return <ErrorPanel error={error} />;
  if (!draft) return <Loading />;

  const save = async () => {
    draft.updated_at = new Date().toISOString();
    await storage.upsertEthogram(draft);
    reload();
  };

  const updateEntry = (i: number, patch: Partial<EthogramEntry>) => {
    const copy = structuredClone(draft);
    copy.entries[i] = { ...copy.entries[i], ...patch };
    setDraft(copy);
  };

  const removeEntry = (i: number) => {
    const copy = structuredClone(draft);
    copy.entries.splice(i, 1);
    setDraft(copy);
  };

  const addEntry = () => {
    const copy = structuredClone(draft);
    copy.entries.push({
      label: 'new_label',
      definition: '',
      inclusion_criteria: '',
      exclusion_criteria: '',
      welfare_relevance: '',
      caution: '',
      category: 'observation-only',
      species_context: '',
    });
    setDraft(copy);
  };

  return (
    <>
      <PageHeader
        title={draft.name}
        subtitle={`v${draft.version} · ${draft.entries.length} labels`}
        actions={<button className="btn-primary" onClick={save}>Save</button>}
      />

      <div className="panel-pad mb-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        <div>
          <div className="label-xs mb-1">Name</div>
          <input
            className="input"
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          />
        </div>
        <div>
          <div className="label-xs mb-1">Version</div>
          <input
            className="input"
            value={draft.version}
            onChange={(e) => setDraft({ ...draft, version: e.target.value })}
          />
        </div>
        <div className="md:col-span-3">
          <div className="label-xs mb-1">Description</div>
          <textarea
            className="input min-h-[60px]"
            value={draft.description}
            onChange={(e) => setDraft({ ...draft, description: e.target.value })}
          />
        </div>
      </div>

      <div className="space-y-3">
        {draft.entries.map((entry, i) => (
          <div key={i} className="panel-pad">
            <div className="mb-2 flex items-center justify-between">
              <input
                className="input w-60 font-mono text-sm"
                value={entry.label}
                onChange={(e) => updateEntry(i, { label: e.target.value })}
              />
              <div className="flex items-center gap-2">
                <select
                  className="input w-56"
                  value={entry.category}
                  onChange={(e) =>
                    updateEntry(i, { category: e.target.value as EthogramEntry['category'] })
                  }
                >
                  {EthogramCategory.options.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="color"
                  value={entry.color ?? '#7aa2ff'}
                  onChange={(e) => updateEntry(i, { color: e.target.value })}
                  className="h-8 w-10 cursor-pointer rounded border border-white/10 bg-transparent"
                />
                <button className="text-xs text-ink-muted hover:text-accent-danger" onClick={() => removeEntry(i)}>
                  Remove
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              <Field label="Definition" value={entry.definition} onChange={(v) => updateEntry(i, { definition: v })} multiline />
              <Field
                label="Inclusion criteria"
                value={entry.inclusion_criteria}
                onChange={(v) => updateEntry(i, { inclusion_criteria: v })}
                multiline
              />
              <Field
                label="Exclusion criteria"
                value={entry.exclusion_criteria}
                onChange={(v) => updateEntry(i, { exclusion_criteria: v })}
                multiline
              />
              <Field
                label="Welfare relevance"
                value={entry.welfare_relevance}
                onChange={(v) => updateEntry(i, { welfare_relevance: v })}
                multiline
              />
              <Field
                label="Caution"
                value={entry.caution}
                onChange={(v) => updateEntry(i, { caution: v })}
                multiline
              />
              <Field
                label="Species / context"
                value={entry.species_context}
                onChange={(v) => updateEntry(i, { species_context: v })}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="mt-3">
        <button className="btn-ghost" onClick={addEntry}>
          + Add label
        </button>
      </div>
    </>
  );
}

function Field({
  label,
  value,
  onChange,
  multiline = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  multiline?: boolean;
}) {
  return (
    <div>
      <div className="label-xs mb-1">{label}</div>
      {multiline ? (
        <textarea className="input min-h-[60px]" value={value} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input className="input" value={value} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}
