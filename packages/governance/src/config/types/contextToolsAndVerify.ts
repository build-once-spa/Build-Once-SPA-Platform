/** Source mapping for one portable context bundle section (`context bundle`). */
export interface ContextBundleSectionConfig {
  readonly kind: 'file' | 'directory' | 'skills';
  readonly path: string;
  readonly heading?: string;
  readonly headingTemplate?: string;
  readonly recursive?: boolean;
  readonly extensions?: readonly string[];
  readonly stripFrontMatter?: boolean;
}

/** Optional portable context bundle generation settings. */
export interface AiContextBundleConfig {
  readonly output?: string;
  readonly header?: string;
  readonly title?: string;
  readonly sections: readonly ContextBundleSectionConfig[];
}

/** One ignored file pair for the duplicate-content gate. */
export interface ContextDuplicateIgnorePair {
  readonly a: string;
  readonly b: string;
}

/** Optional duplicate-content gate settings. */
export interface AiContextDuplicatesConfig {
  readonly roots: readonly string[];
  readonly extensions?: readonly string[];
  readonly minWords?: number;
  readonly jaccardThreshold?: number;
  readonly ignorePairs?: readonly ContextDuplicateIgnorePair[];
  readonly followSymlinks?: boolean;
}

/** One archive document checked for lossless coverage. */
export interface ContextCoverageArchiveConfig {
  readonly name: string;
  readonly file: string;
  readonly coreFile?: string;
  readonly catalogFile?: string;
}

/** Optional TASKS heading coverage settings. */
export interface ContextCoverageTasksConfig {
  readonly file: string;
  readonly headingsFile: string;
}

/** Optional provenance-row coverage settings. */
export interface ContextCoverageProvenanceConfig {
  readonly file: string;
  readonly externalPrefixes?: readonly string[];
  readonly externalRoot?: string;
}

/** Optional archive/coverage verification settings (`context check-coverage`). */
export interface AiContextCoverageConfig {
  readonly sourceDirs: readonly string[];
  readonly sourceExtensions?: readonly string[];
  readonly archives: readonly ContextCoverageArchiveConfig[];
  readonly equivalencePath?: string;
  readonly tasks?: ContextCoverageTasksConfig;
  readonly provenance?: ContextCoverageProvenanceConfig;
}

/** Resolved archive/coverage verification settings. */
export interface ResolvedContextCoverageConfig {
  readonly sourceDirs: readonly string[];
  readonly sourceExtensions: readonly string[];
  readonly archives: readonly ContextCoverageArchiveConfig[];
  readonly equivalencePath?: string;
  readonly tasks?: ContextCoverageTasksConfig;
  readonly provenance?: {
    readonly file: string;
    readonly externalPrefixes: readonly string[];
    readonly externalRoot?: string;
  };
}

/** Git hook validation settings. */
export interface ContextGitHooksConfig {
  readonly hooksPath: string;
  readonly files: readonly string[];
}

/** One agent-hook target contract to verify. */
export interface ContextAgentHookTargetConfig {
  readonly harness: string;
  readonly specFile: string;
  readonly scriptRoot?: string;
  readonly expectedNames: readonly string[];
  readonly requiredMatcher?: string;
  readonly requiredType?: string;
  readonly scriptPaths?: Readonly<Record<string, string>>;
}

/** Optional git + agent hook validation settings (`context check-hooks`). */
export interface AiContextHooksConfig {
  readonly git?: ContextGitHooksConfig;
  readonly agents?: readonly ContextAgentHookTargetConfig[];
}

/** Resolved agent-hook target contract. */
export interface ResolvedContextAgentHookTargetConfig {
  readonly harness: string;
  readonly specFile: string;
  readonly scriptRoot: string;
  readonly expectedNames: readonly string[];
  readonly requiredMatcher?: string;
  readonly requiredType?: string;
  readonly scriptPaths: Readonly<Record<string, string>>;
}

/** Resolved hook/agent-hook verification settings. */
export interface ResolvedContextHooksConfig {
  readonly git: ContextGitHooksConfig | null;
  readonly agents: readonly ResolvedContextAgentHookTargetConfig[];
}
