import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import { collectDeclaredCheckContexts, parseWorkflowFile, type ParsedWorkflow } from './workflowYamlParser.ts';

/** Finding codes emitted by workflow and ruleset parity verification. */
export const QUALITY_PARITY_CODE = Object.freeze({
  STALE_GOV_CLI_PIN: 'STALE_GOV_CLI_PIN',
  MISSING_RULESET_WORKFLOW_CHECK: 'MISSING_RULESET_WORKFLOW_CHECK',
} as const);

/** Union of finding codes emitted by workflow and ruleset parity verification. */
export type QualityParityCode = (typeof QUALITY_PARITY_CODE)[keyof typeof QUALITY_PARITY_CODE];

const QUALITY_PARITY_CODES = new Set<string>(Object.values(QUALITY_PARITY_CODE));

/** Type guard for {@link QualityParityCode}. */
export const isQualityParityCode = (value: string): value is QualityParityCode => QUALITY_PARITY_CODES.has(value);

/** Individual finding emitted by workflow and ruleset parity verification. */
export interface QualityParityFinding { code: QualityParityCode; severity: 'error' | 'warn'; file: string; message: string; }

/** Optional configuration for {@link checkWorkflowAndRulesetParity}. */
export interface WorkflowRulesetParityOptions { allowedExternalChecks?: readonly string[]; }

/** Result of {@link checkWorkflowAndRulesetParity}. */
export interface WorkflowRulesetParityReport { ok: boolean; workflowsScanned: number; rulesetsScanned: number; findings: QualityParityFinding[]; }

const DEFAULT_ALLOWED_EXTERNAL_CHECKS: readonly string[] = ['build-once-gov rfc-score'];
const GOV_PIN_PATTERN = /@build-once-spa\/governance@(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)/g;
const SEMVER_EXTRACT_PATTERN = /(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)/;
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

const readDeclaredGovernanceVersion = (rootDir: string): string | undefined => {
  const pkgPath = path.join(rootDir, PACKAGE_MANIFEST_FILENAME);
  if (!fs.existsSync(pkgPath)) return undefined;

  let parsed: unknown;
  try {
    parsed = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  } catch {
    return undefined;
  }
  if (!isRecord(parsed)) return undefined;

  const deps = isRecord(parsed['dependencies']) ? parsed['dependencies'] : undefined;
  const devDeps = isRecord(parsed['devDependencies']) ? parsed['devDependencies'] : undefined;
  const rawSpec = deps?.['@build-once-spa/governance'] ?? devDeps?.['@build-once-spa/governance'];
  if (typeof rawSpec !== 'string') return undefined;

  const trimmed = rawSpec.trim();
  if (!trimmed || trimmed === '*' || /^(workspace|file|link):/.test(trimmed)) return undefined;
  return SEMVER_EXTRACT_PATTERN.exec(trimmed)?.[1];
};

const extractRulesetContexts = (parsed: unknown): string[] => {
  if (!isRecord(parsed) || !Array.isArray(parsed['rules'])) return [];
  const contexts: string[] = [];

  for (const rule of parsed['rules']) {
    if (!isRecord(rule) || rule['type'] !== 'required_status_checks' || !isRecord(rule['parameters'])) continue;
    const checks = rule['parameters']['required_status_checks'];
    if (!Array.isArray(checks)) continue;

    for (const check of checks) {
      if (isRecord(check) && typeof check['context'] === 'string' && check['context'].trim()) contexts.push(check['context'].trim());
    }
  }
  return contexts;
};

/** Checks `.github/workflows` for stale `@build-once-spa/governance` pins and `.github/rulesets` for unmatched status checks. */
export const checkWorkflowAndRulesetParity = (rootDir: string, options?: WorkflowRulesetParityOptions): WorkflowRulesetParityReport => {
  const findings: QualityParityFinding[] = [];
  const workflowsDir = path.join(rootDir, '.github', 'workflows');
  const rulesetsDir = path.join(rootDir, '.github', 'rulesets');
  const workflowFiles = fs.existsSync(workflowsDir) ? fs.readdirSync(workflowsDir).filter((f) => /\.ya?ml$/.test(f)).sort() : [];
  const declaredGovVersion = readDeclaredGovernanceVersion(rootDir);
  const parsedWorkflows: ParsedWorkflow[] = [];

  for (const fileName of workflowFiles) {
    const content = fs.readFileSync(path.join(workflowsDir, fileName), 'utf8');
    parsedWorkflows.push(parseWorkflowFile(fileName, content));
    if (!declaredGovVersion) continue;

    for (const match of content.matchAll(GOV_PIN_PATTERN)) {
      if (match[1] && match[1] !== declaredGovVersion) {
        findings.push({
          code: QUALITY_PARITY_CODE.STALE_GOV_CLI_PIN,
          severity: 'error',
          file: `.github/workflows/${fileName}`,
          message: `Workflow pins @build-once-spa/governance@${match[1]}, which mismatches package.json (${declaredGovVersion}); update pin or use "npm exec --no -- build-once-gov".`,
        });
      }
    }
  }

  const rulesetFiles = fs.existsSync(rulesetsDir) ? fs.readdirSync(rulesetsDir).filter((f) => f.endsWith('.json')).sort() : [];
  const { exact, remotePrefixes } = collectDeclaredCheckContexts(parsedWorkflows);
  const allowedExternal = new Set<string>([...DEFAULT_ALLOWED_EXTERNAL_CHECKS, ...(options?.allowedExternalChecks ?? [])]);

  for (const fileName of rulesetFiles) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(fs.readFileSync(path.join(rulesetsDir, fileName), 'utf8'));
    } catch {
      continue;
    }

    for (const context of extractRulesetContexts(parsed)) {
      if (!allowedExternal.has(context) && !exact.has(context) && !remotePrefixes.some((p) => context.startsWith(p))) {
        findings.push({
          code: QUALITY_PARITY_CODE.MISSING_RULESET_WORKFLOW_CHECK,
          severity: 'error',
          file: `.github/rulesets/${fileName}`,
          message: `Ruleset required status check "${context}" has no matching job or reusable workflow call in .github/workflows/*.yml.`,
        });
      }
    }
  }

  return {
    ok: !findings.some((f) => f.severity === 'error'),
    workflowsScanned: workflowFiles.length,
    rulesetsScanned: rulesetFiles.length,
    findings,
  };
};
