export { ComposeConfigError, DEFAULT_AI_CONTEXT_COMPOSE_CONFIG, readRawComposeConfig, resolveComposeConfig } from './composeConfig.ts';
export { COMPOSE_ERROR_REGISTRY, type ComposeErrorDescriptor } from './composeErrorRegistry.ts';
export { composeContext, sanitizeWorkstationPaths } from './composeContext.ts';
export { renderComposedMarkdown, type CollectedComposeSource } from './composeRender.ts';
export { resolveComposeRulesInProcess, type ComposeResolutionOutcome } from './composeRules.ts';
export { formatComposeSummary, parseVerbatimBlocks, verifyComposedOutput, type ParsedVerbatimBlock } from './composeVerify.ts';
export type {
  AiContextComposeConfig,
  ComposeContextInput,
  ComposeContextResult,
  ComposeErrorCode,
  ComposeExitCode,
  ComposeManifest,
  ComposeResolvedRuleEntry,
  ComposeSourceKind,
  ComposeSourceRecord,
  ComposeVerifyResult,
  ResolvedAiContextComposeConfig,
} from './types.ts';
