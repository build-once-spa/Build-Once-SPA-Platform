import crypto from 'node:crypto';
import type { PipelineSpec } from './types.ts';

/** Computes a deterministic SHA-256 hex digest for a `PipelineSpec` IR. */
export const computePipelineHash = (spec: PipelineSpec): string => {
  const canonical = JSON.stringify({
    schemaVersion: spec.schemaVersion,
    name: spec.name,
    nodeFloor: spec.nodeFloor,
    requireCleanTree: spec.requireCleanTree,
    requireLockfileParity: spec.requireLockfileParity,
    steps: spec.steps.map((step) => ({
      id: step.id,
      kind: step.kind,
      command: step.command,
      required: step.required,
    })),
  });
  return crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
};

/** Returns the default minimal `PipelineSpec` IR seed (`#603` S1). */
export const createDefaultPipelineSpec = (overrides: Partial<PipelineSpec> = {}): PipelineSpec => ({
  schemaVersion: '1.0',
  name: overrides.name ?? 'build-once-default',
  nodeFloor: overrides.nodeFloor ?? '>=22.18.0',
  requireCleanTree: overrides.requireCleanTree ?? true,
  requireLockfileParity: overrides.requireLockfileParity ?? true,
  steps: overrides.steps ?? [
    {
      id: 'typecheck',
      kind: 'typecheck',
      command: 'npm run typecheck',
      required: true,
    },
    {
      id: 'lint',
      kind: 'lint',
      command: 'npm run lint',
      required: true,
    },
    {
      id: 'quality',
      kind: 'quality',
      command: 'npm run quality:check',
      required: true,
    },
    {
      id: 'test',
      kind: 'test',
      command: 'npm test',
      required: true,
    },
  ],
});
