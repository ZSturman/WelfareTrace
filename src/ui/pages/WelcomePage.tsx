/**
 * First-run walkthrough. Five lightweight steps that orient a new user:
 *
 *   1. What WelfareTrace is (and is not)
 *   2. How data flows through the app
 *   3. Try a demo (CalMS21, DLC openfield, or synthetic)
 *   4. Annotation workflow + keyboard shortcuts
 *   5. Report + ethical lint
 *
 * The route is `/welcome`. The first time a browser visits the SPA we
 * redirect from `/` to here (see App.tsx). The "Don't show this again"
 * checkbox writes `welfaretrace.firstRunSeen=1` to localStorage; the user
 * can revisit any time via the Help nav entry.
 */
/* eslint-disable react-refresh/only-export-components */
import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStorage } from '../StorageProvider';
import {
  loadCalms21Demo,
  loadDlcOpenfieldDemo,
  loadSyntheticDemo,
} from '@/demo/loadDemo';
import { APP_NAME, APP_VERSION } from '@/core/version';

const FIRST_RUN_KEY = 'welfaretrace.firstRunSeen';

export function markFirstRunSeen(): void {
  try {
    localStorage.setItem(FIRST_RUN_KEY, '1');
  } catch {
    /* localStorage disabled — silently ignore */
  }
}

export function hasSeenFirstRun(): boolean {
  try {
    return localStorage.getItem(FIRST_RUN_KEY) === '1';
  } catch {
    return true; // fail closed: if we can't read storage, don't loop the redirect
  }
}

interface Step {
  title: string;
  body: ReactNode;
}

