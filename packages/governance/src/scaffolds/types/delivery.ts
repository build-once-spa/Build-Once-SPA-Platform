/** Configuration for generating `.github/workflows/pr-fast-gates.yml` (coalesced PR Policy, PR Tickets, and RFC Gate). */
export interface RepoPrFastGatesScaffoldConfig {
  readonly enabled?: boolean;
  readonly path?: string;
  readonly name?: string;
  readonly configPath?: string;
  readonly nodeVersionFile?: string;
  readonly nodeVersion?: string;
  readonly runInstall?: boolean;
  readonly requireTicket?: boolean;
  readonly includePrPolicy?: boolean;
  readonly includePrDelivery?: boolean;
  readonly deliveryMode?: 'live-verified' | 'merge-terminal';
  readonly includeRfcGate?: boolean;
  readonly rfcRepo?: string;
  readonly rfcRef?: string;
  readonly failUnder?: number;
  readonly warnUnder?: number;
  readonly aiAdvisory?: boolean;
  readonly allFiles?: boolean;
  readonly govCli?: string;
}

/** Configuration for generating `.github/workflows/pr-policy.yml`. */
export interface RepoPrPolicyScaffoldConfig {
  readonly enabled?: boolean;
  readonly path?: string;
  readonly reusableRef?: string;
  readonly configPath?: string;
  readonly nodeVersionFile?: string;
  readonly nodeVersion?: string;
  readonly runInstall?: boolean;
  readonly requireTicket?: boolean;
  readonly govCli?: string;
}

/** Configuration for generating `.github/workflows/rfc-compliance.yml`. */
export interface RepoRfcComplianceScaffoldConfig {
  readonly enabled?: boolean;
  readonly path?: string;
  readonly reusableRef?: string;
  readonly configPath?: string;
  readonly rfcRef?: string;
  readonly govCli?: string;
  readonly allFiles?: boolean;
}

/** Configuration for generating `.github/workflows/publish-packages.yml` via `reusable-npm-publish.yml`. */
export interface RepoNpmPublishScaffoldConfig {
  readonly enabled?: boolean;
  readonly path?: string;
  readonly name?: string;
  readonly reusableRef?: string;
  readonly concurrencyGroup?: string;
  readonly triggerPaths?: readonly string[];
  readonly scope: string;
  readonly packagesDir?: string;
  readonly includeRoot?: boolean;
  readonly buildCommand?: string;
  readonly parallelVerifyScripts?: string;
  readonly verifyCommand?: string;
  readonly publisherCli?: string;
  readonly provenance?: boolean;
  readonly provenanceMode?: 'auto' | 'always' | 'never';
  readonly trackDeliveryTickets?: boolean;
  readonly govCli?: string;
}

/** Firebase Hosting deployment target inside a single-DAG Build-Once delivery workflow. */
export interface RepoBuildOnceFirebaseTarget {
  readonly reusableRef?: string;
  readonly gcpProjectId: string;
  readonly firebaseSiteId: string;
  readonly distDir?: string;
  readonly basePath?: string;
  readonly verifyExpectSelector?: string;
  readonly verifySubpaths?: string;
  readonly verifyIgnoreUrlPattern?: string;
  readonly deployCli?: string;
  readonly govCli?: string;
}

/** Static host deployment target (e.g. GitHub Pages) inside a single-DAG Build-Once delivery workflow. */
export interface RepoBuildOncePagesTarget {
  readonly reusableRef?: string;
  readonly basePath?: string;
  readonly distDir?: string;
  readonly verifyLiveUrl?: string;
  readonly verifyExpectSelector?: string;
  readonly verifyDeepLink?: string;
  readonly verifyIgnoreUrlPattern?: string;
  readonly deployCli?: string;
  readonly govCli?: string;
  readonly postDeployJobName?: string;
  readonly postDeployCommand?: string;
  readonly postDeployVerifyCommand?: string;
}

/** Configuration for generating a unified single-DAG Build-Once delivery workflow. */
export interface RepoBuildOnceDeliveryScaffoldConfig {
  readonly enabled?: boolean;
  readonly path?: string;
  readonly name?: string;
  readonly artifactNamePrefix?: string;
  readonly distDir?: string;
  readonly configPath?: string;
  readonly nodeVersionFile?: string;
  readonly nodeVersion?: string;
  readonly runInstall?: boolean;
  readonly mergeGateRef?: string;
  readonly typecheckCommand?: string;
  readonly lintCommand?: string;
  readonly parallelCheckScripts?: string;
  readonly buildCommand?: string;
  readonly postBuildCommand?: string;
  readonly parallelTestScripts?: string;
  readonly testCommand?: string;
  readonly extraCommand?: string;
  readonly runQualityCheck?: boolean;
  readonly requireTicket?: boolean;
  readonly govCli?: string;
  readonly docsFastPath?: boolean;
  readonly firebase?: RepoBuildOnceFirebaseTarget;
  readonly pages?: RepoBuildOncePagesTarget;
}
