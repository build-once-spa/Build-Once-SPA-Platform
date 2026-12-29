import fs from 'node:fs';
import path from 'node:path';
import type { AiContextSettings, ContextSources } from './types.ts';

/** One row of the per-layer size report. */
export interface ContextLayerRow {
  readonly layer: string;
  readonly bytes: number;
  readonly estTokens: number;
  readonly loaded: 'always' | 'on-demand' | 'never-in-L0';
}

/** Per-layer byte and estimated-token report (tokens = bytes / 4, an estimate). */
export interface ContextReport {
  readonly rows: readonly ContextLayerRow[];
  readonly l0Bytes: number;
  readonly budgetBytes: number;
  readonly tokenNote: 'estimate: bytes/4';
}

const bytesOf = (text: string): number => Buffer.byteLength(text, 'utf8');
const row = (layer: string, bytes: number, loaded: ContextLayerRow['loaded']): ContextLayerRow => ({
  layer,
  bytes,
  estTokens: Math.ceil(bytes / 4),
  loaded,
});

/** Builds the per-layer report from sources and the rendered L0 body size. */
export const buildContextReport = (
  rootDir: string,
  settings: AiContextSettings,
  sources: ContextSources,
  l0Bytes: number,
): ContextReport => {
  const coreBytes = bytesOf(sources.core);
  const moduleBytes = sources.modules.reduce((sum, m) => sum + bytesOf(m.body), 0);
  const envBytes = sources.environment.reduce((sum, f) => sum + bytesOf(f.text), 0);
  const handoffPath = path.resolve(rootDir, settings.handoff.path);
  const handoffBytes = fs.existsSync(handoffPath) ? fs.statSync(handoffPath).size : 0;

  return {
    l0Bytes,
    budgetBytes: settings.budgets.alwaysLoadedBytes,
    tokenNote: 'estimate: bytes/4',
    rows: [
      row('L0 core (.ai/core.md)', coreBytes, 'always'),
      row('L0 header + module index + RFC pins', Math.max(0, l0Bytes - coreBytes), 'always'),
      row('On-demand modules', moduleBytes, 'on-demand'),
      row('L3 environment facts', envBytes, 'on-demand'),
      row('L4 handoff ledger', handoffBytes, 'never-in-L0'),
    ],
  };
};

/** Renders the report as aligned plain text. */
export const formatContextReport = (report: ContextReport): string => {
  const lines = report.rows.map(
    (r) => `  ${r.layer.padEnd(40)} ${String(r.bytes).padStart(7)} B  ~${String(r.estTokens).padStart(5)} tok (estimate)  [${r.loaded}]`,
  );
  const pct = report.budgetBytes > 0 ? Math.round((report.l0Bytes / report.budgetBytes) * 100) : 0;

  return [
    'Context size report (tokens are an estimate: bytes/4)',
    ...lines,
    `  Always-loaded L0 total: ${report.l0Bytes} B of ${report.budgetBytes} B budget (${pct}%)`,
  ].join('\n');
};
