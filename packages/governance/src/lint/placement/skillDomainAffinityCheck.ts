import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import type { ResolvedLintPlacementConfig } from '#config/types/lintPolicy.ts';
import { readJsonMap, toObjectMap } from '#lint/encapsulation/specifierHelpers.ts';
import { discoverPlacementPackages, findOwningPlacementPackage, isExemptPlacementPath } from './packageDiscovery.ts';
import type { PlacementCheckResult, PlacementPackageContext } from './types.ts';

const RULE_ID = 'RFC-001-PLACEMENT-COHESION';
const SKIP_DIRS = new Set([
  '.git',
  'node_modules',
  'dist',
  'dist-lib',
  'dist-legacy',
  'dist-packages',
  'dist-workbench',
  'coverage',
  'cdk.out',
  '__tests__',
  '__fixtures__',
]);

interface AgentSkillsSpec { readonly declared: boolean; readonly validDirs: ReadonlySet<string>; readonly errors: readonly string[]; }

const readAgentSkillsSpec = (pkgDir: string, resolvedRoot: string): AgentSkillsSpec => {
  const raw = readJsonMap(path.join(pkgDir, PACKAGE_MANIFEST_FILENAME))?.get('agentskills');
  if (raw === undefined) return { declared: false, validDirs: new Set(), errors: [] };
  const relPkg = path.relative(resolvedRoot, path.join(pkgDir, PACKAGE_MANIFEST_FILENAME)).replace(/\\/g, '/');
  const rawSkills = toObjectMap(raw)?.get('skills');
  const list = Array.isArray(raw) ? raw : Array.isArray(rawSkills) ? rawSkills : null;
  if (!list) return {
    declared: true,
    validDirs: new Set(),
    errors: [`${relPkg}:1: "agentskills" must declare a "skills" array (${RULE_ID})`],
  };

  const validDirs = new Set<string>();
  const errors: string[] = [];

  for (const item of list) {
    const rawPath = typeof item === 'string' ? item : toObjectMap(item)?.get('path');
    if (typeof rawPath !== 'string' || !rawPath.trim()) {
      errors.push(`${relPkg}:1: "agentskills" entry is missing a valid "path" (${RULE_ID})`);
      continue;
    }

    const absSkill = path.resolve(pkgDir, rawPath);
    if (!fs.existsSync(path.join(absSkill, 'SKILL.md'))) {
      errors.push(`${relPkg}:1: "agentskills" entry "${rawPath}" does not resolve to a directory with SKILL.md (${RULE_ID})`);
      continue;
    }

    validDirs.add(absSkill);
  }
  return { declared: true, validDirs, errors };
};

const collectSkillDirs = (dir: string, out: string[]): void => {
  if (fs.existsSync(path.join(dir, 'SKILL.md'))) out.push(dir);
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isDirectory() || SKIP_DIRS.has(entry.name) || entry.name.startsWith('.')) continue;
    collectSkillDirs(path.join(dir, entry.name), out);
  }
};

/** Validates that `SKILL.md` directories live in domain-owning packages or declare explicit `"agentskills"` mappings. */
export const checkSkillDomainAffinity = (rootDir: string, policy: ResolvedLintPlacementConfig, packages?: readonly PlacementPackageContext[]): PlacementCheckResult => {
  if (policy.mode === 'off' || !policy.skillDomainAffinity) return { warnings: [], violations: [] };
  const resolvedRoot = path.resolve(rootDir);
  const pkgList = packages ?? discoverPlacementPackages(resolvedRoot, policy);

  const hasWorkspacePkgs = pkgList.some((p) => p.relDir !== '.');
  const genericSet = new Set(policy.genericBucketNames.map((n) => n.trim().toLowerCase()));
  const rootSpec = readAgentSkillsSpec(resolvedRoot, resolvedRoot);
  const hits: string[] = [...rootSpec.errors];
  const pkgSpecs = new Map<string, AgentSkillsSpec>();

  for (const pkg of pkgList) {
    const spec = pkg.dir === resolvedRoot ? rootSpec : readAgentSkillsSpec(pkg.dir, resolvedRoot);
    pkgSpecs.set(pkg.dir, spec);
    if (pkg.dir !== resolvedRoot) hits.push(...spec.errors);
  }

  const skillDirs: string[] = [];
  collectSkillDirs(resolvedRoot, skillDirs);

  for (const skillDir of skillDirs) {
    const relSkill = path.relative(resolvedRoot, skillDir).replace(/\\/g, '/');
    const rawOwner = findOwningPlacementPackage(skillDir, pkgList);
    const owner = rawOwner && (!hasWorkspacePkgs || rawOwner.relDir !== '.') ? rawOwner : undefined;
    const pkgRel = owner ? path.relative(owner.dir, skillDir).replace(/\\/g, '/') : relSkill;
    if (isExemptPlacementPath(`${relSkill}/`, policy.exemptSubdirs) || isExemptPlacementPath(`${pkgRel}/`, policy.exemptSubdirs) || rootSpec.validDirs.has(skillDir)) continue;

    if (!owner) {
      hits.push(`${relSkill}/SKILL.md:1: skill directory "${relSkill}" lives outside any domain-owning package and lacks explicit "agentskills" mapping (${RULE_ID})`);
      continue;
    }

    const ownerSpec = pkgSpecs.get(owner.dir);
    if (ownerSpec?.declared) {
      if (!ownerSpec.validDirs.has(skillDir)) hits.push(`${relSkill}/SKILL.md:1: skill directory "${relSkill}" inside "${owner.name}" is omitted from package.json "agentskills" mapping (${RULE_ID})`);
      continue;
    }

    if (genericSet.has(path.basename(owner.dir).toLowerCase()) || !fs.existsSync(path.join(path.dirname(skillDir), 'manifest.json'))) {
      hits.push(`${relSkill}/SKILL.md:1: skill directory "${relSkill}" inside "${owner.name}" lacks an explicit package.json "agentskills" mapping (${RULE_ID})`);
    }
  }

  return policy.mode === 'warn' ? { warnings: hits, violations: [] } : { warnings: [], violations: hits };
};
