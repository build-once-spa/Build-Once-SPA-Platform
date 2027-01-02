import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { ENFORCEMENT_SEVERITY, INVARIANT_RATCHET_MODE } from '@build-once-spa/contracts/governance';
import { checkNearDuplicateSkills, evaluateExemptions } from './exemptionChecks.ts';
import type {
  AgentToolingAuditConfig,
  AgentToolingFinding,
  AgentToolingInventory,
  AgentToolingRecord,
  AgentToolingSeverity,
  AgentToolingUsageSummary,
} from './types.ts';
import { checkInstallTargetDrift, consumeObserveLedgerUsage } from './usageAndInstallChecks.ts';

/** Default Jaccard word similarity threshold flagging near-duplicate skill descriptions. */
export const DEFAULT_NEAR_DUPLICATE_THRESHOLD = 0.75;

const pathExists = (rootDir: string, record: AgentToolingRecord, ref: string): boolean =>
  existsSync(resolve(rootDir, ref)) || existsSync(resolve(rootDir, dirname(record.sourcePath), ref));

const checkRecordReferencesAndPins = (
  inventory: AgentToolingInventory,
  canonicalPins: Readonly<Record<string, string>>,
  severity: 'error' | 'warn',
  findings: AgentToolingFinding[],
): void => {
  const indexedSet = new Set(inventory.indexedSkillIds);
  const cliSet = new Set(inventory.knownCliCommands);
  const hasTasksOrWorkflows = inventory.records.some((r) => r.kind === 'task' || r.kind === 'workflow');
  const normPins = new Map(Object.entries(canonicalPins).map(([k, v]) => [k.toLowerCase(), v]));

  for (const rec of inventory.records) {
    if (rec.frontmatterIssues && rec.frontmatterIssues.length > 0) {
      findings.push({
        code: 'MISSING_SKILL_FRONTMATTER', severity, targetId: rec.id, sourcePath: rec.sourcePath,
        message: `Skill "${rec.id}" missing required metadata: ${rec.frontmatterIssues.join(', ')}.`,
      });
    }

    for (const ref of rec.referencedPaths) {
      if (!pathExists(inventory.rootDir, rec, ref)) {
        findings.push({
          code: 'DANGLING_PATH_REF', severity, targetId: rec.id, sourcePath: rec.sourcePath,
          message: `${rec.kind} "${rec.id}" references missing path "${ref}".`,
        });
      }
    }

    for (const cmd of rec.entryPoints) {
      const topCmd = cmd.split(/\s+/)[0] ?? '';
      if (rec.kind !== 'tool' && !cliSet.has(cmd) && !cliSet.has(topCmd)) {
        findings.push({
          code: 'DANGLING_CLI_REF', severity, targetId: rec.id, sourcePath: rec.sourcePath,
          message: `${rec.kind} "${rec.id}" references unknown CLI command "build-once-agentic ${cmd}".`,
        });
      }
    }

    for (const pin of rec.pins) {
      const expected = normPins.get(pin.target.toLowerCase());
      if (expected && expected !== pin.version) {
        findings.push({
          code: 'STALE_PIN', severity, targetId: rec.id, sourcePath: rec.sourcePath,
          message: `${rec.kind} "${rec.id}" declares stale ${pin.target} pin "${pin.version}" (canonical: "${expected}").`,
        });
      }
    }

    if (rec.kind === 'skill' && indexedSet.size > 0 && !indexedSet.has(rec.id)) {
      findings.push({
        code: 'UNINDEXED_SKILL', severity, targetId: rec.id, sourcePath: rec.sourcePath,
        message: `Skill "${rec.id}" is missing from skills index.`,
      });
    }

    if (rec.kind === 'skill' && hasTasksOrWorkflows && rec.mappedTasks.length === 0 && !indexedSet.has(rec.id)) {
      findings.push({
        code: 'ORPHAN_SKILL', severity, targetId: rec.id, sourcePath: rec.sourcePath,
        message: `Skill "${rec.id}" has no mapped tasks/workflows and is not indexed.`,
      });
    }

    if ((rec.kind === 'task' || rec.kind === 'workflow') && rec.mappedTasks.length === 0) {
      findings.push({
        code: 'UNMAPPED_TASK_OR_WORKFLOW', severity, targetId: rec.id, sourcePath: rec.sourcePath,
        message: `${rec.kind} "${rec.id}" has no mapped skill/tool or explicit exemption.`,
      });
    }
  }
};

/** Evaluates deterministic drift, reference, pin, hygiene, install, and exemption checks. */
export const runInventoryDriftChecks = (
  inventory: AgentToolingInventory,
  config: AgentToolingAuditConfig = {},
  now: () => Date = () => new Date(),
): {
  readonly severity: AgentToolingSeverity;
  readonly findings: readonly AgentToolingFinding[];
  readonly exemptedFindings: readonly AgentToolingFinding[];
  readonly usage: AgentToolingUsageSummary;
} => {
  const severityMode: AgentToolingSeverity = config.severity ?? ENFORCEMENT_SEVERITY.ENFORCE;
  if (severityMode === ENFORCEMENT_SEVERITY.OFF) {
    return {
      severity: ENFORCEMENT_SEVERITY.OFF, findings: [], exemptedFindings: [],
      usage: {
        status: 'unknown',
        sessionCount: 0,
        toolUsageCounts: {},
        repeatedTools: [],
        unusedSkills: [],
      },
    };
  }

  const findingSeverity: 'error' | 'warn' =
    severityMode === ENFORCEMENT_SEVERITY.ENFORCE ? INVARIANT_RATCHET_MODE.ERROR : INVARIANT_RATCHET_MODE.WARN;
  const { active, findings: exemptionFindings } = evaluateExemptions(config.exemptions ?? [], now(), findingSeverity);
  const rawFindings: AgentToolingFinding[] = [];

  checkRecordReferencesAndPins(inventory, config.canonicalPins ?? {}, findingSeverity, rawFindings);
  rawFindings.push(
    ...checkNearDuplicateSkills(
      inventory.records.filter((r) => r.kind === 'skill'),
      config.nearDuplicateThreshold ?? DEFAULT_NEAR_DUPLICATE_THRESHOLD,
      findingSeverity,
    ),
    ...checkInstallTargetDrift(inventory.rootDir, config.installTargets ?? [], findingSeverity),
  );

  const usageResult = consumeObserveLedgerUsage(
    inventory.rootDir, inventory.records, config.observeLedgerPath, config.repeatedToolThreshold,
  );
  rawFindings.push(...usageResult.findings);

  const isExempt = (f: AgentToolingFinding): boolean =>
    f.code !== 'EXPIRED_EXEMPTION' && f.code !== 'INVALID_EXEMPTION' &&
    active.some((ex) => ex.target === f.targetId || ex.target === f.sourcePath || ex.target === f.code);

  const activeFindings: AgentToolingFinding[] = [...exemptionFindings];
  const exemptedFindings: AgentToolingFinding[] = [];
  for (const finding of rawFindings) {
    if (isExempt(finding)) exemptedFindings.push({ ...finding, exempted: true });
    else activeFindings.push(finding);
  }

  return {
    severity: severityMode,
    findings: activeFindings,
    exemptedFindings,
    usage: usageResult.usage,
  };
};
