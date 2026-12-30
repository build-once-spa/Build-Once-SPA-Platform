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

export type WrittenFixtureFiles = {
  readonly combinedPath: string;
  readonly workloadPath: string;
  readonly prNamespacePath: string;
  readonly bundle: EmittedFixtureBundle;
};

export type CiCommandRequest = {
  readonly command: string;
  readonly args: readonly string[];
  readonly stdin?: string;
  readonly cwd?: string;
};

export type CiCommandResult = {
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
};

export type CiCommandRunner = (request: CiCommandRequest) => Promise<CiCommandResult>;

export type KubeconformRunnerOptions = {
  readonly manifestPath: string;
  readonly runner?: CiCommandRunner;
  readonly kubernetesVersion?: string;
  readonly schemaLocations?: readonly string[];
  readonly strict?: boolean;
  readonly ignoreMissingSchemas?: boolean;
  readonly summary?: boolean;
};

export type KubeconformValidationResult = {
  readonly valid: boolean;
  readonly exitCode: number;
  readonly command: string;
  readonly args: readonly string[];
  readonly stdout: string;
  readonly stderr: string;
  readonly schemaLocations: readonly string[];
};

export type DiagnosticCollectionOptions = {
  readonly namespace: string;
  readonly runner?: CiCommandRunner;
  readonly context?: string;
  readonly now?: Date | string;
};

export type DiagnosticSection = {
  readonly title: string;
  readonly command: string;
  readonly exitCode: number;
  readonly output: string;
};

export type K8sFailureDiagnostics = {
  readonly namespace: string;
  readonly collectedAt: string;
  readonly sections: readonly DiagnosticSection[];
  readonly formatted: string;
};