export default function WelcomePage() {
  const storage = useStorage();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [dontShow, setDontShow] = useState(true);
  const [busy, setBusy] = useState<null | 'calms21' | 'dlc' | 'synthetic'>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const runDemo = async (which: 'calms21' | 'dlc' | 'synthetic') => {
    setBusy(which);
    setLoadError(null);
    try {
      const { session } =
        which === 'calms21'
          ? await loadCalms21Demo(storage)
          : which === 'dlc'
            ? await loadDlcOpenfieldDemo(storage)
            : await loadSyntheticDemo(storage);
      if (dontShow) markFirstRunSeen();
      navigate(`/session/${session.session_id}`);
    } catch (e) {
      setLoadError(
        e instanceof Error
          ? e.message
          : 'Failed to load the demo. Run `npm run fetch-demo-data` to regenerate the bundled CSVs.',
      );
    } finally {
      setBusy(null);
    }
  };

  const steps: Step[] = [
    {
      title: `Welcome to ${APP_NAME}`,
      body: (
        <>
          <p>
            WelfareTrace is a <strong>local-first review workbench</strong> for animal
            behavior data. It does <em>not</em> do pose estimation, and it does{' '}
            <em>not</em> diagnose welfare. It takes pose tracking that you have already
            produced (SLEAP, DeepLabCut, SimBA, idtracker.ai) and helps you{' '}
            <strong>annotate behavior, surface uncertainty, and produce a citable
              report</strong>{' '}
            — all in your browser, with no server.
          </p>
          <ul className="ml-5 list-disc text-ink-dim">
            <li>Nothing you import is uploaded anywhere.</li>
            <li>Pose, annotations, and reports live in IndexedDB on this machine.</li>
            <li>Low-confidence tracking and missing-data gaps are <em>shown</em>, never hidden.</li>
            <li>Reports are linted for forbidden clinical / treatment language.</li>
          </ul>
        </>
      ),
    },
    {
      title: 'How data flows',
      body: (
        <>
          <p>The full pipeline is four steps:</p>
          <pre className="overflow-auto rounded-md border border-white/5 bg-bg-soft p-3 text-[11px] leading-relaxed text-ink">
{`  ┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐
  │  IMPORT  │ →  │ ANNOTATE │ →  │ ETHOGRAM │ →  │  REPORT  │
  │ pose CSV │    │  spans   │    │  review  │    │  + lint  │
  └──────────┘    └──────────┘    └──────────┘    └──────────┘
       │              │                │                │
       └─ warnings ───┴── confidence ──┴── provenance ──┘`}
          </pre>
          <p className="mt-3">
            Every step preserves <strong>provenance</strong> — source file sha256,
            observer name, observer confidence, ethogram version, app version. The
            final report includes all of it.
          </p>
        </>
      ),
    },
    {
      title: 'Try a demo',
      body: (
        <>
          <p>Three demos ship with the app:</p>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            <DemoCard
              label="CalMS21 (real)"
              subtitle="Two mice · social interaction · 30 s · with annotations"
              detail="Real Caltech CalMS21 data (CC-BY-4.0). Two-mouse resident–intruder assay with human-annotator behavior labels."
              recommended
              disabled={busy !== null}
              busy={busy === 'calms21'}
              onClick={() => runDemo('calms21')}
            />
            <DemoCard
              label="DLC openfield (real)"
              subtitle="One mouse · open-field · 116 frames · no annotations"
              detail="Real DeepLabCut openfield-Pranav example data. Practise the annotation workflow on a real video."
              disabled={busy !== null}
              busy={busy === 'dlc'}
              onClick={() => runDemo('dlc')}
            />
            <DemoCard
              label="Synthetic"
              subtitle="Two animals · 3 min · engineered low-confidence span"
              detail="Deterministic synthetic data designed to showcase how WelfareTrace surfaces uncertainty."
              disabled={busy !== null}
              busy={busy === 'synthetic'}
              onClick={() => runDemo('synthetic')}
            />
          </div>
          {loadError && (
            <div className="mt-3 rounded-md border border-accent-danger/40 bg-accent-danger/10 p-3 text-xs text-accent-danger">
              {loadError}
            </div>
          )}
          <p className="mt-3 text-xs text-ink-muted">
            Prefer your own data?{' '}
            <Link to="/import" className="text-accent hover:underline">
              Go to the Import page
            </Link>{' '}
            — supports WelfareTrace, SLEAP, DeepLabCut, and SimBA CSV formats.
          </p>
        </>
      ),
    },
    {
      title: 'Annotate behavior',
      body: (
        <>
          <p>
            From a session, click <strong>Annotate</strong>. You will see a frame
            scrubber, the pose timeline, the ethogram, and a list of current
            annotation spans for the selected animal.
          </p>
          <div className="mt-2 grid gap-2 md:grid-cols-2">
            <Kbd combo=", / .">Step back / forward one frame</Kbd>
            <Kbd combo="J / K / L">Shuttle back / pause / shuttle forward</Kbd>
            <Kbd combo="Space">Play / pause</Kbd>
            <Kbd combo="I / O">Mark in / out point for current span</Kbd>
            <Kbd combo="1 – 9">Apply ethogram entry N to current span</Kbd>
            <Kbd combo="Backspace">Delete selected span</Kbd>
          </div>
          <p className="mt-3 text-xs text-ink-muted">
            Every span records the observer, the observer's confidence, and an optional
            free-text note. You can always come back and edit.
          </p>
        </>
      ),
    },
    {
      title: 'Report &amp; ethical lint',
      body: (
        <>
          <p>
            From a session click <strong>Report</strong>. WelfareTrace generates a
            Markdown / HTML report covering:
          </p>
          <ul className="ml-5 list-disc text-ink-dim">
            <li>Project, session, observer, ethogram, and app/schema versions.</li>
            <li>Total time and bouts per behavior label, per animal.</li>
            <li>All import warnings (low-confidence spans, coordinate gaps, missing data).</li>
            <li>An <strong>ethical lint</strong> pass that flags forbidden clinical /
              diagnostic / treatment language and requires uncertainty caveats.</li>
          </ul>
          <p>
            You can export the report as Markdown, HTML, or a full project bundle
            (JSON) for re-import on another machine.
          </p>
          <div className="mt-4 rounded-md border border-accent/30 bg-accent/5 p-3 text-xs text-ink-dim">
            <strong className="text-ink">Boundary.</strong> WelfareTrace is descriptive,
            not diagnostic. Reports require interpretation by a qualified human
            (veterinary behaviorist, ethologist, certified applied animal behavior
            specialist).
          </div>
        </>
      ),
    },
  ];

  const current = steps[step];
  const isLast = step === steps.length - 1;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center justify-between">
        <div className="text-xs uppercase tracking-wider text-ink-muted">
          Walkthrough · step {step + 1} of {steps.length}
        </div>
        <div className="text-xs text-ink-muted">v{APP_VERSION}</div>
      </div>

      <div className="mb-3 h-1 w-full overflow-hidden rounded-full bg-bg-soft">
        <div
          className="h-full bg-accent transition-all"
          style={{ width: `${((step + 1) / steps.length) * 100}%` }}
        />
      </div>

      <div className="panel-pad space-y-3">
        <h1 className="text-xl font-semibold text-ink">{current.title}</h1>
        <div className="space-y-3 text-sm text-ink-dim">{current.body}</div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <button
          className="btn-ghost"
          onClick={() => setStep((s) => Math.max(0, s - 1))}
          disabled={step === 0}
        >
          ← Back
        </button>
        <label className="flex items-center gap-2 text-xs text-ink-muted">
          <input
            type="checkbox"
            checked={dontShow}
            onChange={(e) => setDontShow(e.target.checked)}
          />
          Don't show this walkthrough automatically next time
        </label>
        {isLast ? (
          <button
            className="btn-primary"
            onClick={() => {
              if (dontShow) markFirstRunSeen();
              navigate('/');
            }}
          >
            Done — go to Projects
          </button>
        ) : (
          <button
            className="btn-primary"
            onClick={() => setStep((s) => Math.min(steps.length - 1, s + 1))}
          >
            Next →
          </button>
        )}
      </div>
    </div>
  );
}

function DemoCard({
  label,
  subtitle,
  detail,
  onClick,
  disabled,
  busy,
  recommended,
}: {
  label: string;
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
        <div className="text-sm font-semibold text-ink">{label}</div>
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

function Kbd({ combo, children }: { combo: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2 rounded-md border border-white/5 bg-bg-soft px-2 py-1.5 text-xs">
      <span className="rounded bg-bg px-1.5 py-0.5 font-mono text-[11px] text-ink">
        {combo}
      </span>
      <span className="text-ink-dim">{children}</span>
    </div>
  );
}
