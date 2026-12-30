/** Options for building a deterministic CI smoke `WorkloadSpec` and PR namespace fixture. */
export type FixtureWorkloadOptions = {
  readonly workloadName?: string;
  readonly namespace?: string;
  readonly image?: string;
  readonly prNumber?: number;
  readonly slug?: string;
  readonly ttlSeconds?: number;
  readonly now?: string;
  readonly gatewayName?: string;
  readonly gatewayNamespace?: string;
  readonly host?: string;
};

/** Compiled YAML strings and metadata emitted for CI schema and `kind` E2E verification. */
export type EmittedFixtureBundle = {
  readonly workloadManifestsYaml: string;
  readonly prNamespaceYaml: string;
  readonly combinedYaml: string;
  readonly resourceCount: number;
  readonly kinds: readonly string[];
  readonly workloadName: string;
  readonly namespace: string;
  readonly prNamespaceName: string;
};

/** File paths and bundle metadata produced by writing CI fixtures to disk. */
export type WrittenFixtureFiles = {
  readonly combinedPath: string;
  readonly workloadPath: string;
  readonly prNamespacePath: string;
  readonly bundle: EmittedFixtureBundle;
};

/** Command invocation descriptor passed to an injectable `CiCommandRunner`. */
export type CiCommandRequest = {
  readonly command: string;
  readonly args: readonly string[];
  readonly stdin?: string;
  readonly cwd?: string;
};

/** Captured exit code and output streams returned by a `CiCommandRunner`. */
export type CiCommandResult = {
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
};

/** Injectable command execution port for `kubeconform` and `kubectl` CI runners. */
export type CiCommandRunner = (request: CiCommandRequest) => Promise<CiCommandResult>;

/** Configuration options for running strict `kubeconform` schema validation. */
export type KubeconformRunnerOptions = {
  readonly manifestPath: string;
  readonly runner?: CiCommandRunner;
  readonly kubernetesVersion?: string;
  readonly schemaLocations?: readonly string[];
  readonly strict?: boolean;
  readonly ignoreMissingSchemas?: boolean;
  readonly summary?: boolean;
};

/** Structured validation outcome returned by `runKubeconform`. */
export type KubeconformValidationResult = {
  readonly valid: boolean;
  readonly exitCode: number;
  readonly command: string;
  readonly args: readonly string[];
  readonly stdout: string;
  readonly stderr: string;
  readonly schemaLocations: readonly string[];
};

/** Options for collecting `kubectl` failure diagnostics in an E2E namespace. */
export type DiagnosticCollectionOptions = {
  readonly namespace: string;
  readonly runner?: CiCommandRunner;
  readonly context?: string;
  readonly now?: Date | string;
};

/** Single `kubectl` diagnostic probe output section. */
export type DiagnosticSection = {
  readonly title: string;
  readonly command: string;
  readonly exitCode: number;
  readonly output: string;
};

/** Aggregated Kubernetes E2E failure diagnostic report and formatted log output. */
export type K8sFailureDiagnostics = {
  readonly namespace: string;
  readonly collectedAt: string;
  readonly sections: readonly DiagnosticSection[];
  readonly formatted: string;
};
