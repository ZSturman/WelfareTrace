import { describe, it, expect } from 'vitest';
import { welfareTraceCsvImporter } from '@/importers/welfaretrace-csv';
import { deeplabcutCsvImporter } from '@/importers/deeplabcut-csv';
import { sleapCsvImporter } from '@/importers/sleap-csv';
import { simbaCsvImporter } from '@/importers/simba-csv';
import { chooseImporter } from '@/importers';
import type { ImporterContext } from '@/importers/base';

const CTX: ImporterContext = {
  session_id: 'sess_test',
  lowConfidenceThreshold: 0.6,
  coordinateGapFrames: 30,
};

const file = (name: string, content: string) =>
  new File([content], name, { type: 'text/csv' });

const WT_CSV = `session_id,frame,timestamp_seconds,animal_id,bodypart,x,y,confidence
sess_test,0,0.000,animal_a,nose,10.0,20.0,0.95
sess_test,0,0.000,animal_a,tail,12.0,22.0,0.90
sess_test,1,0.033,animal_a,nose,11.0,21.0,0.92
sess_test,1,0.033,animal_a,tail,12.5,22.5,0.88
sess_test,2,0.066,animal_a,nose,11.5,21.5,0.20
sess_test,2,0.066,animal_a,tail,13.0,23.0,0.18
sess_test,3,0.100,animal_a,nose,12.0,22.0,0.15
sess_test,3,0.100,animal_a,tail,13.5,23.5,0.10
sess_test,4,0.133,animal_a,nose,12.5,22.5,0.12
sess_test,4,0.133,animal_a,tail,14.0,24.0,0.11
sess_test,5,0.166,animal_a,nose,13.0,23.0,0.93
sess_test,5,0.166,animal_a,tail,14.5,24.5,0.91
`;

describe('welfareTraceCsv importer', () => {
  it('parses canonical WelfareTrace CSV', async () => {
    const r = await welfareTraceCsvImporter.parse(file('demo.csv', WT_CSV), CTX);
    expect(r.rows.length).toBe(12);
    expect(r.bodyparts.sort()).toEqual(['nose', 'tail']);
    expect(r.animals).toEqual(['animal_a']);
    expect(r.fps).not.toBeNull();
  });

  it('emits a low-confidence span warning when a run drops below threshold', async () => {
    const r = await welfareTraceCsvImporter.parse(file('demo.csv', WT_CSV), CTX);
    expect(r.warnings.some((w) => w.code === 'low_confidence_span')).toBe(true);
  });

  it('emits missing_required_column on malformed header', async () => {
    const bad = `session_id,frame,animal_id,bodypart,x,y
sess,0,a,nose,1,2`;
    const r = await welfareTraceCsvImporter.parse(file('bad.csv', bad), CTX);
    const missing = r.warnings.filter((w) => w.code === 'missing_required_column');
    expect(missing.length).toBeGreaterThan(0);
    expect(missing.some((w) => w.severity === 'error')).toBe(true);
  });

  it('emits empty_file on empty content', async () => {
    const r = await welfareTraceCsvImporter.parse(file('empty.csv', ''), CTX);
    expect(r.rows.length).toBe(0);
    expect(r.warnings.some((w) => w.code === 'empty_file')).toBe(true);
  });

  it('sniffs the canonical header strongly', () => {
    const score = welfareTraceCsvImporter.sniff(file('x.csv', WT_CSV), WT_CSV.slice(0, 200));
    expect(score).toBeGreaterThan(0.5);
  });
});

const DLC_CSV = `scorer,scorer1,scorer1,scorer1,scorer1,scorer1,scorer1
bodyparts,nose,nose,nose,tail,tail,tail
coords,x,y,likelihood,x,y,likelihood
0,10.0,20.0,0.95,12.0,22.0,0.90
1,11.0,21.0,0.92,12.5,22.5,0.88
2,11.5,21.5,0.30,13.0,23.0,0.25
`;

