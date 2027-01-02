import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import type { DelegationPolicyConfig, SubagentConfigEntry } from './types/config.ts';

/** Configuration error thrown when subagents or delegation policy validation fails. */
export class SubagentConfigError extends Error {
  readonly exitCode = 2 as const;
  constructor(message: string) {
    super(message);
    this.name = 'SubagentConfigError';
  }
}

const isPlainRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const toStringArray = (v: unknown): readonly string[] | undefined =>
  Array.isArray(v) && v.every((item) => typeof item === 'string') ? v : undefined;

const parseSubagentEntry = (raw: unknown): SubagentConfigEntry | undefined => {
  if (!isPlainRecord(raw)) return undefined;

  const description = typeof raw['description'] === 'string' ? raw['description'] : '';
  const taskClass = typeof raw['taskClass'] === 'string' ? raw['taskClass'] : '';
  const role = raw['role'] === 'planner' || raw['role'] === 'executor' || raw['role'] === 'mechanical' ? raw['role'] : undefined;
  const skills = toStringArray(raw['skills']);
  const tools = toStringArray(raw['tools']);
  const parentAllowlist = toStringArray(raw['parentAllowlist']);

  return {
    description,
    taskClass,
    ...(role ? { role } : {}),
    ...(typeof raw['systemPromptPath'] === 'string' ? { systemPromptPath: raw['systemPromptPath'] } : {}),
    ...(typeof raw['systemPrompt'] === 'string' ? { systemPrompt: raw['systemPrompt'] } : {}),
    ...(skills ? { skills } : {}),
    ...(tools ? { tools } : {}),
    ...(typeof raw['maxSteps'] === 'number' ? { maxSteps: raw['maxSteps'] } : {}),
    ...(typeof raw['canDelegate'] === 'boolean' ? { canDelegate: raw['canDelegate'] } : {}),
    ...(parentAllowlist ? { parentAllowlist } : {}),
  };
};

const parseSubagentsMap = (raw: unknown): Readonly<Record<string, SubagentConfigEntry>> | undefined => {
  if (!isPlainRecord(raw)) return undefined;
  const out: Record<string, SubagentConfigEntry> = {};

  for (const [key, value] of Object.entries(raw)) {
    const parsed = parseSubagentEntry(value);
    if (parsed) out[key] = parsed;
  }

  return out;
};

const parseDelegation = (raw: unknown): DelegationPolicyConfig | undefined => {
  if (!isPlainRecord(raw)) return undefined;
  const adapters = toStringArray(raw['adapters']);

  return {
    ...(typeof raw['maxDepth'] === 'number' ? { maxDepth: raw['maxDepth'] } : {}),
    ...(typeof raw['maxParallel'] === 'number' ? { maxParallel: raw['maxParallel'] } : {}),
    ...(adapters ? { adapters } : {}),
  };
};

/** Reads raw `subagents` and `delegation` sections directly from `build-once-spa.config.*`. */
export const readRawSubagentsConfig = async (
  sourcePath: string | null,
): Promise<{
  readonly subagents?: Readonly<Record<string, SubagentConfigEntry>>;
  readonly delegation?: DelegationPolicyConfig;
}> => {
  if (sourcePath === null || !fs.existsSync(sourcePath)) return {};

  let rootObj: unknown;
  if (sourcePath.endsWith('.json')) {
    const parsed: unknown = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
    rootObj = path.basename(sourcePath) === PACKAGE_MANIFEST_FILENAME && isPlainRecord(parsed) ? parsed['buildOnceSpa'] : parsed;
  } else {
    const mod: unknown = await import(pathToFileURL(sourcePath).href);
    rootObj = isPlainRecord(mod) && 'default' in mod ? mod['default'] : mod;
  }

  if (!isPlainRecord(rootObj)) return {};
  const subagents = parseSubagentsMap(rootObj['subagents']);
  const delegation = parseDelegation(rootObj['delegation']);

  return {
    ...(subagents ? { subagents } : {}),
    ...(delegation ? { delegation } : {}),
  };
};
