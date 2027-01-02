import fs from 'node:fs';
import path from 'node:path';
import { scanAbsolutePaths, scanHandTypedPins, scanSecrets } from '@build-once-spa/governance/context';
import type { WorkspaceByteMetrics, WorkspaceValidationFinding } from './types.ts';

const WORKSTATION_RE = /(?:\/Users\/[A-Za-z0-9._-]+|\/home\/[A-Za-z0-9._-]+|[A-Za-z]:\\Users\\|sidecar:\/\/)/;
const LINK_RE = /(?<!!)\[[^\]]+\]\(([^)]+)\)/g;

/** Scans generated workspace markdown for workstation paths, secrets, hand-typed pins, and broken links. */
export const checkWorkspaceOutputSafety = (
  label: string,
  content: string,
  baseDir: string,
  virtualPaths: ReadonlySet<string>,
  verifyOnDisk: boolean,
  out: WorkspaceValidationFinding[],
): void => {
  for (const f of scanAbsolutePaths(label, content)) {
    out.push({
      code: 'workstation-path',
      severity: 'error',
      file: label,
      message: f.message,
    });
  }
  if (WORKSTATION_RE.test(content)) {
    out.push({
      code: 'workstation-path',
      severity: 'error',
      file: label,
      message: `Workstation or forbidden scheme path detected in ${label}.`,
    });
  }

  for (const f of scanSecrets(label, content)) {
    out.push({
      code: 'unsafe-secret',
      severity: 'error',
      file: label,
      message: f.message,
    });
  }
  for (const f of scanHandTypedPins(label, content)) {
    out.push({
      code: 'hand-typed-pin',
      severity: 'error',
      file: label,
      message: f.message,
    });
  }

  for (const match of content.matchAll(LINK_RE)) {
    const rawTarget = (match[1] ?? '').trim();
    const targetFile = (rawTarget.split('#')[0] ?? '').split('?')[0] ?? '';
    if (!targetFile || /\s/.test(targetFile) || /^https?:\/\//i.test(targetFile)) continue;

    const resolved = path.resolve(baseDir, targetFile);
    if (!virtualPaths.has(resolved) && verifyOnDisk && !fs.existsSync(resolved)) {
      out.push({
        code: 'broken-relative-link',
        severity: 'error',
        file: label,
        message: `Broken relative link "${rawTarget}" in ${label}.`,
      });
    }
  }
};

/** Validates generated workspace markdown byte counts against L0 and module budgets. */
export const checkWorkspaceBudgets = (metrics: WorkspaceByteMetrics, out: WorkspaceValidationFinding[]): void => {
  if (metrics.coreBytes > metrics.maxL0Bytes) {
    out.push({
      code: 'budget-exceeded',
      severity: 'error',
      file: 'core.md',
      message: `Workspace core.md is ${metrics.coreBytes} bytes, over ${metrics.maxL0Bytes}.`,
    });
  }
  if (metrics.repoMapBytes > metrics.maxModuleBytes) {
    out.push({
      code: 'budget-exceeded',
      severity: 'error',
      file: 'modules/repo-map-full.md',
      message: `repo-map-full.md is ${metrics.repoMapBytes} bytes, over ${metrics.maxModuleBytes}.`,
    });
  }
  if (metrics.toolchainBytes > metrics.maxModuleBytes) {
    out.push({
      code: 'budget-exceeded',
      severity: 'error',
      file: 'modules/toolchain-verification.md',
      message: `toolchain-verification.md is ${metrics.toolchainBytes} bytes, over ${metrics.maxModuleBytes}.`,
    });
  }
};
