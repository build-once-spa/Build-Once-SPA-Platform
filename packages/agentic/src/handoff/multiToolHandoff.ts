import crypto from 'node:crypto';
import { DEFAULT_AGENT_TARGETS, resolveAgentTarget } from '../router/index.ts';
import { resolveToolFloorProfile } from '../toolFloor/index.ts';
import {
  HANDOFF_TOOL_ALIASES,
  type ContextEchoVerification,
  type HandoffToolAlias,
  type HandoffToolDescriptor,
  type MultiToolHandoffInput,
  type MultiToolHandoffResult,
} from './handoffTypes.ts';

/** Canonical tool descriptors mapping CLI aliases to router targets and workspace adapter files. */
export const HANDOFF_TOOL_SPECS: Readonly<Record<HandoffToolAlias, HandoffToolDescriptor>> = {
  agy: { alias: 'agy', targetId: 'antigravity-gemini-pool', displayName: 'Antigravity', adapterFile: 'GEMINI.md', launchHint: 'agy' },
  'claude-code': { alias: 'claude-code', targetId: 'claude-code-subscription', displayName: 'Claude Code', adapterFile: 'CLAUDE.md', launchHint: 'claude' },
  codex: { alias: 'codex', targetId: 'codex-cli-subscription', displayName: 'OpenAI Codex CLI', adapterFile: 'AGENTS.md', launchHint: 'codex' },
  'gemini-cli': { alias: 'gemini-cli', targetId: 'gemini-cli-free', displayName: 'Gemini CLI', adapterFile: 'GEMINI.md', launchHint: 'gemini' },
  cursor: { alias: 'cursor', targetId: 'cursor-agent-pool', displayName: 'Cursor Agent', adapterFile: '.cursor/rules/core.mdc', launchHint: 'cursor-agent' },
  copilot: { alias: 'copilot', targetId: 'github-copilot-free', displayName: 'GitHub Copilot', adapterFile: '.github/copilot-instructions.md', launchHint: 'gh copilot' },
  freebuff: { alias: 'freebuff', targetId: 'freebuff-cli', displayName: 'Freebuff CLI', adapterFile: 'AGENTS.md', launchHint: 'freebuff' },
  opencode: { alias: 'opencode', targetId: 'opencode-zen-free', displayName: 'OpenCode', adapterFile: 'AGENTS.md', launchHint: 'opencode' },
  aider: { alias: 'aider', targetId: 'ollama-local-coder', displayName: 'Aider + Ollama (Local)', adapterFile: 'AGENTS.md', launchHint: 'aider --model ollama_chat/qwen2.5-coder:32b' },
};

/** Type guard checking whether a CLI string is a supported destination tool alias. */
export function isHandoffToolAlias(value: string): value is HandoffToolAlias {
  return (HANDOFF_TOOL_ALIASES as readonly string[]).includes(value);
}

/** Computes a deterministic 12-character hex Turn-1 `CONTEXT_ECHO` digest (`RFC-006 §2.4`). */
export function computeContextEchoDigest(payload: {
  readonly toolAlias: HandoffToolAlias;
  readonly taskClass: string;
  readonly dataClassification: string;
  readonly selectedModules: readonly string[];
  readonly allowedCapabilities: readonly string[];
  readonly ledgerMarkdown: string;
}): string {
  const canonical = JSON.stringify({
    tool: payload.toolAlias,
    taskClass: payload.taskClass,
    data: payload.dataClassification,
    modules: [...payload.selectedModules].sort(),
    capabilities: [...payload.allowedCapabilities].sort(),
    ledgerHash: crypto.createHash('sha256').update(payload.ledgerMarkdown).digest('hex').slice(0, 16),
  });

  return crypto.createHash('sha256').update(canonical).digest('hex').slice(0, 12);
}

/** Verifies that a receiving agent's Turn-1 output echoes the exact expected `CONTEXT_ECHO` digest. */
export function verifyContextEcho(echoText: string, expectedDigest: string): ContextEchoVerification {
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
}

/** Builds a privacy-checked, tool-tailored handoff packet with focused modules, tool floor, and Turn-1 Context Echo. */
export function buildMultiToolHandoff(input: MultiToolHandoffInput): MultiToolHandoffResult {
  const tool = HANDOFF_TOOL_SPECS[input.to];
  const target = DEFAULT_AGENT_TARGETS.find((item) => item.id === tool.targetId) ?? DEFAULT_AGENT_TARGETS[0]!;

  if (!target.safeDataClasses.includes(input.dataClassification)) {
    const failover = resolveAgentTarget(
      { roleTier: input.roleTier, dataClassification: input.dataClassification, taskClass: input.taskClass },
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
    statusCode: 200,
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
}
