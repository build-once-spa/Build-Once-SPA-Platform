import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import path from 'node:path';
import type {
  UniformLensFinding,
  UniformLensParityOptions,
  UniformLensParityReport,
  UniformLensTargetSnapshot,
} from './types.ts';
import {
  normalizeSemverRange,
  pickMajorityOrFirst,
  readPackageGovernanceInfo,
  readTargetRfcPins,
} from './uniformLensParityHelpers.ts';

const DEFAULT_GOVERNANCE_PACKAGE = '@build-once-spa/governance';
const DEFAULT_CONTEXT_FILES: readonly string[] = Object.freeze(['AGENTS.md', 'GEMINI.md', 'CLAUDE.md']);

const collectTargetFindings = (
  snap: UniformLensTargetSnapshot,
  governancePackageName: string,
  expectedGovernanceVersion: string | null,
  expectedRfcManifestPin: string | null,
): UniformLensFinding[] => {
  const findings: UniformLensFinding[] = [];

  if (expectedGovernanceVersion && snap.governanceVersion && snap.governanceVersion !== expectedGovernanceVersion) {
    findings.push({
      code: 'GOVERNANCE_VERSION_MISMATCH',
      target: snap.name,
      file: PACKAGE_MANIFEST_FILENAME,
      actual: snap.governanceVersion,
      expected: expectedGovernanceVersion,
      message: `${snap.name} pins ${governancePackageName}@${snap.governanceVersion} in package.json; expected uniform cohort ${expectedGovernanceVersion}.`,
    });
  }

  const pinEntries = Object.entries(snap.rfcManifestPins);
  const distinctInTarget = new Set(pinEntries.map(([, pin]) => pin));
  if (distinctInTarget.size > 1 && pinEntries[0]) {
    const [firstFile, firstPin] = pinEntries[0];
    for (const [file, pin] of pinEntries.slice(1)) {
      if (pin !== firstPin) {
        findings.push({
          code: 'INTRA_TARGET_RFC_PIN_DRIFT',
          target: snap.name,
          file,
          actual: pin,
          expected: firstPin,
          message: `${snap.name} ${file} pins RFC manifest ${pin}, drifting from ${firstFile} (${firstPin}).`,
        });
      }
    }
  }

  if (expectedRfcManifestPin) {
    for (const [file, pin] of pinEntries) {
      if (pin !== expectedRfcManifestPin) {
        findings.push({
          code: 'RFC_PIN_MISMATCH',
          target: snap.name,
          file,
          actual: pin,
          expected: expectedRfcManifestPin,
          message: `${snap.name} ${file} pins RFC manifest ${pin}; expected uniform cohort ${expectedRfcManifestPin}.`,
        });
      }
    }
  }

  return findings;
};

/**
 * Verifies that workspace repos/packages pin a uniform governance package cohort
 * and `rfc-pin: manifest=...` version across all inspected targets.
 */
export const checkUniformLensParity = (options: UniformLensParityOptions): UniformLensParityReport => {
  const governancePackageName = options.governancePackageName ?? DEFAULT_GOVERNANCE_PACKAGE;
  const contextFiles = options.contextFiles ?? DEFAULT_CONTEXT_FILES;

  const snapshots: UniformLensTargetSnapshot[] = options.targets.map((target) => {
    const resolvedRoot = path.resolve(target.rootDir);
    const { targetName, governanceVersion } = readPackageGovernanceInfo(resolvedRoot, governancePackageName);
    const rfcManifestPins = readTargetRfcPins(resolvedRoot, contextFiles);
    return {
      name: target.name ?? targetName,
      rootDir: resolvedRoot,
      governanceVersion,
      rfcManifestPins,
    };
  });

  const observedGovVersions = snapshots.map((s) => s.governanceVersion).filter((v): v is string => v !== null);
  const observedPins = snapshots.flatMap((s) => Object.values(s.rfcManifestPins));

  const expectedGovernanceVersion = options.expectedGovernanceVersion
    ? normalizeSemverRange(options.expectedGovernanceVersion)
    : pickMajorityOrFirst(observedGovVersions);
  const expectedRfcManifestPin = options.expectedRfcManifestPin ?? pickMajorityOrFirst(observedPins);

  const findings = snapshots.flatMap((snap) =>
    collectTargetFindings(snap, governancePackageName, expectedGovernanceVersion, expectedRfcManifestPin),
  );

  return {
    ok: findings.length === 0,
    governancePackageName,
    expectedGovernanceVersion,
    expectedRfcManifestPin,
    targets: snapshots,
    findings,
  };
};
