import fs from 'node:fs';
import path from 'node:path';
import { scanAbsolutePaths, scanHandTypedPins, scanSecrets } from '@build-once-spa/governance/context';
import type {
  AiContextWorkspaceConfig,
  NormalizedWorkspaceConfig,
  WorkspaceByteMetrics,
  WorkspaceGenerateOptions,
  WorkspaceGenerationResult,
  WorkspaceValidationFinding,
} from './types.ts';
import { validateWorkspaceConfig } from './workspaceSchema.ts';

const WORKSTATION_RE = /(?:\/Users\/[A-Za-z0-9._-]+|\/home\/[A-Za-z0-9._-]+|[A-Za-z]:\\Users\\|sidecar:\/\/)/;
const LINK_RE = /(?<!!)\[[^\]]+\]\(([^)]+)\)/g;

const toRel = (fromDir: string, rootDir: string, target: string): string => {
  const rel = path.relative(fromDir, path.resolve(rootDir, target)).replace(/\\/g, '/');
  return rel.startsWith('.') ? rel : `./${rel}`;
};

const renderCoreMd = (config: NormalizedWorkspaceConfig, coreDir: string, rootDir: string): string => {
  const repos = config.repos.map((r, i) => `${i + 1}. [${r.name}](${toRel(coreDir, rootDir, r.path)}) (\`${r.id}\`): ${r.role}${(r.dependsOn ?? []).length > 0 ? ` (depends on: ${(r.dependsOn ?? []).join(', ')})` : ''}`);
  const rules = [
    ...config.rules.map((r) => `- \`${r.id}\` (${r.tier}): ${r.summary}${r.module ? ` -> \`${r.module}\`` : ''}${r.anchor ? `#${r.anchor}` : ''}`),
    ...config.extraCoreBullets.map((b) => `- ${b}`),
  ];

  const links = [
    '- [repo-map-full.md](./modules/repo-map-full.md) — Ordered repository topology, dependencies, and docs paths',
    '- [toolchain-verification.md](./modules/toolchain-verification.md) — Toolchain baseline, per-repo commands, and delivery gates',
    ...config.relativeLinks.map((l) => `- [${l.label}](${toRel(coreDir, rootDir, l.target)})`),
  ];

  const sections = [
    `# ${config.name} Workspace`,
    config.description,
    `## Repository Map & Dependency Order\n\n${repos.join('\n')}`,
    ...(rules.length > 0 ? [`## Workspace Rules & Overlays\n\n${rules.join('\n')}`] : []),
    `## On-Demand Workspace Modules\n\n${links.join('\n')}`,
  ];
  return `${sections.join('\n\n')}\n`;
};

const renderRepoMapMd = (config: NormalizedWorkspaceConfig, modulesDir: string, rootDir: string): string => {
  const rows = config.repos.map((repo, idx) => {
    const repoLink = `[${repo.path}](${toRel(modulesDir, rootDir, repo.path)})`;
    const docsCell = repo.docsPath ? `[docs](${toRel(modulesDir, rootDir, repo.docsPath)})` : '—';
    const deps = (repo.dependsOn ?? []).length > 0 ? (repo.dependsOn ?? []).join(', ') : 'none';
    return `| ${idx + 1} | \`${repo.id}\` | ${repoLink} | ${repo.ownerTier ?? 'core'} | ${deps} | \`${repo.verifyCommand ?? '—'}\` | ${docsCell} |`;
  });
  return ['---', `description: Ordered repository topology and dependency map for ${config.name}`, '---', `# ${config.name} Repository Topology`, '', '<!-- rule:WS-REPO-MAP -->', '| Order | ID | Repository | Tier | Depends On | Verify | Docs |', '| :--- | :--- | :--- | :--- | :--- | :--- | :--- |', ...rows, ''].join('\n');
};

