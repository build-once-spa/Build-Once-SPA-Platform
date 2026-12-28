type GateSchemaVersion = '1.0';

interface ArchitectureWaiver {
  readonly file: string;
  readonly reason: string;
  readonly owner: string;
  readonly ticket: string;
  readonly expiresAt?: string;
}

/** Configuration options for `runArchitectureGate`. */
export interface ArchitectureGateOptions {
  readonly rootDir: string;
  readonly targetSubdir?: string;
  readonly hardMaxLoc?: number;
  readonly gravityWarnLoc?: number;
  readonly orphanFanInThreshold?: number;
  readonly waivers?: readonly ArchitectureWaiver[];
  readonly fileOwners?: Readonly<Record<string, readonly string[]>>;
}

/** Logged waiver entry recorded in `ArchitectureGateReport`. */
export interface LoggedArchitectureWaiver {
  readonly file: string;
  readonly ticket: string;
  readonly owner: string;
  readonly active: boolean;
}

/** Deterministic report returned by `runArchitectureGate`. */
export interface ArchitectureGateReport {
  readonly schemaVersion: GateSchemaVersion;
  readonly ok: boolean;
  readonly exitCode: 0 | 1;
  readonly cycleCount: number;
  readonly oversizedFiles: readonly string[];
  readonly orphanFiles: readonly string[];
  readonly loggedWaivers: readonly LoggedArchitectureWaiver[];
  readonly violations: readonly string[];
  readonly warnings: readonly string[];
}

/** Changed file entry supplied directly or parsed from a unified git diff. */
export interface ChangedLineAddition {
  readonly file: string;
  readonly line: number;
  readonly text: string;
  readonly prevText?: string;
}

/** Options controlling `evaluateChangedLinesTypeGate`. */
export interface ChangedLinesTypeGateOptions {
  readonly diffText?: string;
  readonly additions?: readonly ChangedLineAddition[];
  readonly changedFiles?: readonly string[];
  readonly existingTestFiles?: readonly string[];
  readonly fileContents?: Readonly<Record<string, string>>;
  readonly minTestCoupledRatio?: number;
}

/** Deterministic report emitted by `evaluateChangedLinesTypeGate`. */
export interface ChangedLinesTypeGateReport {
  readonly schemaVersion: GateSchemaVersion;
  readonly ok: boolean;
  readonly exitCode: 0 | 1;
  readonly checkedFiles: readonly string[];
  readonly testCoupledRatio: number;
  readonly violations: readonly string[];
}
