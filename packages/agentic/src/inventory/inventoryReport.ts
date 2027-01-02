import { CLI_OUTPUT_FORMAT } from '@build-once-spa/contracts/cli';
import { CHECK_STATUS, ENFORCEMENT_SEVERITY } from '@build-once-spa/contracts/governance';
import { runInventoryDriftChecks } from './driftChecks.ts';
import { scanAgentToolingInventory } from './inventoryScanner.ts';
import type {
  AgentToolingAuditConfig,
  AgentToolingAuditReport,
  AgentToolingExemption,
  AgentToolingKind,
  AgentToolingSeverity,
  AuditAgentToolingOptions,
  InstallTargetMapping,
} from './types.ts';

const isSeverity = (val: unknown): val is AgentToolingSeverity =>
  val === ENFORCEMENT_SEVERITY.OFF || val === ENFORCEMENT_SEVERITY.WARN || val === ENFORCEMENT_SEVERITY.ENFORCE;
const isStringArray = (val: unknown): val is readonly string[] => Array.isArray(val) && val.every((x) => typeof x === 'string');
const isStringRecord = (val: unknown): val is Readonly<Record<string, string>> =>
  typeof val === 'object' && val !== null && !Array.isArray(val) && Object.values(val).every((v) => typeof v === 'string');
const hasKeys = (item: unknown, keys: readonly string[]): boolean =>
  typeof item === 'object' && item !== null && !Array.isArray(item) && keys.every((k) => typeof Reflect.get(item, k) === 'string');
const isExemptionList = (val: unknown): val is readonly AgentToolingExemption[] =>
  Array.isArray(val) && val.every((item) => hasKeys(item, ['target', 'owner', 'reason', 'expiry']));
const isInstallTargets = (val: unknown): val is readonly InstallTargetMapping[] =>
  Array.isArray(val) && val.every((item) => hasKeys(item, ['harness', 'sourceDir', 'targetDir']));

/** Validates and extracts `AgentToolingAuditConfig` from parsed JSON or config object. */
export const parseAgentToolingConfig = (raw: unknown): AgentToolingAuditConfig => {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new Error('Agent tooling config must be a JSON object.');
  const nested = Reflect.get(raw, 'agentTooling');
  const cand = typeof nested === 'object' && nested !== null && !Array.isArray(nested) ? nested : raw;

  const severity = Reflect.get(cand, 'severity');
  if (severity !== undefined && !isSeverity(severity)) {
    throw new Error(`Invalid agentTooling.severity "${String(severity)}"; expected off, warn, or enforce.`);
  }

  const exemptions = Reflect.get(cand, 'exemptions');
  if (exemptions !== undefined && !isExemptionList(exemptions)) {
    throw new Error('Invalid agentTooling.exemptions; expected array of { target, owner, reason, expiry }.');
  }

  const installTargets = Reflect.get(cand, 'installTargets');
  if (installTargets !== undefined && !isInstallTargets(installTargets)) {
    throw new Error('Invalid agentTooling.installTargets; expected array of { harness, sourceDir, targetDir }.');
  }

  const canonicalPins = Reflect.get(cand, 'canonicalPins');
  const skillsDirs = Reflect.get(cand, 'skillsDirs');
  const skillsIndexPaths = Reflect.get(cand, 'skillsIndexPaths');

  const taskRunbookPaths = Reflect.get(cand, 'taskRunbookPaths');
  const cliCommands = Reflect.get(cand, 'cliCommands');
  const observeLedgerPath = Reflect.get(cand, 'observeLedgerPath');

  const nearDup = Reflect.get(cand, 'nearDuplicateThreshold');
  const repTool = Reflect.get(cand, 'repeatedToolThreshold');

  return {
    ...(severity !== undefined ? { severity } : {}),
    ...(isStringRecord(canonicalPins) ? { canonicalPins } : {}),
    ...(isStringArray(skillsDirs) ? { skillsDirs } : {}),
    ...(isStringArray(skillsIndexPaths) ? { skillsIndexPaths } : {}),
    ...(isStringArray(taskRunbookPaths) ? { taskRunbookPaths } : {}),
    ...(isStringArray(cliCommands) ? { cliCommands } : {}),
    ...(installTargets !== undefined ? { installTargets } : {}),
    ...(typeof observeLedgerPath === 'string' ? { observeLedgerPath } : {}),
    ...(exemptions !== undefined ? { exemptions } : {}),
    ...(typeof nearDup === 'number' ? { nearDuplicateThreshold: nearDup } : {}),
    ...(typeof repTool === 'number' ? { repeatedToolThreshold: repTool } : {}),
  };
};

/** Runs inventory scanning and deterministic drift checks, returning a structured audit report. */
export const auditAgentTooling = (options: AuditAgentToolingOptions): AgentToolingAuditReport => {
  const now = options.now ?? (() => new Date());
  const inventory = scanAgentToolingInventory(options.rootDir, options.config, now);
  const drift = runInventoryDriftChecks(inventory, options.config, now);

  const countsByKind: Record<AgentToolingKind, number> = {
    skill: 0,
    tool: 0,
    task: 0,
    workflow: 0,
  };
  for (const record of inventory.records) countsByKind[record.kind] += 1;

  const ok = !(drift.severity === 'enforce' && drift.findings.some((f) => f.severity === 'error'));
  const auditedAt = inventory.scannedAt;
  const records = inventory.records.map((rec) => ({ ...rec, lastAudit: auditedAt }));

  return {
    schemaVersion: '1.0', ok, exitCode: ok ? 0 : 1, severity: drift.severity,
    rootDir: inventory.rootDir, auditedAt, dryRun: options.dryRun ?? true,
    inventoryCount: records.length, countsByKind, records,
    findings: drift.findings, exemptedFindings: drift.exemptedFindings, usage: drift.usage,
  };
};

/** Formats an `AgentToolingAuditReport` as `json`, `markdown`, or `--compact` single-line output. */
export const formatAgentToolingReport = (
  report: AgentToolingAuditReport,
  format: 'json' | 'markdown',
  compact = false,
): string => {
  if (format === CLI_OUTPUT_FORMAT.JSON) return compact ? JSON.stringify(report) : JSON.stringify(report, null, 2);

  const status = report.ok ? CHECK_STATUS.PASS : CHECK_STATUS.FAIL;
  const summary = `AGENT_TOOLING ${status} severity=${report.severity} records=${report.inventoryCount} findings=${report.findings.length} exempted=${report.exemptedFindings.length} usage=${report.usage.status}`;
  if (compact) return summary;

  const lines = [
    `# Agent Tooling Audit (${status})`, '',
    `- **Root:** \`${report.rootDir}\``,
    `- **Severity:** \`${report.severity}\` · **Dry run:** \`${String(report.dryRun)}\``,
    `- **Inventory:** ${report.inventoryCount} (skills=${report.countsByKind.skill}, tools=${report.countsByKind.tool}, tasks=${report.countsByKind.task}, workflows=${report.countsByKind.workflow})`,
    `- **Usage Ledger:** \`${report.usage.status}\`${report.usage.status === 'available' ? ` (${report.usage.sessionCount} sessions)` : ''}`,
    `- **Findings:** ${report.findings.length} active · ${report.exemptedFindings.length} exempted`,
  ];

  if (report.findings.length > 0) {
    lines.push('', '## Findings', '');
    for (const f of report.findings) lines.push(`- [${f.severity.toUpperCase()}] \`${f.code}\` (\`${f.targetId}\`): ${f.message}`);
  }
  return lines.join('\n');
};
