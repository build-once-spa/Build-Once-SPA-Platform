import fs from 'node:fs';
import path from 'node:path';
import type {
  AiContextWorkspaceConfig,
  NormalizedWorkspaceConfig,
  WorkspaceByteMetrics,
  WorkspaceGenerateOptions,
  WorkspaceGenerationResult,
  WorkspaceValidationFinding,
} from './types.ts';
import {
  renderWorkspaceCoreMd,
  renderWorkspaceRepoMapMd,
  renderWorkspaceToolchainMd,
} from './workspaceRenderers.ts';
import { checkWorkspaceBudgets, checkWorkspaceOutputSafety } from './workspaceSafetyChecks.ts';
import { validateWorkspaceConfig } from './workspaceSchema.ts';

/** Deterministically generates workspace `core.md`, `repo-map-full.md`, and `toolchain-verification.md` with strict budget and safety checks. */
export const generateWorkspaceContext = (
  input: AiContextWorkspaceConfig,
  options: WorkspaceGenerateOptions = {},
): WorkspaceGenerationResult => {
  const validated = validateWorkspaceConfig(input);
  const findings: WorkspaceValidationFinding[] = [...validated.findings];
  const rootDir = path.resolve(options.rootDir ?? '/workspace-virtual-root');
  const outputDir = options.outputDir ? path.resolve(rootDir, options.outputDir) : path.join(rootDir, '.ai');
  const modulesDir = path.join(outputDir, 'modules');

  if (!validated.config) {
    const fallbackConfig: NormalizedWorkspaceConfig = {
      name: '',
      description: '',
      maxL0Bytes: 8_192,
      maxModuleBytes: 12_288,
      repos: [],
      rules: [],
      extraCoreBullets: [],
      relativeLinks: [],
      toolchain: {
        nodeVersion: '>=22.18',
        packageManager: 'npm',
        verifyAllCommand: '',
        extraCommands: [],
        gates: [],
      },
    };
    return {
      ok: false,
      config: fallbackConfig,
      files: {
        coreMd: '',
        repoMapFullMd: '',
        toolchainVerificationMd: '',
      },
      metrics: {
        coreBytes: 0,
        maxL0Bytes: 8_192,
        repoMapBytes: 0,
        toolchainBytes: 0,
        maxModuleBytes: 12_288,
      },
      findings,
    };
  }

  const config = validated.config;
  const files = {
    coreMd: renderWorkspaceCoreMd(config, outputDir, rootDir),
    repoMapFullMd: renderWorkspaceRepoMapMd(config, modulesDir, rootDir),
    toolchainVerificationMd: renderWorkspaceToolchainMd(config),
  };

  const metrics: WorkspaceByteMetrics = {
    coreBytes: Buffer.byteLength(files.coreMd, 'utf8'),
    maxL0Bytes: config.maxL0Bytes,
    repoMapBytes: Buffer.byteLength(files.repoMapFullMd, 'utf8'),
    toolchainBytes: Buffer.byteLength(files.toolchainVerificationMd, 'utf8'),
    maxModuleBytes: config.maxModuleBytes,
  };
  checkWorkspaceBudgets(metrics, findings);

  const virtualPaths = new Set([
    path.join(outputDir, 'core.md'),
    path.join(modulesDir, 'repo-map-full.md'),
    path.join(modulesDir, 'toolchain-verification.md'),
  ]);
  const verifyDisk = Boolean(options.verifyRelativeLinksOnDisk && options.rootDir);

  checkWorkspaceOutputSafety('core.md', files.coreMd, outputDir, virtualPaths, verifyDisk, findings);
  checkWorkspaceOutputSafety('modules/repo-map-full.md', files.repoMapFullMd, modulesDir, virtualPaths, verifyDisk, findings);
  checkWorkspaceOutputSafety('modules/toolchain-verification.md', files.toolchainVerificationMd, modulesDir, virtualPaths, verifyDisk, findings);

  const ok = findings.every((f) => f.severity !== 'error');
  if (ok && options.write) {
    fs.mkdirSync(modulesDir, { recursive: true });
    fs.writeFileSync(path.join(outputDir, 'core.md'), files.coreMd, 'utf8');
    fs.writeFileSync(path.join(modulesDir, 'repo-map-full.md'), files.repoMapFullMd, 'utf8');
    fs.writeFileSync(path.join(modulesDir, 'toolchain-verification.md'), files.toolchainVerificationMd, 'utf8');
  }

  return {
    ok,
    config,
    files,
    metrics,
    findings,
  };
};

/** Verifies deterministic byte-for-byte workspace generation across consecutive invocations. */
export const checkWorkspaceDeterminism = (
  input: AiContextWorkspaceConfig,
  options: Omit<WorkspaceGenerateOptions, 'write'> = {},
): { readonly ok: boolean; readonly deterministic: boolean; readonly findings: readonly WorkspaceValidationFinding[] } => {
  const first = generateWorkspaceContext(input, options);
  const second = generateWorkspaceContext(input, options);
  const deterministic = first.files.coreMd === second.files.coreMd
    && first.files.repoMapFullMd === second.files.repoMapFullMd
    && first.files.toolchainVerificationMd === second.files.toolchainVerificationMd;
  return { ok: first.ok && deterministic, deterministic, findings: first.findings };
};
