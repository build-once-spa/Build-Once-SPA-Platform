import path from 'node:path';
import type { NormalizedWorkspaceConfig } from './types.ts';

const toRel = (fromDir: string, rootDir: string, target: string): string => {
  const rel = path.relative(fromDir, path.resolve(rootDir, target)).replace(/\\/g, '/');
  return rel.startsWith('.') ? rel : `./${rel}`;
};

/** Renders the L0 workspace `core.md` markdown document. */
export const renderWorkspaceCoreMd = (config: NormalizedWorkspaceConfig, coreDir: string, rootDir: string): string => {
  const repos = config.repos.map(
    (r, i) =>
      `${i + 1}. [${r.name}](${toRel(coreDir, rootDir, r.path)}) (\`${r.id}\`): ${r.role}${(r.dependsOn ?? []).length > 0 ? ` (depends on: ${(r.dependsOn ?? []).join(', ')})` : ''}`,
  );
  const rules = [
    ...config.rules.map(
      (r) => `- \`${r.id}\` (${r.tier}): ${r.summary}${r.module ? ` -> \`${r.module}\`` : ''}${r.anchor ? `#${r.anchor}` : ''}`,
    ),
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

/** Renders the `modules/repo-map-full.md` topology table. */
export const renderWorkspaceRepoMapMd = (config: NormalizedWorkspaceConfig, modulesDir: string, rootDir: string): string => {
  const rows = config.repos.map((repo, idx) => {
    const repoLink = `[${repo.path}](${toRel(modulesDir, rootDir, repo.path)})`;
    const docsCell = repo.docsPath ? `[docs](${toRel(modulesDir, rootDir, repo.docsPath)})` : '—';
    const deps = (repo.dependsOn ?? []).length > 0 ? (repo.dependsOn ?? []).join(', ') : 'none';
    return `| ${idx + 1} | \`${repo.id}\` | ${repoLink} | ${repo.ownerTier ?? 'core'} | ${deps} | \`${repo.verifyCommand ?? '—'}\` | ${docsCell} |`;
  });

  return [
    '---',
    `description: Ordered repository topology and dependency map for ${config.name}`,
    '---',
    `# ${config.name} Repository Topology`,
    '',
    '<!-- rule:WS-REPO-MAP -->',
    '| Order | ID | Repository | Tier | Depends On | Verify | Docs |',
    '| :--- | :--- | :--- | :--- | :--- | :--- | :--- |',
    ...rows,
    '',
  ].join('\n');
};

/** Renders the `modules/toolchain-verification.md` baseline and gate overlay table. */
export const renderWorkspaceToolchainMd = (config: NormalizedWorkspaceConfig): string => {
  const tc = config.toolchain;
  const repoCmds = config.repos.map((r) => `| \`${r.id}\` | \`${r.verifyCommand ?? tc.verifyAllCommand}\` |`);
  const gates = tc.gates.map(
    (g) => `| \`${g.id}\` | ${g.name} | \`${g.stage}\` | ${g.required !== false ? 'yes' : 'no'} | \`${g.command}\` |`,
  );
  const extra = tc.extraCommands.map((c) => `- **${c.label}:** \`${c.command}\``);

  return [
    '---',
    `description: Toolchain baseline, verification commands, and gates for ${config.name}`,
    '---',
    `# ${config.name} Toolchain & Verification`,
    '',
    '<!-- rule:WS-TOOLCHAIN-GATES -->',
    `- **Node:** ${tc.nodeVersion} · **Package Manager:** ${tc.packageManager}`,
    `- **Verify All:** \`${tc.verifyAllCommand}\``,
    ...(extra.length > 0 ? ['', ...extra] : []),
    '',
    '## Per-Repository Verification',
    '',
    '| Repo ID | Command |',
    '| :--- | :--- |',
    ...repoCmds,
    ...(gates.length > 0
      ? [
        '',
        '## Gate Overlays',
        '',
        '| Gate ID | Name | Stage | Required | Command |',
        '| :--- | :--- | :--- | :---: | :--- |',
        ...gates,
      ]
      : []),
    '',
  ].join('\n');
};
