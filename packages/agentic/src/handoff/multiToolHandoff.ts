import crypto from 'node:crypto';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { DEFAULT_AGENT_TARGETS } from '../router/defaultTargets.ts';
import { resolveAgentTarget } from '../router/resolveAgentTarget.ts';
import { resolveToolFloorProfile } from '../toolFloor/toolFloorPolicy.ts';
import {
  HANDOFF_TOOL_ALIASES,
  HANDOFF_TOOL_SPECS,
  isHandoffToolAlias,
} from './toolSpecs.ts';
import type {
  ContextEchoVerification,
  HandoffToolAlias,
  MultiToolHandoffInput,
  MultiToolHandoffResult,
} from './types/multiTool.ts';

export { HANDOFF_TOOL_ALIASES, HANDOFF_TOOL_SPECS, isHandoffToolAlias };

/** Computes a deterministic 12-character hex Turn-1 `CONTEXT_ECHO` digest (`RFC-006 §2.4`). */
export const computeContextEchoDigest = (payload: {
  readonly toolAlias: HandoffToolAlias;
  readonly taskClass: string;
  readonly dataClassification: string;
  readonly selectedModules: readonly string[];
  readonly allowedCapabilities: readonly string[];
  readonly ledgerMarkdown: string;
}): string => {
  const canonical = JSON.stringify({
    tool: payload.toolAlias,
    taskClass: payload.taskClass,
    data: payload.dataClassification,
    modules: [...payload.selectedModules].sort(),
    capabilities: [...payload.allowedCapabilities].sort(),
    ledgerHash: crypto.createHash('sha256').update(payload.ledgerMarkdown).digest('hex').slice(0, 16),
  });

  return crypto.createHash('sha256').update(canonical).digest('hex').slice(0, 12);
};

/** Verifies that a receiving agent's Turn-1 output echoes the exact expected `CONTEXT_ECHO` digest. */
export const verifyContextEcho = (echoText: string, expectedDigest: string): ContextEchoVerification => {
  const normalizedExpected = expectedDigest.trim().toLowerCase();
  const match = /\bCONTEXT_ECHO\s*[:=]\s*([0-9a-f]{12})\b/i.exec(echoText);
  const foundDigest = match?.[1]?.toLowerCase() ?? null;

  if (foundDigest && foundDigest === normalizedExpected) {
    return {
      ok: true,
      expectedDigest: normalizedExpected,
      foundDigest,
      message: `CONTEXT_ECHO verified (${foundDigest}).`,
    };
  }

  return {
    ok: false,
    expectedDigest: normalizedExpected,
    foundDigest,
    message: foundDigest
      ? `CONTEXT_ECHO mismatch: expected ${normalizedExpected}, received ${foundDigest}.`
      : `Missing "CONTEXT_ECHO: ${normalizedExpected}" in Turn-1 response.`,
  };
};

/** Builds a privacy-checked, tool-tailored handoff packet with focused modules, tool floor, and Turn-1 Context Echo. */
export const buildMultiToolHandoff = (input: MultiToolHandoffInput): MultiToolHandoffResult => {
  const tool = HANDOFF_TOOL_SPECS[input.to];
  const fallbackTarget = DEFAULT_AGENT_TARGETS[0];
  if (!fallbackTarget) {
    throw new Error('DEFAULT_AGENT_TARGETS must contain at least one target.');
  }
  const target = DEFAULT_AGENT_TARGETS.find((item) => item.id === tool.targetId) ?? fallbackTarget;

  if (!target.safeDataClasses.includes(input.dataClassification)) {
    const failover = resolveAgentTarget(
      {
        roleTier: input.roleTier,
        dataClassification: input.dataClassification,
        taskClass: input.taskClass,
      },
      { pools: {} },
    );

    const recHint = failover.selected ? ` Use compliant failover: ${failover.selected.id} (${failover.selected.cliHint}).` : '';
    return {
      ok: false,
      statusCode: 403,
      errorCode: 'PRIVACY_EGRESS_BLOCKED',
      message: `Privacy egress blocked (RFC-004 §3.2): "${tool.displayName}" (${target.id}) only permits [${target.safeDataClasses.join(', ')}], not "${input.dataClassification}".${recHint}`,
      target,
      recommendedFailover: failover.selected,
    };
  }

  const floor = resolveToolFloorProfile(input.taskClass);
  const digest = computeContextEchoDigest({
    toolAlias: tool.alias,
    taskClass: input.taskClass,
    dataClassification: input.dataClassification,
    selectedModules: input.selectedModules,
    allowedCapabilities: floor.allowedCapabilities,
    ledgerMarkdown: input.ledgerMarkdown,
  });

  const modelLine = input.modelId ? ` (${input.modelId})` : '';
  const modulesLine = input.selectedModules.length > 0 ? input.selectedModules.join(', ') : '(L0 core only)';
  const resumePrompt = [
    `# Multi-Tool Session Handoff -> ${tool.displayName}${modelLine}`,
    `CONTEXT_ECHO: ${digest}`,
    `Adapter: ${tool.adapterFile} | Ledger: ${input.handoffLedgerPath} | TaskClass: ${input.taskClass} | Data: ${input.dataClassification}`,
    `Focused L2 Modules: ${modulesLine}`,
    `Tool Floor Allowed: ${floor.allowedCapabilities.join(', ')}`,
    `Tool Floor Denied: ${floor.deniedCapabilities.join(', ')}`,
    '',
    'Turn-1 Protocol (RFC-006 §2.4):',
    `1. Read ${tool.adapterFile}, ${input.handoffLedgerPath}, and ONLY the focused L2 modules listed above.`,
    `2. Reply on Turn 1 starting with "CONTEXT_ECHO: ${digest}", top 3 never-do constraints (Zone 1 human merge/push gate, plan/ticket gate before implementation, no secrets; evidence-first), and your exact next step BEFORE editing any file.`,
    `3. Launch command: ${tool.launchHint}`,
  ].join('\n');

  return {
    ok: true,
    statusCode: HTTP_STATUS.OK,
    tool,
    target,
    modelId: input.modelId ?? null,
    taskClass: input.taskClass,
    dataClassification: input.dataClassification,
    selectedModules: input.selectedModules,
    allowedCapabilities: floor.allowedCapabilities,
    deniedCapabilities: floor.deniedCapabilities,
    contextEchoDigest: digest,
    handoffLedgerPath: input.handoffLedgerPath,
    resumePrompt,
  };
};
