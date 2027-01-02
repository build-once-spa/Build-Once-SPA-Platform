import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_SIBLING_PATHS_CONFIG } from '../config/defaults/lintDefaults.ts';
import type { LintSiblingPathsConfig, ResolvedLintSiblingPathsConfig } from '../config/types/lintPolicy.ts';
import { matchesGlobPatterns } from '../rfc/rfcRuleEvaluator.ts';

export { DEFAULT_SIBLING_PATHS_CONFIG };
export type { LintSiblingPathsConfig, ResolvedLintSiblingPathsConfig };

/** Single hardcoded sibling-repository path finding. */
export interface SiblingPathViolation {
  readonly file: string;
  readonly line: number;
  readonly snippet: string;
}

const SCANNED_EXTENSIONS = new Set([
  '.ts',
  '.mts',
  '.cts',
  '.js',
  '.mjs',
  '.cjs',
  '.py',
  '.sh',
  '.yml',
  '.yaml',
  '.json',
]);

const escapeRegex = (value: string): string => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

const collectCandidateFiles = (dir: string, skipDirs: ReadonlySet<string>, out: string[] = []): string[] => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skipDirs.has(entry.name)) continue;

    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectCandidateFiles(full, skipDirs, out);
    else if (SCANNED_EXTENSIONS.has(path.extname(entry.name))) out.push(full);
  }

  return out;
};

const isAllowedFile = (relPath: string, allowed: ReadonlySet<string>): boolean => {
  const norm = relPath.replace(/\\/g, '/');
  return allowed.has(norm) || allowed.has(path.basename(norm));
};

const scanFileLines = (
  rel: string,
  fullPath: string,
  relPattern: RegExp,
  absPattern: RegExp,
): SiblingPathViolation[] => {
  const findings: SiblingPathViolation[] = [];
  const lines = fs.readFileSync(fullPath, 'utf8').split('\n');

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? '';
    const hit = relPattern.exec(line) ?? absPattern.exec(line);
    if (hit) findings.push({ file: rel, line: i + 1, snippet: hit[0].trim() });
  }

  return findings;
};

/** Scans authored scripts, configs, workflows, and source for hardcoded sibling-repository paths. */
export const checkSiblingRepoPaths = (
  rootDir: string,
  config: ResolvedLintSiblingPathsConfig = DEFAULT_SIBLING_PATHS_CONFIG,
  skipDirs: ReadonlySet<string> = new Set(['node_modules', '.git', 'dist', 'coverage']),
): SiblingPathViolation[] => {
  if (!config.enabled || config.siblingRepos.length === 0) return [];

  const repoGroup = config.siblingRepos.map(escapeRegex).join('|');
  const relPattern = new RegExp(`(?:^|['"\`\\s(=:])(?:\\.\\.\\/)+(?:${repoGroup})(?:\\/|['"\`\\s),]|$)`);
  const absPattern = new RegExp(`(?:\\/Users\\/|\\/home\\/|[A-Za-z]:\\\\Users\\\\)[^\\s'"\`)]*(?:${repoGroup})`);
  const allowedSet = new Set(config.allowedFiles);
  const violations: SiblingPathViolation[] = [];

  for (const fullPath of collectCandidateFiles(rootDir, skipDirs)) {
    const rel = path.relative(rootDir, fullPath).replace(/\\/g, '/');
    if (isAllowedFile(rel, allowedSet)) continue;
    if (config.excludeGlobs.length > 0 && matchesGlobPatterns(rel, config.excludeGlobs)) continue;
    violations.push(...scanFileLines(rel, fullPath, relPattern, absPattern));
  }

  return violations;
};
