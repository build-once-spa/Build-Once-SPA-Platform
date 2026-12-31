import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  CANONICAL_BASE_MODULES,
  renderCompiledModuleMarkdown,
  resolveBaseModuleForRule,
  resolveCuesForRule,
} from './compileBaseContextDefaults.ts';
import type { ContextRuleRecord, ContextRuleRegistry, ContextRuleTier } from './types.ts';

/** Single rule entry in `engineering-rfcs/rules/rfc-manifest.json`. */
export interface RfcManifestRuleInput {
  readonly id: string;
  readonly rfc: string;
  readonly section?: string;
  readonly title: string;
  readonly tier: ContextRuleTier;
  readonly why?: string;
  readonly fixSuggestion?: string;
  readonly baseContextModule?: string;
  readonly cues?: readonly string[];
  readonly aliases?: readonly string[];
  readonly examplesRef?: string;
  readonly deprecated?: boolean;
}

/** Parsed `rfc-manifest.json` payload accepted by `compileBaseContextFromManifest`. */
export interface RfcManifestInput {
  readonly schemaVersion?: string;
  readonly version: string;
  readonly rules: readonly RfcManifestRuleInput[];
}

/** Options for compiling `rfc-manifest.json` into a `base-context` pack. */
export interface CompileBaseContextOptions {
  readonly manifest: RfcManifestInput;
  readonly outDir?: string;
  readonly dryRun?: boolean;
}

/** Deterministic output summary returned by `compileBaseContextFromManifest`. */
export interface CompileBaseContextResult {
  readonly version: string;
  readonly ruleCount: number;
  readonly sha256: string;
  readonly files: readonly string[];
  readonly written: boolean;
  readonly registry: ContextRuleRegistry;
  readonly moduleBytes: Readonly<Record<string, number>>;
}

const computePackSha256 = (contents: ReadonlyMap<string, string>, files: readonly string[]): string => {
  const hash = createHash('sha256');
  for (const rel of files) {
    hash.update(rel, 'utf8');
    hash.update(Buffer.from([0]));
    hash.update(Buffer.from(contents.get(rel) ?? '', 'utf8'));
    hash.update(Buffer.from([0]));
  }
  return hash.digest('hex');
};

/** Compiles active `rfc-manifest.json` rules into `base-context` registry, anchored modules, and `manifest.json`. */
export const compileBaseContextFromManifest = (options: CompileBaseContextOptions): CompileBaseContextResult => {
  const activeRules = options.manifest.rules.filter((rule) => !rule.deprecated);
  const compiledRecords: (ContextRuleRecord & { readonly why?: string; readonly fixSuggestion?: string })[] = activeRules
    .map((rule) => ({
      id: rule.id,
      scope: 'global' as const,
      tier: rule.tier,
      title: rule.title,
      cues: resolveCuesForRule(rule.rfc, rule.tier, rule.cues),
      module: resolveBaseModuleForRule(rule.rfc, rule.baseContextModule),
      anchor: rule.id,
      ...(rule.aliases && rule.aliases.length > 0 ? { aliases: [...rule.aliases] } : {}),
      ...(rule.examplesRef ? { examplesRef: rule.examplesRef } : {}),
      ...(rule.why ? { why: rule.why } : {}),
      ...(rule.fixSuggestion ? { fixSuggestion: rule.fixSuggestion } : {}),
    }))
    .sort((a, b) => a.id.localeCompare(b.id));

  const registryRules: ContextRuleRecord[] = compiledRecords.map(({ why: _w, fixSuggestion: _f, ...record }) => record);
  const registry: ContextRuleRegistry = {
    schemaVersion: '1.0',
    version: options.manifest.version,
    rules: registryRules,
  };

  const fileContents = new Map<string, string>();
  const existingCorePath = options.outDir ? path.join(options.outDir, 'core.md') : null;
  const coreMd = existingCorePath && fs.existsSync(existingCorePath)
    ? fs.readFileSync(existingCorePath, 'utf8')
    : '# Shared Engineering & Agent Baseline\n\nRepo-agnostic baseline beneath overlays; normative spec lives in pinned `engineering-rfcs`. Load modules for detail.\n';
  fileContents.set('core.md', coreMd);

  const moduleBytes: Record<string, number> = {};
  for (const meta of CANONICAL_BASE_MODULES) {
    const modRules = compiledRecords.filter((r) => r.module === meta.name);
    const rel = `modules/${meta.name}.md`;
    const md = renderCompiledModuleMarkdown(meta, modRules);
    fileContents.set(rel, md);
    moduleBytes[rel] = Buffer.byteLength(md, 'utf8');
  }

  fileContents.set('rules/registry.json', `${JSON.stringify(registry, null, 2)}\n`);
  const files = [...fileContents.keys()].sort((a, b) => {
    if (a === 'core.md') return -1;
    if (b === 'core.md') return 1;
    if (a === 'rules/registry.json') return 1;
    if (b === 'rules/registry.json') return -1;
    return a.localeCompare(b);
  });

  const sha256 = computePackSha256(fileContents, files);
  const manifestJson = `${JSON.stringify({
    schemaVersion: '1.0',
    version: options.manifest.version,
    name: '@build-once-spa/agentic/base-context',
    coreFile: 'core.md',
    modulesDir: 'modules',
    rulesFile: 'rules/registry.json',
    files,
    sha256,
  }, null, 2)}\n`;

  const written = Boolean(options.outDir && !options.dryRun);
  if (written && options.outDir) {
    for (const [rel, content] of fileContents) {
      const target = path.join(options.outDir, rel);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, content);
    }
    fs.writeFileSync(path.join(options.outDir, 'manifest.json'), manifestJson);
  }

  return {
    version: options.manifest.version,
    ruleCount: registryRules.length,
    sha256,
    files,
    written,
    registry,
    moduleBytes,
  };
};
