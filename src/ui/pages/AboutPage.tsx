import { PageHeader } from '../util';
import { APP_NAME, APP_VERSION, SCHEMA_VERSION } from '@/core/version';

export default function AboutPage() {
  return (
    <>
      <PageHeader
        title={`About ${APP_NAME}`}
        subtitle={`v${APP_VERSION} · schema ${SCHEMA_VERSION} · local-first behavior review`}
      />

      <div className="panel-pad space-y-4 text-sm text-ink-dim">
        <section>
          <h2 className="mb-1 text-base font-semibold text-ink">What this is</h2>
          <p>
            WelfareTrace is a downstream review and reporting workbench for animal
            behavior data. It consumes pose / tracking outputs from tools like SLEAP,
            DeepLabCut, idtracker.ai, and SimBA, and helps a qualified human reviewer
            annotate behavior, summarise it with an ethogram, surface low-confidence
            tracking, and produce a structured, citable report.
          </p>
        </section>

        <section>
          <h2 className="mb-1 text-base font-semibold text-ink">What this is not</h2>
          <ul className="ml-5 list-disc">
            <li>It does <em>not</em> perform pose estimation. Use SLEAP / DeepLabCut for that.</li>
            <li>It does <em>not</em> diagnose pain, distress, disease, or recommend treatment.</li>
            <li>It does <em>not</em> make adoption, euthanasia, or other welfare decisions.</li>
            <li>It does <em>not</em> upload your data anywhere. Everything stays in your browser (IndexedDB).</li>
          </ul>
        </section>

        <section>
          <h2 className="mb-1 text-base font-semibold text-ink">Ethical boundary</h2>
          <p>
            This software is descriptive, not diagnostic. Outputs require interpretation
            by a qualified human (e.g., veterinary behaviorist, ethologist, certified
            applied animal behavior specialist). Pose tracking is imperfect; low-confidence
            spans are surfaced — not hidden — and should temper any downstream conclusion.
            Reports are linted for forbidden clinical/treatment language and required
            uncertainty language before they leave the app.
          </p>
        </section>

        <section>
          <h2 className="mb-1 text-base font-semibold text-ink">Privacy</h2>
          <p>
            No telemetry. No third-party requests at runtime. All files you import are
            read locally by your browser; pose rows, annotations, and reports are stored
            in IndexedDB on your machine. Closing the tab does not delete data; you can
            export project bundles from Settings.
          </p>
        </section>

        <section>
          <h2 className="mb-1 text-base font-semibold text-ink">References &amp; prior art</h2>
          <ul className="ml-5 list-disc">
            <li>
              Pereira et al. (2022).{' '}
              <em>SLEAP: A deep learning system for multi-animal pose tracking.</em>{' '}
              Nature Methods.
            </li>
            <li>
              Mathis et al. (2018).{' '}
              <em>DeepLabCut: markerless pose estimation of user-defined body parts with deep learning.</em>{' '}
              Nature Neuroscience. The bundled <strong>DLC openfield demo</strong>
              uses the openfield-Pranav example dataset distributed with the
              DeepLabCut repository (LGPL-3.0).
            </li>
            <li>
              Sun et al. (2021).{' '}
              <em>The Multi-Agent Behavior Dataset: Mouse Dyadic Social Interactions
              (CalMS21).</em>{' '}
              NeurIPS Datasets &amp; Benchmarks. The bundled <strong>CalMS21
              demo</strong> uses the first 30 s of
              <code>mouse071_task1_annotator1</code> from the public test split
              (CC-BY-4.0).
            </li>
            <li>
              Nilsson et al. (2020).{' '}
              <em>SimBA — Simple Behavioral Analysis.</em>
            </li>
            <li>
              Romero-Ferrero et al. (2019).{' '}
              <em>idtracker.ai: tracking all individuals in small or large collectives of unmarked animals.</em>{' '}
              Nature Methods.
            </li>
            <li>OpenBehavior community — curated tools for animal behavior research.</li>
            <li>
              Ng et al. (2022). <em>Animal Kingdom benchmark</em> for animal behavior
              understanding.
            </li>
            <li>
              Luxem et al. (2023). <em>Open-source tools for behavioral video analysis:
              setup, methods, and best practices.</em> eLife.
            </li>
            <li>FAIR data principles — Wilkinson et al. (2016).</li>
          </ul>
        </section>

        <section className="rounded-md border border-white/5 bg-bg-soft p-3 text-xs">
          <strong className="text-ink">Citing WelfareTrace.</strong> See{' '}
          <code>CITATION.cff</code> in the repository. If WelfareTrace contributed to a
          publication, please also cite the upstream pose-estimation tool you used.
        </section>
      </div>
    </>
  );
}
