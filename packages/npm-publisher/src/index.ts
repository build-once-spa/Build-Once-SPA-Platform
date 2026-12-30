export type {
  ProvenanceMode, NpmRegistryConfig, CreateRegistryConfigOptions, PackageManifestLike, DiscoveredPackage,
  PublishAction, PublishPlanEntry, PublishPlan, CommandRunnerResult, CommandRunner, FetchLike, PublishResultEntry,
  PublishReport, ConsumerDependencySyncReport,
} from './types.ts';
export {
  DEFAULT_NPM_REGISTRY_URL,
  checkPackageVersionExists,
  createRegistryConfig,
  normalizeRegistryUrl,
  normalizeScope,
  renderNpmrc,
} from './registryConfig.ts';
export {
  parseProvenanceMode,
  resolveEntryProvenance,
  resolveRegistryProvenance,
  shouldEmitProvenanceForEntry,
} from './provenancePolicy.ts';
export {
  discoverPublishablePackages,
  topologicalSortPackages,
} from './packageGraph.ts';
export { validatePackageForPublish, type ValidatePackageOptions } from './packageValidation.ts';
export {
  lintPackageExportMap,
} from './boundaryLint/exportMapLint.ts';
export {
  DEFAULT_NPM_PACK_CACHE_DIR,
  auditPackageTarball,
} from './boundaryLint/tarballAudit.ts';
export {
  SOURCE_CONDITION_KEY,
  stageManifestWithoutSourceCondition,
  stripSourceConditionFromManifest,
} from './boundaryLint/sourceConditionStripper.ts';
export {
  BOUNDARY_LINT_SCHEMA_VERSION,
  runWorkspaceBoundaryLint,
} from './boundaryLint/runBoundaryLint.ts';
export type {
  BoundaryLintOptions,
  BoundaryLintSchemaVersion,
  ExportMapLintOptions,
  ExportMapLintResult,
  StagedManifestHandle,
  TarballAuditOptions,
  TarballAuditResult,
  TarballLeak,
  WorkspaceBoundaryLintReport,
} from './boundaryLint/types.ts';
export {
  buildPublishPlan,
  rewriteFileDepsForPublish,
  type BuildPublishPlanOptions,
} from './publishPlanner.ts';
export {
  defaultCommandRunner,
  executePublishPlan,
  type ExecutePublishPlanOptions,
} from './publishExecutor.ts';
export {
  syncConsumerPackageDependencies,
  type SyncConsumerDependenciesOptions,
} from './consumerIntegration.ts';
export {
  dispatchPublishCliCommand,
  type PublishCliResponse,
} from './cli.ts';
export type {
  PrereleaseChannelSuffix,
  PublishChannel,
  PublishPolicyErrorCode,
  PublishPolicyProfileInput,
  PublishProfileMode,
  ResolvedPublishPolicyProfile,
  SignaturePolicyMode,
} from './policy/types.ts';
export {
  PUBLISH_POLICY_SCHEMA_VERSION,
  PublishPolicyError,
  formatChannelVersion,
  resolvePublishPolicyProfile,
} from './policy/profile.ts';
export {
  compareSemver,
  evaluateLatestTagProtection,
  validateEntryAgainstPolicy,
} from './policy/evaluator.ts';
export {
  API_SURFACE_SCHEMA_VERSION,
  ApiSurfaceError,
} from './apiSurface/errors.ts';
export type {
  ApiChangeItem,
  ApiChangeKind,
  ApiExportEntry,
  ApiExportKind,
  ApiMemberSnapshot,
  ApiParameterSnapshot,
  ApiSurfaceCliResponse,
  ApiSurfaceDiffReport,
  ApiSurfaceErrorCode,
  ApiSurfaceSnapshot,
  DeprecationNotice,
  SemverBump,
  SemverComplianceOptions,
  SemverComplianceResult,
} from './apiSurface/types.ts';
export {
  extractApiSurface,
  type ExtractApiSurfaceOptions,
} from './apiSurface/extractApiSurface.ts';
export { diffApiSurface } from './apiSurface/diffApiSurface.ts';
export {
  classifyVersionBump,
  evaluateSemverCompliance,
} from './apiSurface/evaluateSemverCompliance.ts';
