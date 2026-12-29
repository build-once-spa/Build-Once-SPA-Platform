import fs from 'node:fs';
import path from 'node:path';
import type { AiContextSettings } from './types.ts';

/** One scaffold action taken (or planned with `--dry-run`) by `context init`. */
export interface ContextInitAction {
  readonly path: string;
  readonly status: 'created' | 'overwritten' | 'skipped-exists' | 'gitignore-updated' | 'gitignore-ok';
}

const CORE_TEMPLATE = `# Project context (always loaded)

Keep this file under the always-loaded budget. State only rules every task needs.

## Non-negotiables

- Never claim a build, test, or check is green without running it after the final edit.
- Never commit secrets or absolute local paths.
- New tasks end at plan/ticket creation: assign/claim the ticket, share a short plan, and wait for fresh explicit user approval before editing files, creating branches, or opening PRs (RFC-004 Section 3.3).

## Where detail lives

- Put long procedures in \`.ai/modules/*.md\` (one-line \`description\` front matter); they are indexed below on sync.
`;

const ENVIRONMENT_TEMPLATE = `---
description: Verified environment facts for this machine and repo (re-verify when older than 30 days)
---
# Environment facts

- Replace this line with a fact you verified, e.g. which tools are missing (verifiedAt: 1970-01-01)
`;

const writeScaffold = (file: string, content: string, force: boolean, dryRun: boolean): ContextInitAction['status'] => {
  const exists = fs.existsSync(file);
  if (exists && !force) return 'skipped-exists';
  if (!dryRun) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  }

  return exists ? 'overwritten' : 'created';
};

const ensureGitignore = (rootDir: string, entry: string, dryRun: boolean): ContextInitAction['status'] => {
  const file = path.join(rootDir, '.gitignore');
  const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (current.split('\n').some((line) => line.trim() === entry)) return 'gitignore-ok';
  if (!dryRun) fs.writeFileSync(file, `${current}${current === '' || current.endsWith('\n') ? '' : '\n'}${entry}\n`);

  return 'gitignore-updated';
};

/** Scaffolds `.ai/core.md` + environment module and gitignores the handoff ledger; idempotent unless `force`. */
export const initContext = (input: {
  readonly rootDir: string;
  readonly settings: AiContextSettings;
  readonly force: boolean;
  readonly dryRun: boolean;
}): ContextInitAction[] => {
  const { rootDir, settings, force, dryRun } = input;
  const sourceDir = path.resolve(rootDir, settings.sourceDir);
  const corePath = path.join(sourceDir, settings.coreFile);
  const envPath = path.join(sourceDir, settings.environmentFile);

  return [
    { path: path.join(settings.sourceDir, settings.coreFile), status: writeScaffold(corePath, CORE_TEMPLATE, force, dryRun) },
    { path: path.join(settings.sourceDir, settings.environmentFile), status: writeScaffold(envPath, ENVIRONMENT_TEMPLATE, force, dryRun) },
    { path: '.gitignore', status: ensureGitignore(rootDir, settings.handoff.path, dryRun) },
  ];
};
