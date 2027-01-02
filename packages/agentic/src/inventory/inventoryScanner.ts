import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { AGENT_TOOLING_STATUS, isAgentToolingStatus } from './inventoryEnums.ts';
import {
  extractCliCommandsFromText,
  extractPathsFromText,
  extractPinsFromText,
  parseSkillFrontmatter,
} from './scanHelpers.ts';
import { scanSkillsIndex, scanToolsAndWorkflows } from './toolsAndWorkflowScanner.ts';
import type {
  AgentToolingAuditConfig,
  AgentToolingInventory,
  AgentToolingRecord,
  AgentToolingStatus,
} from './types.ts';

/** Canonical `build-once-agentic` top-level commands and subcommands. */
export const KNOWN_AGENTIC_CLI_COMMANDS: readonly string[] = [
  'audit-agent-tooling', 'budget', 'config', 'context', 'handoff', 'help', 'hooks',
  'observe', 'route', 'skills', 'tool-floor', 'version', 'watch-checks',
  'context init', 'context sync', 'context check', 'context install', 'context handoff',
  'context render-profile', 'context bundle', 'context check-duplicates',
  'context check-coverage', 'context check-hooks', 'context rule',
  'config adapters', 'config mine', 'config get', 'config set', 'config ensure-verbosity',
  'skills list', 'skills install', 'skills check',
  'observe record', 'observe summary', 'observe pr-summary',
  'budget status', 'budget check', 'budget raise', 'budget reset', 'budget hook',
  'hooks run', 'hooks check',
];

const toRelPosix = (rootDir: string, absPath: string): string => relative(rootDir, absPath).replace(/\\/g, '/');
const slugify = (text: string): string =>
  text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64) || 'item';
const parseStatus = (raw?: string): AgentToolingStatus =>
  isAgentToolingStatus(raw) ? raw : AGENT_TOOLING_STATUS.ACTIVE;

const scanSkillDirs = (rootDir: string, config: AgentToolingAuditConfig, records: AgentToolingRecord[]): void => {
  const dirs = config.skillsDirs ?? ['skills', '.ai/skills', 'packages/agentic/skills'];
  const targetsByDir = config.installTargets ?? [];

  for (const relDir of dirs) {
    const absDir = resolve(rootDir, relDir);
    if (!existsSync(absDir) || !statSync(absDir).isDirectory()) continue;

    for (const entry of readdirSync(absDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (!entry.isDirectory()) continue;
      const skillFile = join(absDir, entry.name, 'SKILL.md');
      const sourcePath = existsSync(skillFile) ? toRelPosix(rootDir, skillFile) : toRelPosix(rootDir, join(absDir, entry.name));

      if (!existsSync(skillFile)) {
        records.push({
          id: entry.name, kind: 'skill', sourcePath, entryPoints: [], referencedPaths: [],
          pins: [], installTargets: [], mappedTasks: [], status: 'active', lastAudit: null,
          frontmatterIssues: ['SKILL.md missing'],
        });
        continue;
      }

      const raw = readFileSync(skillFile, 'utf8');
      const fm = parseSkillFrontmatter(raw);
      const id = fm.fields['name'] ?? entry.name;

      const installTargets = targetsByDir
        .filter((t) => resolve(rootDir, t.sourceDir) === absDir)
        .map((t) => `${t.harness}:${t.targetDir}`);
      const description = fm.fields['description'];

      records.push({
        id, kind: 'skill', ...(description === undefined ? {} : { description }), sourcePath,
        entryPoints: extractCliCommandsFromText(raw), referencedPaths: extractPathsFromText(raw),
        pins: extractPinsFromText(raw, fm.fields), installTargets, mappedTasks: [],
        status: parseStatus(fm.fields['status']), lastAudit: null,
        ...(fm.valid ? {} : { frontmatterIssues: fm.missingFields }),
      });
    }
  }
};

const scanTaskRunbooks = (
  rootDir: string, config: AgentToolingAuditConfig, skillIds: readonly string[], records: AgentToolingRecord[],
): void => {
  for (const rel of config.taskRunbookPaths ?? ['TASKS.md', 'runbooks/TASKS.md']) {
    const abs = resolve(rootDir, rel);
    if (!existsSync(abs) || !statSync(abs).isFile()) continue;

    for (const sec of readFileSync(abs, 'utf8').split(/^#{2,3}\s+/m).slice(1)) {
      const [heading = 'task', ...rest] = sec.split(/\r?\n/);
      const body = rest.join('\n');
      records.push({
        id: `task:${slugify(heading)}`, kind: 'task', description: heading.trim(), sourcePath: rel,
        entryPoints: extractCliCommandsFromText(body), referencedPaths: extractPathsFromText(body),
        pins: extractPinsFromText(body), installTargets: [],
        mappedTasks: skillIds.filter((s) => body.includes(s)), status: 'active', lastAudit: null,
      });
    }
  }
};

/** Discovers skills, skills index entries, task runbooks, CLI/package tools, and workflows. */
export const scanAgentToolingInventory = (
  rootDir: string,
  config: AgentToolingAuditConfig = {},
  now: () => Date = () => new Date(),
): AgentToolingInventory => {
  const resolvedRoot = resolve(rootDir);
  const rawRecords: AgentToolingRecord[] = [];
  scanSkillDirs(resolvedRoot, config, rawRecords);

  const skillIds = rawRecords.filter((r) => r.kind === 'skill').map((r) => r.id);
  const indexedSkillIds = scanSkillsIndex(resolvedRoot, config, new Set(skillIds));
  scanTaskRunbooks(resolvedRoot, config, skillIds, rawRecords);
  scanToolsAndWorkflows(resolvedRoot, config, skillIds, rawRecords);

  const reverseSkillTasks = new Map<string, Set<string>>();
  for (const rec of rawRecords) {
    if (rec.kind === 'skill') continue;
    for (const skillId of rec.mappedTasks) {
      const set = reverseSkillTasks.get(skillId) ?? new Set<string>();
      set.add(rec.id);
      reverseSkillTasks.set(skillId, set);
    }
  }

  const records = rawRecords.map((rec) =>
    rec.kind === 'skill' && reverseSkillTasks.has(rec.id)
      ? { ...rec, mappedTasks: [...(reverseSkillTasks.get(rec.id) ?? [])].sort() }
      : rec,
  );
  const knownCliCommands = [...new Set([...KNOWN_AGENTIC_CLI_COMMANDS, ...(config.cliCommands ?? [])])].sort();
  return {
    rootDir: resolvedRoot,
    scannedAt: now().toISOString(),
    records,
    indexedSkillIds,
    knownCliCommands,
  };
};
