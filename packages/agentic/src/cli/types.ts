import type { loadGovernanceConfig } from '@build-once-spa/governance/config';
import type { HandoffProbe, ManifestLoader } from '@build-once-spa/governance/context';
import type { SemanticReviewerPort } from '../semanticReview/types.ts';
import type { GhCommandRunner } from '../watch/types.ts';

/** Parsed CLI flags map mapping `--flag` names to string values or boolean presence. */
export type AgenticCliFlags = Record<string, string | boolean>;

/** Injectable domain service table passed into `build-once-agentic` CLI controllers. */
export interface AgenticCliServices {
  readonly loadGovernanceConfig: typeof loadGovernanceConfig;
  readonly contextManifestLoader?: ManifestLoader;
  readonly handoffProbe?: HandoffProbe;
  readonly now?: () => Date;
  readonly ghRunner?: GhCommandRunner;
  readonly semanticReviewer?: SemanticReviewerPort;
}

/** Options for building a structured CLI response envelope. */
export interface CliEnvelopeOptions<T = unknown> {
  readonly statusCode: number;
  readonly ok: boolean;
  readonly type: string;
  readonly message: string;
  readonly exitCode?: number;
  readonly rawText?: string;
  readonly cause?: string;
  readonly data?: T;
}

/** Structured JSON payload emitted inside every agentic CLI response envelope. */
export interface AgenticCliResponseBody<T = unknown> {
  readonly code: number;
  readonly type: string;
  readonly message: string;
  readonly cause?: string;
  readonly data?: T;
}

/** Uniform CLI execution result separating status, raw output, exit code, and structured data. */
export interface AgenticCliResponse<T = unknown> {
  readonly statusCode: number;
  readonly ok: boolean;
  readonly rawText?: string;
  readonly exitCode?: number;
  readonly body: AgenticCliResponseBody<T>;
}

/** Dispatched agentic CLI command event carrying parsed flags and injected services. */
export interface AgenticCliEvent {
  readonly command: string;
  readonly flags: AgenticCliFlags;
  readonly args?: readonly string[];
  readonly rawArgs?: readonly string[];
  readonly cwd: string;
  readonly services: AgenticCliServices;
}
