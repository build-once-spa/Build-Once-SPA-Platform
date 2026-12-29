#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

interface ReportLike {
  readonly ok: boolean;
}

const isRecord = (val: unknown): val is Record<string, unknown> =>
  typeof val === 'object' && val !== null && !Array.isArray(val);

const isReportLike = (val: unknown): val is ReportLike =>
  isRecord(val) && typeof val['ok'] === 'boolean';

const loadDetectFn = async (): Promise<(items: readonly unknown[], opts?: Record<string, unknown>) => unknown> => {
  const pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
  const distPath = path.join(pkgRoot, 'dist', 'backlog', 'index.js');
  const srcPath = path.join(pkgRoot, 'src', 'backlog', 'index.ts');
  const mod: unknown = await import(pathToFileURL(existsSync(distPath) ? distPath : srcPath).href);
  if (!isRecord(mod) || typeof mod['detectBacklogDrift'] !== 'function') {
    throw new Error('Unable to load detectBacklogDrift from backlog module.');
  }
  return mod['detectBacklogDrift'];
};

const main = async (): Promise<void> => {
  const { values } = parseArgs({
    options: {
      input: { type: 'string', short: 'i' },
      'min-overlap': { type: 'string' },
      'duplicate-threshold': { type: 'string' },
    },
    strict: true,
  });

  const payload: unknown = JSON.parse(values.input ? readFileSync(values.input, 'utf8') : readFileSync(0, 'utf8'));
  if (!Array.isArray(payload)) {
    process.stderr.write('Expected a JSON array of backlog issue records.\n');
    process.exitCode = 2;
    return;
  }

  const minOverlap = values['min-overlap'] !== undefined ? Number.parseFloat(values['min-overlap']) : undefined;
  const dupThreshold =
    values['duplicate-threshold'] !== undefined ? Number.parseFloat(values['duplicate-threshold']) : undefined;
  const detectDrift = await loadDetectFn();
  const report = detectDrift(payload, {
    ...(minOverlap !== undefined && Number.isFinite(minOverlap) ? { minTitleBodyOverlap: minOverlap } : {}),
    ...(dupThreshold !== undefined && Number.isFinite(dupThreshold)
      ? { duplicateSimilarityThreshold: dupThreshold }
      : {}),
  });

  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  process.exitCode = isReportLike(report) && report.ok ? 0 : 1;
};

await main();