describe('deeplabcutCsv importer', () => {
  it('reshapes 3-row-header wide CSV into long PoseRows', async () => {
    const r = await deeplabcutCsvImporter.parse(file('dlc.csv', DLC_CSV), CTX);
    expect(r.rows.length).toBe(6);
    expect(r.bodyparts.sort()).toEqual(['nose', 'tail']);
    // Single-animal fallback.
    expect(r.animals.length).toBe(1);
  });

  it('sniffs DLC headers', () => {
    const score = deeplabcutCsvImporter.sniff(file('dlc.csv', DLC_CSV), DLC_CSV.slice(0, 400));
    expect(score).toBeGreaterThan(0.25);
  });
});

const SLEAP_CSV = `frame_idx,track,node,x,y,score
0,track_1,nose,10,20,0.9
1,track_1,nose,11,21,0.8
2,track_1,nose,12,22,0.85
`;

describe('sleapCsv importer', () => {
  it('best-effort parses SLEAP CSV', async () => {
    const r = await sleapCsvImporter.parse(file('sleap.csv', SLEAP_CSV), CTX);
    expect(r.rows.length).toBe(3);
    expect(r.warnings.some((w) => w.code === 'parser_best_effort')).toBe(true);
  });
});

const SIMBA_CSV = `Animal_1_nose_x,Animal_1_nose_y,Animal_1_nose_p,Animal_1_tail_x,Animal_1_tail_y,Animal_1_tail_p
10,20,0.9,12,22,0.8
11,21,0.85,12.5,22.5,0.82
`;

describe('simbaCsv importer', () => {
  it('parses SimBA flat header with Animal_N prefix', async () => {
    const r = await simbaCsvImporter.parse(file('simba.csv', SIMBA_CSV), CTX);
    expect(r.rows.length).toBeGreaterThan(0);
    expect(r.bodyparts.sort()).toEqual(['nose', 'tail']);
  });
});

describe('chooseImporter', () => {
  it('picks WelfareTrace for canonical CSV', async () => {
    const { importer } = await chooseImporter(file('demo.csv', WT_CSV));
    expect(importer?.key).toBe('welfaretrace-csv');
  });

  it('picks DLC for DLC CSV', async () => {
    const { importer } = await chooseImporter(file('dlc.csv', DLC_CSV));
    expect(importer?.key).toBe('deeplabcut-csv');
  });
});

/**
 * Round-trip the bundled real-dataset demo CSVs through the canonical
 * importer. Skipped automatically when the files have not been generated
 * yet (run `npm run fetch-demo-data` to produce them).
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const DEMO_DIR = resolve(__dirname, '..', 'examples', 'demo');

describe.runIf(existsSync(resolve(DEMO_DIR, 'dlc_openfield_pose.csv')))(
  'bundled DLC openfield demo CSV',
  () => {
    it('parses cleanly through the WelfareTrace importer', async () => {
      const text = readFileSync(resolve(DEMO_DIR, 'dlc_openfield_pose.csv'), 'utf-8');
      const r = await welfareTraceCsvImporter.parse(
        file('dlc_openfield_pose.csv', text),
        { ...CTX, session_id: 'dlc_openfield_m4s1' },
      );
      expect(r.rows.length).toBeGreaterThan(100);
      expect(r.animals).toEqual(['mouse_m4s1']);
      expect(r.warnings.filter((w) => w.severity === 'error')).toHaveLength(0);
    });
  },
);

describe.runIf(existsSync(resolve(DEMO_DIR, 'calms21_pose.csv')))(
  'bundled CalMS21 demo CSV',
  () => {
    it('parses cleanly and contains both mice', async () => {
      const text = readFileSync(resolve(DEMO_DIR, 'calms21_pose.csv'), 'utf-8');
      const r = await welfareTraceCsvImporter.parse(
        file('calms21_pose.csv', text),
        { ...CTX, session_id: 'calms21_mouse071_first30s' },
      );
      expect(r.rows.length).toBeGreaterThan(10_000);
      expect(r.animals.sort()).toEqual(['intruder', 'resident']);
      expect(r.bodyparts).toContain('nose');
      expect(r.warnings.filter((w) => w.severity === 'error')).toHaveLength(0);
    });
  },
);
