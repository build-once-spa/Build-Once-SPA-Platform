import { computeContextEchoDigest } from '../handoff/multiToolHandoff.ts';
import { HANDOFF_TOOL_SPECS } from '../handoff/toolSpecs.ts';
import type { HandoffToolAlias } from '../handoff/types/multiTool.ts';
import { redactText } from '../skills/miner/minerRedactor.ts';
import type { DataClassification } from '../router/types.ts';
import type { ResolvedSubagentSpec, SubagentHarnessId } from './types/config.ts';
import type { DelegationEnvelope } from './types/delegation.ts';

const HARNESS_TO_HANDOFF_ALIAS: Readonly<Record<SubagentHarnessId, HandoffToolAlias>> = {
  agy: 'agy',
  opencode: HANDOFF_TOOL_SPECS.opencode.alias,
  claude: 'claude-code',
  codex: 'codex',
  copilot: 'copilot',
};

/** Maps a canonical 5-harness subagent identifier to its `HandoffToolAlias`. */
export const mapHarnessToHandoffAlias = (harness: SubagentHarnessId): HandoffToolAlias => {
  return HARNESS_TO_HANDOFF_ALIAS[harness];
};

const sanitizeList = (items: readonly string[] | undefined): readonly string[] => {
  if (!items || items.length === 0) return [];
  return items
    .map((item) => redactText(item).text.trim())
    .filter((item) => item.length > 0);
};

/** Builds a compact, secret-redacted `DelegationEnvelope` with a deterministic `CONTEXT_ECHO` digest. */
export const buildDelegationEnvelope = (input: {
  readonly parentSessionId: string;
  readonly spec: ResolvedSubagentSpec;
  readonly harness: SubagentHarnessId;
  readonly depth: number;
  readonly objective: string;
  readonly workspace: string;
  readonly constraints?: readonly string[];
  readonly changedPaths?: readonly string[];
  readonly acceptanceChecks?: readonly string[];
  readonly dataClassification?: DataClassification;
}): DelegationEnvelope => {
  const safeObjective = redactText(input.objective).text.trim();
  const safeWorkspace = redactText(input.workspace).text.trim();
  const constraints = sanitizeList(input.constraints);

  const changedPaths = sanitizeList(input.changedPaths);
  const acceptanceChecks = sanitizeList(input.acceptanceChecks);
  const allowedCapabilities = [...input.spec.toolFloorProfile.allowedCapabilities];

  const reportSchema = input.spec.handoff?.output ?? 'delegation-report.v1';

  const canonicalSummary = JSON.stringify({
    parentSessionId: input.parentSessionId,
    subagentId: input.spec.id,
    harness: input.harness,
    depth: input.depth,
    objective: safeObjective,
    workspace: safeWorkspace,
    constraints,
    changedPaths,
    acceptanceChecks,
    reportSchema,
  });

  const contextEchoDigest = computeContextEchoDigest({
    toolAlias: mapHarnessToHandoffAlias(input.harness),
    taskClass: input.spec.taskClass,
    dataClassification: input.dataClassification ?? 'private-repo',
    selectedModules: input.spec.skills,
    allowedCapabilities,
    ledgerMarkdown: canonicalSummary,
  });

  return {
    version: 'delegation-envelope.v1',
    parentSessionId: input.parentSessionId,
    subagentId: input.spec.id,
    harness: input.harness,
    taskClass: input.spec.taskClass,
    depth: input.depth,
    objective: safeObjective,
    workspace: safeWorkspace,
    constraints,
    changedPaths,
    acceptanceChecks,
    allowedCapabilities,
    reportSchema,
    contextEchoDigest,
  };
};
