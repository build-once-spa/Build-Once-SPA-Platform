import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { stageManifestWithoutSourceCondition } from './boundaryLint/sourceConditionStripper.ts';
import { defaultCommandRunner } from './commandRunner.ts';
import { resolvePublisherProcessEnv } from './config/defaults.ts';
import { PUBLISH_ACTION, PUBLISH_RESULT_STATUS } from './config/publishEnums.ts';
import { shouldEmitProvenanceForEntry } from './provenancePolicy.ts';
import { renderNpmrc } from './registryConfig.ts';
import type {
  CommandRunner,
  CommandRunnerResult,
  PublishPlan,
  PublishReport,
  PublishResultEntry,
} from './types.ts';

export { defaultCommandRunner };

/** Execution controls allowing dry-run publishing and injected subprocess runners for tests. */
export interface ExecutePublishPlanOptions {
  dryRun?: boolean;
  runner?: CommandRunner;
  env?: Record<string, string | undefined>;
}

/**
 * Executes a validated `PublishPlan` in topological order against the configured
 * npm registry using an isolated temporary `.npmrc` file that is always cleaned up.
 */
export const executePublishPlan = async (
  plan: PublishPlan,
  options: ExecutePublishPlanOptions = {},
): Promise<PublishReport> => {
  const dryRun = Boolean(options.dryRun);
  const runner = options.runner ?? defaultCommandRunner;
  const baseEnv = options.env ?? resolvePublisherProcessEnv();
  const results: PublishResultEntry[] = [];

  if (!plan.ok) {
    for (const entry of plan.entries) {
      results.push({
        name: entry.name,
        version: entry.version,
        status: entry.action === PUBLISH_ACTION.INVALID ? PUBLISH_RESULT_STATUS.FAILED : PUBLISH_RESULT_STATUS.SKIPPED,
        registryUrl: plan.registry.registryUrl,
        reason: entry.reason,
      });
    }
    return Object.freeze({
      ok: false,
      dryRun,
      registryUrl: plan.registry.registryUrl,
      results,
    });
  }

  const hasAuthToken = Boolean(baseEnv[plan.registry.authTokenEnv]?.trim());
  const needsNpmrc = hasAuthToken || plan.entries.some((e) => e.action === PUBLISH_ACTION.PUBLISH && !shouldEmitProvenanceForEntry(plan.registry, e.provenance, dryRun));
  const tmpDir = needsNpmrc ? await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-npm-publish-')) : null;
  const npmrcPath = tmpDir ? path.join(tmpDir, '.npmrc') : null;
  if (npmrcPath) await fs.writeFile(npmrcPath, renderNpmrc(plan.registry), 'utf8');

  let allOk = true;
  try {
    for (const entry of plan.entries) {
      if (entry.action === PUBLISH_ACTION.SKIP_EXISTING) {
        results.push({
          name: entry.name,
          version: entry.version,
          status: PUBLISH_RESULT_STATUS.SKIPPED,
          registryUrl: plan.registry.registryUrl,
          reason: entry.reason,
        });
        continue;
      }

      const args = [
        'publish',
        '--registry',
        plan.registry.registryUrl,
        '--tag',
        entry.distTag ?? plan.registry.tag,
        '--access',
        plan.registry.access,
      ];

      const emitProvenance = shouldEmitProvenanceForEntry(plan.registry, entry.provenance, dryRun);
      if (npmrcPath && (hasAuthToken || !emitProvenance)) args.push('--userconfig', npmrcPath);
      if (emitProvenance) args.push('--provenance');
      if (dryRun) args.push('--dry-run');

      const staged = await stageManifestWithoutSourceCondition(entry.dir, entry.effectiveVersion);
      let execRes: CommandRunnerResult;

      try {
        execRes = await runner('npm', args, {
          cwd: entry.dir,
          env: baseEnv,
        });
      } finally {
        await staged.restore();
      }

      if (!execRes.ok) {
        const combinedOutput = `${execRes.stderr}\n${execRes.stdout}`;
        if (/cannot publish over the previously published versions|EPUBLISHCONFLICT/i.test(combinedOutput)) {
          results.push({
            name: entry.name,
            version: entry.version,
            status: PUBLISH_RESULT_STATUS.SKIPPED,
            registryUrl: plan.registry.registryUrl,
            reason: `${entry.name}@${entry.version} already exists on write master (CDN read lag)`,
          });
          continue;
        }

        allOk = false;
        results.push({
          name: entry.name,
          version: entry.version,
          status: PUBLISH_RESULT_STATUS.FAILED,
          registryUrl: plan.registry.registryUrl,
          reason: execRes.stderr.trim() || `npm publish exited with code ${execRes.code}`,
        });
        break;
      }

      results.push({
        name: entry.name,
        version: entry.version,
        status: dryRun ? PUBLISH_RESULT_STATUS.DRY_RUN : PUBLISH_RESULT_STATUS.PUBLISHED,
        registryUrl: plan.registry.registryUrl,
      });
    }
  } finally {
    if (tmpDir) {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  }

  return Object.freeze({
    ok: allOk,
    dryRun,
    registryUrl: plan.registry.registryUrl,
    results,
  });
};