const renderToolchainMd = (config: NormalizedWorkspaceConfig): string => {
  const tc = config.toolchain;
  const repoCmds = config.repos.map((r) => `| \`${r.id}\` | \`${r.verifyCommand ?? tc.verifyAllCommand}\` |`);
  const gates = tc.gates.map((g) => `| \`${g.id}\` | ${g.name} | \`${g.stage}\` | ${g.required !== false ? 'yes' : 'no'} | \`${g.command}\` |`);
  const extra = tc.extraCommands.map((c) => `- **${c.label}:** \`${c.command}\``);
  return ['---', `description: Toolchain baseline, verification commands, and gates for ${config.name}`, '---', `# ${config.name} Toolchain & Verification`, '', '<!-- rule:WS-TOOLCHAIN-GATES -->', `- **Node:** ${tc.nodeVersion} · **Package Manager:** ${tc.packageManager}`, `- **Verify All:** \`${tc.verifyAllCommand}\``, ...(extra.length > 0 ? ['', ...extra] : []), '', '## Per-Repository Verification', '', '| Repo ID | Command |', '| :--- | :--- |', ...repoCmds, ...(gates.length > 0 ? ['', '## Gate Overlays', '', '| Gate ID | Name | Stage | Required | Command |', '| :--- | :--- | :--- | :---: | :--- |', ...gates] : []), ''].join('\n');
};

