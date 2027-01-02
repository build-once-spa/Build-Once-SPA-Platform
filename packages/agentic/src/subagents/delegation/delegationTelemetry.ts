import path from 'node:path';
import { AGENTIC_DEFAULTS } from '#agentic/config/defaults';
import { appendSessionTelemetry } from '#agentic/observability/telemetryLedger';
import type { SessionTelemetryRecord, TelemetryCostClass, TelemetryGateStatus } from '#agentic/observability/types';
import { redactText } from '#agentic/skills/miner/minerRedactor';
import type { ResolvedSubagentSpec, SubagentHarnessId } from '../types/config.ts';
import type {
  DelegateTaskInput,
  DelegateTaskOptions,
  DelegateTaskResult,
  DelegationDenyCode,
} from '../types/delegation.ts';

/** Sanitized telemetry context shared across allow and deny delegation paths. */
export interface DelegationTelemetryContext {
  readonly input: DelegateTaskInput;
  readonly options: DelegateTaskOptions;
  readonly rootDir: string;
  readonly env: NodeJS.ProcessEnv;
  readonly parentSessionId: string;
  readonly spec?: ResolvedSubagentSpec;
  readonly harness?: SubagentHarnessId;
  readonly modelId: string;
  readonly costClass: TelemetryCostClass;
  readonly dryRun: boolean;
}

const sanitizeTelemetryId = (value: string, fallback: string): string => {
  const cleaned = redactText(value).text.replace(/[\r\n]+/g, ' ').trim();
  if (!cleaned) return fallback;
  return cleaned.length > 120 ? cleaned.slice(0, 120) : cleaned;
};

/** Records a secret-free delegation telemetry entry to the session ledger when enabled. */
export const recordDelegationTelemetry = (
  ctx: DelegationTelemetryContext,
  gateOutcomes: Readonly<Record<string, TelemetryGateStatus>>,
  filesTouchedCount: number,
  commandsRunCount: number,
  durationMs?: number,
): { readonly record?: SessionTelemetryRecord; readonly ledgerPath?: string } => {
  if (ctx.options.recordTelemetry === false) return {};

  const repo = sanitizeTelemetryId(ctx.input.repo ?? (path.basename(ctx.rootDir) || 'unknown-repo'), 'unknown-repo');
  const toolId = sanitizeTelemetryId(
    `delegate:${ctx.harness ?? ctx.input.harness ?? AGENTIC_DEFAULTS.unknownValue}`,
    `delegate:${AGENTIC_DEFAULTS.unknownValue}`,
  );
  const modelId = sanitizeTelemetryId(ctx.modelId, 'default');
  const parentSessionId = sanitizeTelemetryId(ctx.parentSessionId, 'parent-unknown');

  const res = appendSessionTelemetry(
    {
      parentSessionId,
      repo,
      taskClass: ctx.spec?.taskClass ?? 'read-only-audit',
      toolId,
      modelId,
      costClass: ctx.costClass,
      toolsUsed: ['delegate_task'],
      filesTouchedCount,
      commandsRunCount,
      gateOutcomes,
      handbackCount: 0,
      ...(durationMs === undefined ? {} : { durationMs }),
    },
    {
      rootDir: ctx.rootDir,
      ...(ctx.options.ledgerPath === undefined ? {} : { ledgerPath: ctx.options.ledgerPath }),
      env: ctx.env,
      dryRun: ctx.dryRun,
      ...(ctx.options.now === undefined ? {} : { now: ctx.options.now }),
      ...(ctx.options.idFactory === undefined ? {} : { idFactory: ctx.options.idFactory }),
    },
  );
  return { record: res.record, ledgerPath: res.ledgerPath };
};

/** Builds a fail-closed denial response and records the failed gate outcome. */
export const buildDelegationDenyResult = (
  ctx: DelegationTelemetryContext,
  code: DelegationDenyCode,
  message: string,
  gateOutcomes: Readonly<Record<string, TelemetryGateStatus>>,
  extras?: {
    readonly commandsRunCount?: number;
    readonly envelope?: DelegateTaskResult['envelope'];
    readonly launchCommand?: DelegateTaskResult['launchCommand'];
  },
): DelegateTaskResult => {
  const telemetry = recordDelegationTelemetry(ctx, gateOutcomes, 0, extras?.commandsRunCount ?? 0);
  return {
    ok: false,
    dryRun: ctx.dryRun,
    code,
    message,
    gateOutcomes,
    ...(extras?.envelope === undefined ? {} : { envelope: extras.envelope }),
    ...(extras?.launchCommand === undefined ? {} : { launchCommand: extras.launchCommand }),
    ...(telemetry.record === undefined ? {} : { telemetryRecord: telemetry.record }),
    ...(telemetry.ledgerPath === undefined ? {} : { ledgerPath: telemetry.ledgerPath }),
  };
};
