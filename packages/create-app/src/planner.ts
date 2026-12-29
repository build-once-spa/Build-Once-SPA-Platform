import { resolveScaffoldOptions } from '#create-app/presets';
import { buildBundlerFiles } from '#create-app/templates/bundlerFiles';
import { buildCommonFiles } from '#create-app/templates/commonFiles';
import { buildReactFiles } from '#create-app/templates/reactFiles';
import { buildVueFiles } from '#create-app/templates/vueFiles';
import { buildZeroDepFiles } from '#create-app/templates/zeroDepFiles';
import type { PlannedFile, ScaffoldOptions, ScaffoldPlan } from '#create-app/types';

/**
 * Pure, zero-side-effect scaffold planner.
 * Returns a deterministically sorted list of files for the given options.
 */
export const planScaffold = (options: ScaffoldOptions): ScaffoldPlan => {
  const config = resolveScaffoldOptions(options);
  const frameworkFiles =
    config.framework === 'react'
      ? buildReactFiles(config)
      : config.framework === 'vue'
        ? buildVueFiles(config)
        : buildZeroDepFiles(config);

  const combined: PlannedFile[] = [
    ...buildCommonFiles(config),
    ...buildBundlerFiles(config),
    ...frameworkFiles,
  ];

  const uniqueMap = new Map<string, PlannedFile>();
  for (const file of combined) {
    uniqueMap.set(file.path, file);
  }

  const files = [...uniqueMap.values()].sort((a, b) => a.path.localeCompare(b.path));
  return { config, files };
};
