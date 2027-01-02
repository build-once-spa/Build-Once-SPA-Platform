import fs from 'node:fs';
import path from 'node:path';
import type { AiContextSettings } from './types.ts';

const DEFAULT_MAX_HANDOFF_BYTES = 8192;

/** Result of compacting an active `HANDOFF.md` ledger into `HANDOFF.archive.md`. */
export interface CompactHandoffResult {
  readonly compacted: boolean;
  readonly activePath: string;
  readonly archivePath: string;
  readonly activeBytes: number;
  readonly archivedCount: number;
  readonly dryRun: boolean;
}

const splitSections = (raw: string): { readonly header: string; readonly sections: readonly { title: string; body: string }[] } => {
  const parts = raw.split(/\n(?=##\s+)/);
  const header = parts[0] ?? '# Handoff ledger\n';
  const sections = parts.slice(1).map((part) => {
    const newline = part.indexOf('\n');
    const title = newline === -1 ? part.replace(/^##\s+/, '').trim() : part.slice(3, newline).trim();
    const body = newline === -1 ? '' : part.slice(newline + 1).trim();
    return { title, body };
  });
  return { header: header.trimEnd(), sections };
};

/** Keeps active `HANDOFF.md` <= `maxBytes` (default 8 KB) and archives older entries to `HANDOFF.archive.md`. */
export const compactHandoffLedger = (options: {
  readonly rootDir: string;
  readonly settings: AiContextSettings;
  readonly maxBytes?: number;
  readonly dryRun?: boolean;
  readonly now?: Date;
}): CompactHandoffResult => {
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_HANDOFF_BYTES;
  const dryRun = Boolean(options.dryRun);
  const activePath = path.resolve(options.rootDir, options.settings.handoff.path);
  const archivePath = path.join(path.dirname(activePath), 'HANDOFF.archive.md');

  if (!fs.existsSync(activePath)) {
    return {
      compacted: false,
      activePath,
      archivePath,
      activeBytes: 0,
      archivedCount: 0,
      dryRun,
    };
  }

  const raw = fs.readFileSync(activePath, 'utf8');
  const currentBytes = Buffer.byteLength(raw, 'utf8');
  if (currentBytes <= maxBytes) {
    return {
      compacted: false,
      activePath,
      archivePath,
      activeBytes: currentBytes,
      archivedCount: 0,
      dryRun,
    };
  }

  const { header, sections } = splitSections(raw);
  const archivedLines: string[] = [];
  let archivedCount = 0;

  const trimmedSections = sections.map((sec) => {
    const lines = sec.body.split('\n').filter((l) => l.trim().length > 0);
    if (lines.length <= 3) return sec;
    const keepCount = Math.min(3, lines.length);
    const archived = lines.slice(0, lines.length - keepCount);
    const kept = lines.slice(lines.length - keepCount);

    archivedLines.push(`### ${sec.title}`, ...archived, '');
    archivedCount += archived.length;
    return { title: sec.title, body: kept.join('\n') };
  });

  let nextActive = `${header}\n\n${trimmedSections.map((s) => `## ${s.title}\n\n${s.body}\n`).join('\n')}`;
  if (Buffer.byteLength(nextActive, 'utf8') > maxBytes) {
    const budgetForBody = Math.max(256, maxBytes - Buffer.byteLength(header, 'utf8') - 64);
    const bodyText = trimmedSections.map((s) => `## ${s.title}\n\n${s.body}\n`).join('\n').slice(-budgetForBody);
    nextActive = `${header}\n\n${bodyText}`;
  }

  if (!dryRun && archivedLines.length > 0) {
    const stamp = (options.now ?? new Date()).toISOString();
    const existingArchive = fs.existsSync(archivePath) ? fs.readFileSync(archivePath, 'utf8').trimEnd() : '# Handoff Archive';
    const nextArchive = `${existingArchive}\n\n## Archived ${stamp}\n\n${archivedLines.join('\n')}\n`;
    fs.mkdirSync(path.dirname(archivePath), { recursive: true });
    fs.writeFileSync(archivePath, nextArchive);
    fs.writeFileSync(activePath, nextActive);
  }

  return {
    compacted: true,
    activePath,
    archivePath,
    activeBytes: Buffer.byteLength(nextActive, 'utf8'),
    archivedCount,
    dryRun,
  };
};