const checkOutputSafety = (label: string, content: string, baseDir: string, virtualPaths: ReadonlySet<string>, verifyOnDisk: boolean, out: WorkspaceValidationFinding[]): void => {
  for (const f of scanAbsolutePaths(label, content)) out.push({ code: 'workstation-path', severity: 'error', file: label, message: f.message });
  if (WORKSTATION_RE.test(content)) out.push({ code: 'workstation-path', severity: 'error', file: label, message: `Workstation or forbidden scheme path detected in ${label}.` });

  for (const f of scanSecrets(label, content)) out.push({ code: 'unsafe-secret', severity: 'error', file: label, message: f.message });
  for (const f of scanHandTypedPins(label, content)) out.push({ code: 'hand-typed-pin', severity: 'error', file: label, message: f.message });

  for (const match of content.matchAll(LINK_RE)) {
    const rawTarget = (match[1] ?? '').trim();
    const targetFile = (rawTarget.split('#')[0] ?? '').split('?')[0] ?? '';
    if (!targetFile || /\s/.test(targetFile) || /^https?:\/\//i.test(targetFile)) continue;

    const resolved = path.resolve(baseDir, targetFile);
    if (!virtualPaths.has(resolved) && verifyOnDisk && !fs.existsSync(resolved)) {
      out.push({ code: 'broken-relative-link', severity: 'error', file: label, message: `Broken relative link "${rawTarget}" in ${label}.` });
    }
  }
};

const checkBudgets = (metrics: WorkspaceByteMetrics, out: WorkspaceValidationFinding[]): void => {
  if (metrics.coreBytes > metrics.maxL0Bytes) out.push({ code: 'budget-exceeded', severity: 'error', file: 'core.md', message: `Workspace core.md is ${metrics.coreBytes} bytes, over ${metrics.maxL0Bytes}.` });
  if (metrics.repoMapBytes > metrics.maxModuleBytes) out.push({ code: 'budget-exceeded', severity: 'error', file: 'modules/repo-map-full.md', message: `repo-map-full.md is ${metrics.repoMapBytes} bytes, over ${metrics.maxModuleBytes}.` });
  if (metrics.toolchainBytes > metrics.maxModuleBytes) out.push({ code: 'budget-exceeded', severity: 'error', file: 'modules/toolchain-verification.md', message: `toolchain-verification.md is ${metrics.toolchainBytes} bytes, over ${metrics.maxModuleBytes}.` });
};

/** Deterministically generates workspace `core.md`, `repo-map-full.md`, and `toolchain-verification.md` with strict budget and safety checks. */
export const generateWorkspaceContext = (input: AiContextWorkspaceConfig, options: WorkspaceGenerateOptions = {}): WorkspaceGenerationResult => {
  const validated = validateWorkspaceConfig(input);
  const findings: WorkspaceValidationFinding[] = [...validated.findings];
  const rootDir = path.resolve(options.rootDir ?? '/workspace-virtual-root');
  const outputDir = options.outputDir ? path.resolve(rootDir, options.outputDir) : path.join(rootDir, '.ai');
  const modulesDir = path.join(outputDir, 'modules');

  if (!validated.config) {
    const fallbackConfig: NormalizedWorkspaceConfig = { name: '', description: '', maxL0Bytes: 8_192, maxModuleBytes: 12_288, repos: [], rules: [], extraCoreBullets: [], relativeLinks: [], toolchain: { nodeVersion: '>=22.18', packageManager: 'npm', verifyAllCommand: '', extraCommands: [], gates: [] } };
    return { ok: false, config: fallbackConfig, files: { coreMd: '', repoMapFullMd: '', toolchainVerificationMd: '' }, metrics: { coreBytes: 0, maxL0Bytes: 8_192, repoMapBytes: 0, toolchainBytes: 0, maxModuleBytes: 12_288 }, findings };
  }

  const config = validated.config;
  const files = { coreMd: renderCoreMd(config, outputDir, rootDir), repoMapFullMd: renderRepoMapMd(config, modulesDir, rootDir), toolchainVerificationMd: renderToolchainMd(config) };
  const metrics: WorkspaceByteMetrics = { coreBytes: Buffer.byteLength(files.coreMd, 'utf8'), maxL0Bytes: config.maxL0Bytes, repoMapBytes: Buffer.byteLength(files.repoMapFullMd, 'utf8'), toolchainBytes: Buffer.byteLength(files.toolchainVerificationMd, 'utf8'), maxModuleBytes: config.maxModuleBytes };
  checkBudgets(metrics, findings);

  const virtualPaths = new Set([path.join(outputDir, 'core.md'), path.join(modulesDir, 'repo-map-full.md'), path.join(modulesDir, 'toolchain-verification.md')]);
  const verifyDisk = Boolean(options.verifyRelativeLinksOnDisk && options.rootDir);
  checkOutputSafety('core.md', files.coreMd, outputDir, virtualPaths, verifyDisk, findings);
  checkOutputSafety('modules/repo-map-full.md', files.repoMapFullMd, modulesDir, virtualPaths, verifyDisk, findings);
  checkOutputSafety('modules/toolchain-verification.md', files.toolchainVerificationMd, modulesDir, virtualPaths, verifyDisk, findings);

  const ok = findings.every((f) => f.severity !== 'error');
  if (ok && options.write) {
    fs.mkdirSync(modulesDir, { recursive: true });
    fs.writeFileSync(path.join(outputDir, 'core.md'), files.coreMd, 'utf8');
    fs.writeFileSync(path.join(modulesDir, 'repo-map-full.md'), files.repoMapFullMd, 'utf8');
    fs.writeFileSync(path.join(modulesDir, 'toolchain-verification.md'), files.toolchainVerificationMd, 'utf8');
  }
  return { ok, config, files, metrics, findings };
};

/** Verifies deterministic byte-for-byte workspace generation across consecutive invocations. */
export const checkWorkspaceDeterminism = (input: AiContextWorkspaceConfig, options: Omit<WorkspaceGenerateOptions, 'write'> = {}): { readonly ok: boolean; readonly deterministic: boolean; readonly findings: readonly WorkspaceValidationFinding[] } => {
  const first = generateWorkspaceContext(input, options);
  const second = generateWorkspaceContext(input, options);
  const deterministic = first.files.coreMd === second.files.coreMd && first.files.repoMapFullMd === second.files.repoMapFullMd && first.files.toolchainVerificationMd === second.files.toolchainVerificationMd;
  return { ok: first.ok && deterministic, deterministic, findings: first.findings };
};
