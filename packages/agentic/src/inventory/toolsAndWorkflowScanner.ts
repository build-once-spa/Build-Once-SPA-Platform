import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import { globToRegExp } from '@build-once-spa/contracts/regex';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join, relative, resolve } from 'node:path';
import { extractCliCommandsFromText, extractPathsFromText, extractPinsFromText } from './scanHelpers.ts';
import type { AgentToolingAuditConfig, AgentToolingRecord } from './types.ts';

const toRelPosix = (rootDir: string, absPath: string): string =>
  relative(rootDir, absPath).replace(/\\/g, '/');

const matchesWorkflowPattern = (relPosix: string, globs: readonly string[]): boolean => {
  if (globs.length === 0) return /^\.github\/workflows\/[^/]+\.(?:ya?ml)$/.test(relPosix);
  return globs.some((pat) =>
    globToRegExp(pat, {
      normalizeBackslashes: false,
      stripLeadingDotSlash: false,
      supportQuestionMark: false,
    }).test(relPosix),
  );
};

const collectWorkflowFiles = (rootDir: string, workflowGlobs: readonly string[]): string[] => {
  const wfDir = resolve(rootDir, '.github/workflows');
  if (!existsSync(wfDir) || !statSync(wfDir).isDirectory()) return [];
  return readdirSync(wfDir, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(wfDir, entry.name))
    .filter((abs) => matchesWorkflowPattern(toRelPosix(rootDir, abs), workflowGlobs))
    .sort();
};

const parseIndexIdsFromFile = (raw: string, rel: string, knownSkills: ReadonlySet<string>, out: Set<string>): void => {
  if (rel.endsWith('.json')) {
    const parsed: unknown = JSON.parse(raw);
    const list = typeof parsed === 'object' && parsed !== null ? Reflect.get(parsed, 'skills') : null;
    if (!Array.isArray(list)) return;
    for (const item of list) {
      const name = typeof item === 'object' && item !== null ? Reflect.get(item, 'name') : null;
      if (typeof name === 'string' && name.trim()) out.add(name.trim());
    }
    return;
  }

  for (const m of raw.matchAll(/(?:^|\s)[-*]\s+(?:\[|`|\*\*)([a-z0-9][a-z0-9-]{1,60})(?:\]|`|\*\*)/gm)) {
    if (m[1]) out.add(m[1]);
  }
  for (const skillId of knownSkills) if (raw.includes(skillId)) out.add(skillId);
};

/** Discovers indexed skill identifiers from configured skills index markdown/manifest files. */
export const scanSkillsIndex = (rootDir: string, config: AgentToolingAuditConfig, knownSkills: ReadonlySet<string>): string[] => {
  const indexIds = new Set<string>();
  for (const rel of config.skillsIndexPaths ?? ['.ai/modules/skills-index.md', 'skills/manifest.json']) {
    const abs = resolve(rootDir, rel);
    if (existsSync(abs) && statSync(abs).isFile()) {
      parseIndexIdsFromFile(readFileSync(abs, 'utf8'), rel, knownSkills, indexIds);
    }
  }
  return [...indexIds].sort();
};

/** Discovers `package.json` scripts, repo script directories, and workflow YAML files. */
export const scanToolsAndWorkflows = (
  rootDir: string,
  config: AgentToolingAuditConfig,
  skillIds: readonly string[],
  records: AgentToolingRecord[],
): void => {
  const pkgPath = resolve(rootDir, PACKAGE_MANIFEST_FILENAME);
  if (existsSync(pkgPath) && statSync(pkgPath).isFile()) {
    const parsed: unknown = JSON.parse(readFileSync(pkgPath, 'utf8'));
    const scripts = typeof parsed === 'object' && parsed !== null ? Reflect.get(parsed, 'scripts') : null;
    if (typeof scripts === 'object' && scripts !== null && !Array.isArray(scripts)) {
      for (const [name, cmd] of Object.entries(scripts)) {
        if (typeof cmd !== 'string') continue;
        records.push({
          id: `script:${name}`, kind: 'tool', sourcePath: PACKAGE_MANIFEST_FILENAME,
          entryPoints: [cmd], referencedPaths: extractPathsFromText(cmd),
          pins: extractPinsFromText(cmd), installTargets: [], mappedTasks: [], status: 'active', lastAudit: null,
        });
      }
    }
  }

  for (const relDir of config.scriptDirs ?? []) {
    const absDir = resolve(rootDir, relDir);
    if (!existsSync(absDir) || !statSync(absDir).isDirectory()) continue;
    for (const entry of readdirSync(absDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (!entry.isFile() || !/\.(?:ts|mts|js|mjs|sh|py)$/.test(entry.name)) continue;
      const abs = join(absDir, entry.name);
      const raw = readFileSync(abs, 'utf8');
      records.push({
        id: `tool:${toRelPosix(rootDir, abs)}`, kind: 'tool', sourcePath: toRelPosix(rootDir, abs),
        entryPoints: extractCliCommandsFromText(raw), referencedPaths: extractPathsFromText(raw),
        pins: extractPinsFromText(raw), installTargets: [], mappedTasks: [], status: 'active', lastAudit: null,
      });
    }
  }

  for (const abs of collectWorkflowFiles(rootDir, config.workflowGlobs ?? [])) {
    const raw = readFileSync(abs, 'utf8');
    const name = basename(abs);
    const mapped = skillIds.filter((s) => raw.includes(s));

    records.push({
      id: `workflow:${basename(name, name.endsWith('.yaml') ? '.yaml' : '.yml')}`,
      kind: 'workflow', sourcePath: toRelPosix(rootDir, abs),
      entryPoints: extractCliCommandsFromText(raw), referencedPaths: extractPathsFromText(raw),
      pins: extractPinsFromText(raw), installTargets: [], mappedTasks: mapped, status: 'active', lastAudit: null,
    });
  }
};
