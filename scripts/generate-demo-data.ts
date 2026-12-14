#!/usr/bin/env tsx
/**
 * Generates the demo CSV bundled with the repository under
 *   examples/demo/welfaretrace_demo.csv
 * and example annotations CSV under
 *   examples/demo/welfaretrace_demo_annotations.csv
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { bundleToCsv, generateDemoBundle } from '../src/demo/generate';

const out = resolve('examples/demo/welfaretrace_demo.csv');
mkdirSync(dirname(out), { recursive: true });
const b = generateDemoBundle();
writeFileSync(out, bundleToCsv(b));

const annOut = resolve('examples/demo/welfaretrace_demo_annotations.csv');
const annHeader =
  'annotation_id,session_id,animal_id,behavior_label,start_frame,end_frame,start_time_seconds,end_time_seconds,observer,observer_confidence,notes,created_at,updated_at,source\n';
const annLines = b.annotations.map((a) =>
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
writeFileSync(annOut, annHeader + annLines.join('\n') + '\n');

// eslint-disable-next-line no-console
console.log(`Wrote ${out} (${b.poseRows.length} rows) and ${annOut} (${b.annotations.length} annotations).`);
