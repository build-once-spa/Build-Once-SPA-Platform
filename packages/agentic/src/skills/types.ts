/** Metadata describing one universal bundled skill inside `@build-once-spa/agentic`. */
export interface BundledSkillEntry {
  readonly name: string;
  readonly description: string;
  readonly entry: string;
  readonly scripts?: readonly string[];
}

/** Manifest describing the bundled universal skills catalog (`skills/manifest.json`). */
export interface BundledSkillsManifest {
  readonly schemaVersion: string;
  readonly version: string;
  readonly name: string;
  readonly skills: readonly BundledSkillEntry[];
}

/** Options for installing or drift-checking bundled skills against a target skills directory. */
export interface InstallBundledSkillsOptions {
  readonly targetDir: string;
  readonly skills?: readonly string[];
  readonly dryRun?: boolean;
  readonly check?: boolean;
}

/** Deterministic summary returned after installing or checking bundled skills. */
export interface InstallBundledSkillsReport {
  readonly ok: boolean;
  readonly targetDir: string;
  readonly installed: readonly string[];
  readonly upToDate: readonly string[];
  readonly drifted: readonly string[];
}
