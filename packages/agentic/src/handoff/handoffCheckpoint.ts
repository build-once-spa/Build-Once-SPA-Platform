import fs from 'node:fs';
import path from 'node:path';
import { AGENTIC_DEFAULTS } from '../config/defaults.ts';
import { resolveSiblingPdfPath } from './handoffLedgerCheck.ts';
import { createDefaultHandoffLedgerProbe } from './handoffLedgerProbe.ts';
import { createDefaultHandoffPdfRenderer } from './handoffPdfRenderer.ts';
import type { HandoffCheckpointInput, HandoffCheckpointResult, WorktreeEntry } from './types/ledger.ts';

const CHECKPOINT_START = '<!-- handoff-checkpoint:start -->';
const CHECKPOINT_END = '<!-- handoff-checkpoint:end -->';

/** Renders the deterministic managed checkpoint metadata block for `HANDOFF.md`. */
export const renderCheckpointBlock = (
  worktrees: readonly WorktreeEntry[],
  prs: readonly string[],
  updatedAt: string,
): string => {
  const wtLines = worktrees.length === 0
    ? ['- _No active git worktrees detected._']
    : worktrees.map((wt) => {
      const role = wt.isMain ? 'main' : 'worktree';
      const sha = wt.headSha ? wt.headSha.slice(0, 7) : AGENTIC_DEFAULTS.unknownValue;
      const branch = wt.branch ?? 'detached';
      return `- \`${wt.repoName}\` (${role}): \`${wt.path}\` on \`${branch}\` (\`${sha}\`)`;
    });

  const prLine = prs.length > 0 ? prs.map((pr) => `\`${pr}\``).join(', ') : '_None specified_';
  return [
    CHECKPOINT_START,
    `### Checkpoint Snapshot (${updatedAt})`,
    '',
    `- **Open/Tracked PRs:** ${prLine}`,
    '- **Live Worktrees:**',
    ...wtLines,
    CHECKPOINT_END,
  ].join('\n');
};

const upsertCheckpointBlock = (markdown: string, block: string): string => {
  const startIdx = markdown.indexOf(CHECKPOINT_START);
  const endIdx = markdown.indexOf(CHECKPOINT_END);
  if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
    const before = markdown.slice(0, startIdx).trimEnd();
    const after = markdown.slice(endIdx + CHECKPOINT_END.length).trimStart();
    return after.length > 0 ? `${before}\n\n${block}\n\n${after}` : `${before}\n\n${block}\n`;
  }
  return `${markdown.trimEnd()}\n\n${block}\n`;
};

const updateHeaderLine = (markdown: string, updatedAt: string, summary?: string): string => {
  const lineRe = /^Updated:\s*[^\r\n]*$/im;
  const match = lineRe.exec(markdown);
  if (match) {
    const dashIdx = match[0].indexOf('—');
    const preserved = summary ?? (dashIdx !== -1 ? match[0].slice(dashIdx + 1).trim() : undefined);
    const replacement = preserved && preserved.length > 0 ? `Updated: ${updatedAt} — ${preserved}` : `Updated: ${updatedAt}`;
    return markdown.replace(lineRe, replacement);
  }

  const headerLine = summary ? `Updated: ${updatedAt} — ${summary}` : `Updated: ${updatedAt}`;
  const titleMatch = /^#\s+[^\r\n]+$/m.exec(markdown);
  if (titleMatch) {
    const idx = titleMatch.index + titleMatch[0].length;
    return `${markdown.slice(0, idx)}\n\n${headerLine}${markdown.slice(idx)}`;
  }
  return `${headerLine}\n\n${markdown}`;
};

/** Updates or scaffolds `HANDOFF.md` with fresh timestamp, worktrees, and PR metadata. */
export const updateHandoffMarkdown = (
  existingMarkdown: string | null,
  options: { readonly updatedAt: string; readonly worktrees: readonly WorktreeEntry[]; readonly prs: readonly string[]; readonly summary?: string },
): string => {
  const block = renderCheckpointBlock(options.worktrees, options.prs, options.updatedAt);
  if (existingMarkdown === null) {
    const headerLine = options.summary ? `Updated: ${options.updatedAt} — ${options.summary}` : `Updated: ${options.updatedAt} — Handoff checkpoint`;
    return [
      '# Handoff Ledger (`L4` — Volatile, Outside Git)',
      '',
      headerLine,
      '',
      '## Active Handoff',
      '',
      '### 1. In-flight work',
      '- See Checkpoint Snapshot below.',
      '',
      '### 2. Next steps',
      '- Review active worktrees and open PRs.',
      '',
      '### 3. Never-do constraints',
      '- Keep Zone 1 actions gated on explicit approval.',
      '',
      block,
      '',
    ].join('\n');
  }

  return upsertCheckpointBlock(updateHeaderLine(existingMarkdown, options.updatedAt, options.summary), block);
};

/** Deterministically updates `HANDOFF.md` metadata and regenerates `HANDOFF.pdf` without LLM calls. */
export const runHandoffCheckpoint = (input: HandoffCheckpointInput): HandoffCheckpointResult => {
  const probe = input.probe ?? createDefaultHandoffLedgerProbe();
  const handoffPath = path.resolve(input.rootDir, input.handoffPath ?? 'HANDOFF.md');
  const pdfPath = resolveSiblingPdfPath(handoffPath);
  const dryRun = Boolean(input.dryRun);
  const noPdf = Boolean(input.noPdf);
  const updatedAt = (input.now ?? new Date()).toISOString();

  const repos = probe.discoverRepos(input.rootDir, input.repos);
  const worktrees = repos.flatMap((repo) => probe.listWorktrees(repo));
  const prs = input.prs ?? [];
  const existing = fs.existsSync(handoffPath) ? fs.readFileSync(handoffPath, 'utf8') : null;
  const markdown = updateHandoffMarkdown(existing, {
    updatedAt,
    worktrees,
    prs,
    ...(input.summary === undefined ? {} : { summary: input.summary }),
  });

  const base = {
    schemaVersion: '1.0' as const,
    dryRun,
    handoffPath,
    pdfPath,
    updatedAt,
    worktreeCount: worktrees.length,
    prCount: prs.length,
    markdown,
  };
  if (dryRun) return { ...base, ok: true, pdfGenerated: false };

  fs.mkdirSync(path.dirname(handoffPath), { recursive: true });
  fs.writeFileSync(handoffPath, markdown, 'utf8');
  if (noPdf) return { ...base, ok: true, pdfGenerated: false };

  const renderer = input.pdfRenderer ?? createDefaultHandoffPdfRenderer(input.mdToPdfScript);
  const pdfOutcome = renderer(handoffPath, pdfPath);
  if (!pdfOutcome.ok) return {
    ...base,
    ok: false,
    pdfGenerated: false,
    error: pdfOutcome.error ?? 'PDF generation failed.',
  };

  return { ...base, ok: true, pdfGenerated: true };
};
