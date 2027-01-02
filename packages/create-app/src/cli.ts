import path from 'node:path';
import { parseCliArgs } from '#create-app/cliParser';
import { formatHelpText, promptFrameworkIfTty } from '#create-app/cliPrompt';
import { checkScaffoldSync, runNpmInstall, writeScaffold } from '#create-app/fsOperations';
import { planScaffold } from '#create-app/planner';
import { LIVING_TEMPLATE_PRESETS } from '#create-app/presets';
import type { CliContext, CliResponse, LivingTemplatePresetId } from '#create-app/types';

const PACKAGE_VERSION = '0.1.0';

const handleSyncTemplates = async (
  baseDir: string,
  checkOnly: boolean,
  dryRun: boolean,
  json: boolean,
): Promise<CliResponse> => {
  const presetIds = Object.keys(LIVING_TEMPLATE_PRESETS).filter(
    (key): key is LivingTemplatePresetId => key in LIVING_TEMPLATE_PRESETS,
  );
  const results = [];
  let hasDrift = false;

  for (const presetId of presetIds) {
    const targetDir = path.resolve(baseDir, presetId);
    const plan = planScaffold({ preset: presetId });
    if (checkOnly) {
      const syncResult = await checkScaffoldSync(plan, targetDir);
      if (!syncResult.inSync) hasDrift = true;
      results.push(syncResult);
    } else {
      results.push(await writeScaffold(plan, targetDir, dryRun));
    }
  }

  if (checkOnly && hasDrift) {
    return {
      ok: false,
      exitCode: 1,
      body: { message: 'Living template drift detected.', data: { templates: results } },
    };
  }

  return json
    ? { ok: true, exitCode: 0, body: { data: { templates: results } } }
    : {
      ok: true,
      exitCode: 0,
      rawText: `${checkOnly ? 'Verified' : 'Synced'} ${results.length} living templates in ${path.resolve(baseDir)}.`,
    };
};

/** Executes `@build-once-spa/create-app` CLI commands and returns a structured response. */
export const dispatchCliCommand = async (
  argv: readonly string[],
  context: CliContext,
): Promise<CliResponse> => {
  try {
    const parsed = parseCliArgs(argv);
    if (parsed.help) return { ok: true, exitCode: 0, rawText: formatHelpText() };
    if (parsed.version) return { ok: true, exitCode: 0, rawText: PACKAGE_VERSION };

    if (parsed.syncTemplates) {
      const templatesRoot = parsed.targetDir ? path.resolve(context.cwd, parsed.targetDir) : path.resolve(context.cwd, 'templates');
      return handleSyncTemplates(templatesRoot, parsed.checkSync, parsed.dryRun, parsed.json);
    }

    const framework =
      parsed.options.framework ??
      (parsed.options.preset ? undefined : await promptFrameworkIfTty(context));

    const targetDir = path.resolve(context.cwd, parsed.targetDir ?? parsed.options.preset ?? 'build-once-spa-app');
    const appName = parsed.options.appName ?? (parsed.options.preset ? undefined : path.basename(targetDir));

    const plan = planScaffold({
      ...parsed.options,
      ...(framework ? { framework } : {}),
      ...(appName ? { appName } : {}),
    });

    if (parsed.checkSync) {
      const syncResult = await checkScaffoldSync(plan, targetDir);
      return syncResult.inSync
        ? {
          ok: true,
          exitCode: 0,
          ...(parsed.json ? { body: { data: syncResult } } : { rawText: `In sync: ${syncResult.targetDir}` }),
        }
        : {
          ok: false,
          exitCode: 1,
          body: { message: `Drift detected in ${syncResult.targetDir}`, data: syncResult },
        };
    }

    const writeResult = await writeScaffold(plan, targetDir, parsed.dryRun);
    if (!parsed.dryRun && parsed.install) {
      await runNpmInstall(targetDir);
    }

    return parsed.json
      ? { ok: true, exitCode: 0, body: { data: writeResult } }
      : {
        ok: true,
        exitCode: 0,
        rawText: `${parsed.dryRun ? '[dry-run] Would write' : 'Scaffolded'} ${writeResult.writtenFiles.length} files to ${writeResult.targetDir} (${writeResult.config.framework}/${writeResult.config.bundler}).`,
      };
  } catch (error) {
    return {
      ok: false,
      exitCode: 1,
      body: { message: error instanceof Error ? error.message : String(error) },
    };
  }
};
