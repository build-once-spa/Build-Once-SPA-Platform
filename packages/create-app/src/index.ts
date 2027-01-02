export { DEFAULT_CLI_ERROR_MESSAGE } from '@build-once-spa/contracts/cli';
export { dispatchCliCommand } from '#create-app/cli';
export { checkScaffoldSync, writeScaffold } from '#create-app/fsOperations';
export { planScaffold } from '#create-app/planner';

export type {
  AgenticMode,
  CliContext,
  CliResponse,
  DeployTarget,
  DriftEntry,
  GovernanceMode,
  LivingTemplatePresetId,
  PlannedFile,
  ResolvedScaffoldConfig,
  ScaffoldOptions,
  ScaffoldPlan,
  SpaBundler,
  SpaFramework,
  SyncCheckResult,
  WriteScaffoldResult,
} from '#create-app/types';
