import fs from 'node:fs';
import path from 'node:path';
import type { RfcRuleReferenceAudit, RfcRuleReferenceFinding } from './types/lifecycle.ts';
import type { RfcManifest } from './types/score.ts';

const SKIP_DIRS = new Set([
  '.git', 'node_modules', 'dist', 'dist-docs', 'dist-lib', 'dist-packages',
  'coverage', 'archive', 'post-mortems', '__snapshots__',
]);
const SCAN_EXTENSIONS = new Set([
  '.md',
  '.json',
  '.yml',
  '.yaml',
  '.ts',
  '.tsx',
  '.js',
  '.mjs',
  '.cjs',
]);
const SKIP_FILES = new Set([
  'package-lock.json',
  'pnpm-lock.yaml',
  'yarn.lock',
  'CHANGELOG.md',
  'HISTORY.md',
]);

const escapeRegExp = (value: string): string => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

const normalizeRel = (rootDir: string, fullPath: string): string => {
  return path.relative(rootDir, fullPath).split(path.sep).join('/');
};

const shouldSkipDir = (name: string): boolean => {
  return SKIP_DIRS.has(name);
};

const shouldScanFile = (name: string): boolean => {
  return !SKIP_FILES.has(name) && SCAN_EXTENSIONS.has(path.extname(name).toLowerCase());
};

const isManifestDefinition = (content: string): boolean => {
  try {
    const parsed: unknown = JSON.parse(content);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return false;
    const rules = Reflect.get(parsed, 'rules');
    const thresholds = Reflect.get(parsed, 'defaultThresholds');
    return Array.isArray(rules) && typeof thresholds === 'object' && thresholds !== null;
  } catch {
    return false;
  }
};

const collectFiles = (rootDir: string, dir = rootDir): readonly string[] => {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!shouldSkipDir(entry.name)) out.push(...collectFiles(rootDir, full));
    } else if (entry.isFile() && shouldScanFile(entry.name)) {
      out.push(full);
    }
  }
  return out;
};

/** Scans active repository files for retired rule IDs while skipping history and generated paths. */
export const auditRfcRuleReferences = (
  rootDir: string,
  manifest: RfcManifest,
  options: { readonly maxFindings?: number } = {},
): RfcRuleReferenceAudit => {
  const aliases = [...(manifest.ruleAliases ?? [])].sort((a, b) => a.id.localeCompare(b.id));
  const retiredRuleIds = aliases.map((alias) => alias.id);
  if (aliases.length === 0) {
    return {
      ok: true,
      scannedFiles: 0,
      retiredRuleIds,
      findings: [],
    };
  }

  const patterns = aliases.map((alias) => ({
    alias,
    regex: new RegExp(`\\b${escapeRegExp(alias.id)}\\b`),
  }));
  const maxFindings = options.maxFindings ?? 200;
  const files = [...collectFiles(rootDir)].sort((a, b) => normalizeRel(rootDir, a).localeCompare(normalizeRel(rootDir, b)));
  const findings: RfcRuleReferenceFinding[] = [];

  for (const full of files) {
    if (findings.length >= maxFindings) break;

    const rel = normalizeRel(rootDir, full);
    const content = fs.readFileSync(full, 'utf8');
    if (path.extname(full).toLowerCase() === '.json' && isManifestDefinition(content)) continue;

    const lines = content.split(/\r?\n/);
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index] ?? '';

      for (const { alias, regex } of patterns) {
        if (!regex.test(line)) continue;

        findings.push({
          file: rel,
          line: index + 1,
          retiredId: alias.id,
          canonicalId: alias.canonicalId,
          snippet: line.trim().slice(0, 180),
        });

        if (findings.length >= maxFindings) break;
      }

      if (findings.length >= maxFindings) break;
    }
  }

  return {
    ok: findings.length === 0,
    scannedFiles: files.length,
    retiredRuleIds,
    findings,
  };
};

/** Formats a deterministic Markdown compatibility table for retired rule aliases. */
export const formatRfcRuleMigrationMarkdown = (
  manifestVersion: string,
  entries: readonly { readonly id: string; readonly canonicalId: string; readonly retiredIn: string; readonly reason: string; readonly owner: string; readonly expiresAt?: string }[],
): string => {
  const lines = [
    `# RFC Rule Migration Map (${manifestVersion})`,
    '',
    '| Retired ID | Canonical ID | Retired In | Owner | Expires | Reason |',
    '| :--- | :--- | :--- | :--- | :--- | :--- |',
  ];
  for (const entry of entries) {
    lines.push(`| \`${entry.id}\` | \`${entry.canonicalId}\` | \`${entry.retiredIn}\` | ${entry.owner} | ${entry.expiresAt ?? '—'} | ${entry.reason.replace(/\|/g, '\\|')} |`);
  }
  if (entries.length === 0) lines.push('', '_No retired rule IDs are declared._');
  return lines.join('\n');
};
