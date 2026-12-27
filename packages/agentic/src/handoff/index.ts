export {
  buildMultiToolHandoff,
  computeContextEchoDigest,
  verifyContextEcho,
} from './multiToolHandoff.ts';
export {
  HANDOFF_TOOL_ALIASES,
  HANDOFF_TOOL_SPECS,
  isHandoffToolAlias,
} from './toolSpecs.ts';
export type {
  BlockedHandoffResult,
  ContextEchoVerification,
  GeneratedHandoffResult,
  HandoffToolAlias,
  HandoffToolDescriptor,
  MultiToolHandoffInput,
  MultiToolHandoffResult,
} from './types.ts';
