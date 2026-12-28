import type { loadGovernanceConfig } from '@build-once-spa/governance/config';
import type { ContextBundleSectionConfig, ManifestLoader } from '../context/types.ts';

/** Exit codes emitted by `build-once-agentic context compose`. */
export type ComposeExitCode = 0 | 1 | 2;

/** Machine-readable failure codes for `composeContext`. */
export type ComposeErrorCode =
  | 'config-error'
  | 'source-missing'
  | 'unsafe-output'
  | 'self-check-failed'
  | 'resolution-failed';

/** Classification of a source artifact embedded verbatim in a composed output. */
export type ComposeSourceKind = 'core' | 'module' | 'environment' | 'registry' | 'section-file';

/** Declarative `aiContext.compose` configuration contract (`build-once-spa.config.*`). */
export interface AiContextComposeConfig {
  readonly output?: string;
  readonly manifest?: string;
  readonly header?: string;
  readonly title?: string;
  readonly sections?: readonly ContextBundleSectionConfig[];
  readonly resolveRegistryRules?: boolean;
  readonly resolveRfcManifest?: boolean;
  readonly includeEnvFacts?: boolean;
  readonly defaultOutDir?: string;
}

/** Fully resolved `aiContext.compose` settings after applying defaults and CLI precedence. */
export interface ResolvedAiContextComposeConfig {
  readonly output: string;
  readonly manifest: string;
  readonly header: string;
  readonly title: string;
  readonly sections: readonly ContextBundleSectionConfig[];
  readonly resolveRegistryRules: boolean;
  readonly resolveRfcManifest: boolean;
  readonly includeEnvFacts: boolean;
  readonly outputConfiguredExplicitly: boolean;
}

/** One embedded verbatim source entry recorded in the compose manifest. */
export interface ComposeSourceRecord {
  readonly path: string;
  readonly bytes: number;
  readonly sha256: string;
  readonly kind: ComposeSourceKind;
}

/** One resolved registry rule or RFC manifest rule/alias included in composed output. */
export interface ComposeResolvedRuleEntry {
  readonly id: string;
  readonly canonicalId: string;
  readonly source: 'registry' | 'manifest';
  readonly kind: 'registry-rule' | 'rfc-active' | 'rfc-alias';
  readonly scope?: string;
  readonly tier?: string;
  readonly title: string;
  readonly text: string;
  readonly location: string;
  readonly warning?: string;
}

/** Deterministic JSON manifest emitted alongside the composed Markdown artifact. */
export interface ComposeManifest {
  readonly schemaVersion: '1.0';
  readonly title: string;
  readonly outputPath: string;
  readonly manifestPath: string;
  readonly outputBytes: number;
  readonly outputSha256: string;
  readonly sources: readonly ComposeSourceRecord[];
  readonly counts: {
    readonly sources: number;
    readonly registryRules: number;
    readonly rfcActiveRules: number;
    readonly rfcAliases: number;
    readonly resolvedTotal: number;
  };
  readonly gateEvidence: {
    readonly selfCheckPassed: boolean;
    readonly privacyScanPassed: boolean;
    readonly missingSources: readonly string[];
    readonly hashMismatches: readonly string[];
    readonly shortResolutions: readonly string[];
  };
}

/** Fail-closed verification report produced by `verifyComposedOutput`. */
export interface ComposeVerifyResult {
  readonly ok: boolean;
  readonly exitCode: ComposeExitCode;
  readonly missingSources: readonly string[];
  readonly hashMismatches: readonly string[];
  readonly shortResolutions: readonly string[];
  readonly unsafeFindings: readonly string[];
  readonly summary: string;
}

/** Programmatic input accepted by `composeContext`. */
export interface ComposeContextInput {
  readonly rootDir: string;
  readonly configPath?: string;
  readonly out?: string;
  readonly manifest?: string;
  readonly dryRun?: boolean;
  readonly composeOverride?: AiContextComposeConfig;
  readonly loadGovernanceConfig?: typeof loadGovernanceConfig;
  readonly loadManifest?: ManifestLoader;
}

/** Result returned by `composeContext` with deterministic manifest, markdown, and verification evidence. */
export interface ComposeContextResult {
  readonly ok: boolean;
  readonly exitCode: ComposeExitCode;
  readonly statusCode: number;
  readonly message: string;
  readonly errorCode?: ComposeErrorCode;
  readonly outputPath: string;
  readonly manifestPath: string;
  readonly written: boolean;
  readonly dryRun: boolean;
  readonly markdown: string;
  readonly manifest: ComposeManifest;
  readonly verification: ComposeVerifyResult;
}
