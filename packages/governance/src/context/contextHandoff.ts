import fs from 'node:fs';
import path from 'node:path';
import type { HandoffProbe } from './contextHandoffProbe.ts';
import { defaultHandoffProbe } from './contextHandoffProbe.ts';
import type { AiContextSettings, ContextSources } from './types.ts';
import { scanStaleEnvFacts } from './contextFindings.ts';

/** The seven required ledger sections, in order (RFC-006 handoff ledger). */
export const HANDOFF_SECTIONS: readonly string[] = [
  'In-flight work',
  'Pending decisions + owner',
  'Decisions made',
  'Known failures + workarounds',
  'Verified env facts delta',
  'Next steps',
  'Never-do constraints',
];

const key = (title: string): string => title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Splits a notes file into `## Section` bodies keyed by the closest required section. */
export const parseHandoffNotes = (notes: string): Map<string, string> => {
  const result = new Map<string, string>();
  let current: string | null = null;

  for (const line of notes.split('\n')) {
    const heading = /^##\s+(.+?)\s*$/.exec(line);
    if (heading) {
      const wanted = key(heading[1] ?? '');
      current = HANDOFF_SECTIONS.find((s) => key(s).startsWith(wanted) || wanted.startsWith(key(s))) ?? null;
      continue;
    }
    if (current) result.set(current, `${result.get(current) ?? ''}${line}\n`);
  }

  return result;
};

const inFlight = async (rootDir: string, settings: AiContextSettings, probe: HandoffProbe): Promise<string> => {
  const branch = probe.currentBranch(rootDir) ?? 'unknown';
  const lines = [`- Working tree: branch \`${branch}\` at \`${probe.headSha(rootDir) ?? 'unknown'}\`, ${probe.isDirty(rootDir) ? 'uncommitted changes present' : 'clean'}.`];

  for (const repo of settings.handoff.repos) {
    const prs = probe.listOpenPrs(repo);
    if (prs === undefined) {
      lines.push(`- ${repo}: gh unavailable, PR list not captured.`);
      continue;
    }
    lines.push(...prs.map((p) => `- ${p.repo}#${p.number} \`${p.branch}\` — ${p.title} (delivery: ${p.deliveryState})`));
    if (prs.length === 0) lines.push(`- ${repo}: no open PRs.`);
  }

  return lines.join('\n');
};

const envDelta = (settings: AiContextSettings, sources: ContextSources | null, now: Date): string => {
  if (!sources) return '- No `.ai/` sources found.';
  const stale = scanStaleEnvFacts('env', sources, settings.handoff.staleEnvDays, now);

  return stale.length === 0 ? '- All environment facts are within the freshness window.' : stale.map((f) => `- ${f.message}`).join('\n');
};

/** Builds the 7-section handoff ledger markdown; notes sections are appended beneath generated content. */
export const buildHandoff = async (input: {
  readonly rootDir: string;
  readonly settings: AiContextSettings;
  readonly sources: ContextSources | null;
  readonly notes?: string;
  readonly now?: Date;
  readonly probe?: HandoffProbe;
}): Promise<string> => {
  const { rootDir, settings } = input;
  const now = input.now ?? new Date();
  const notes = parseHandoffNotes(input.notes ?? '');
  const generated = new Map<string, string>([
    ['In-flight work', await inFlight(rootDir, settings, input.probe ?? defaultHandoffProbe)],
    ['Verified env facts delta', envDelta(settings, input.sources, now)],
  ]);

  const body = HANDOFF_SECTIONS.map((title) => {
    const parts = [generated.get(title), notes.get(title)?.trim()].filter((p): p is string => Boolean(p));

    return `## ${title}\n\n${parts.length > 0 ? parts.join('\n\n') : '_None recorded._'}\n`;
  });

  return `# Handoff ledger\n\nGenerated ${now.toISOString()}. Volatile: gitignored, never part of the always-loaded context.\n\n${body.join('\n')}`;
};

/** Writes the ledger to the configured path (creating parents) and returns its absolute path. */
export const writeHandoff = (rootDir: string, settings: AiContextSettings, markdown: string): string => {
  const target = path.resolve(rootDir, settings.handoff.path);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, markdown);

  return target;
};
