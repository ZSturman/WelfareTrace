import type { Importer } from './base';
import { welfareTraceCsvImporter } from './welfaretrace-csv';
import { deeplabcutCsvImporter } from './deeplabcut-csv';
import { sleapCsvImporter } from './sleap-csv';
import { simbaCsvImporter } from './simba-csv';
import { readHeaderSample } from './base';

export const ALL_IMPORTERS: Importer[] = [
  welfareTraceCsvImporter,
  deeplabcutCsvImporter,
  sleapCsvImporter,
  simbaCsvImporter,
];

export { welfareTraceCsvImporter, deeplabcutCsvImporter, sleapCsvImporter, simbaCsvImporter };
export type { Importer, ImporterContext, ImportResult } from './base';
export { makeWarning, readHeaderSample } from './base';

/**
 * Pick the importer most likely to handle `file`. Returns null if no
 * importer scored above 0.25.
 */
export async function chooseImporter(file: File): Promise<{
  importer: Importer | null;
  scores: { key: string; score: number }[];
}> {
  const sample = await readHeaderSample(file);
  const scores = ALL_IMPORTERS.map((i) => ({ key: i.key, score: i.sniff(file, sample) }));
  scores.sort((a, b) => b.score - a.score);
  const top = scores[0];
  if (!top || top.score < 0.25) return { importer: null, scores };
  return { importer: ALL_IMPORTERS.find((i) => i.key === top.key) ?? null, scores };
}
