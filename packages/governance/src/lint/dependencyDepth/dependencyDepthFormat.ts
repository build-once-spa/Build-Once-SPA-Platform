import type { WorkspaceDependencyDepthReport } from '../dependencyDepthCheck.ts';

const renderFindingsLines = (report: WorkspaceDependencyDepthReport, markdown: boolean): string[] => {
  const lines: string[] = [];

  if (report.cycles.length > 0) {
    lines.push(markdown ? '### Cycles' : 'Cycles:');
    for (const cycle of report.cycles) lines.push(`- ${cycle}`);
  }

  if (report.warnings.length > 0) {
    lines.push(markdown ? '### Warnings' : 'Warnings:');
    for (const warning of report.warnings) lines.push(`- ${warning}`);
  }

  if (report.violations.length > 0) {
    lines.push(markdown ? '### Violations' : 'Violations:');
    for (const violation of report.violations) lines.push(`- ${violation}`);
  }

  return lines;
};

/** Formats workspace dependency-depth metrics as a Markdown summary and table. */
export const formatDependencyDepthMarkdown = (report: WorkspaceDependencyDepthReport): string => {
  const critical = report.criticalPath.length > 0 ? report.criticalPath.join(' -> ') : '(none)';
  const lines = [
    '## Workspace Dependency-Depth Metrics',
    '',
    `- **Packages:** ${report.packages.length} · **Internal Edges:** ${report.internalEdges} · **Waves:** ${report.waveCount}`,
    `- **Max Depth:** ${report.maxDepth} · **Max Included Depth:** ${report.maxIncludedDepth}`,
    `- **Critical Path:** \`${critical}\``,
    '',
    '| Package | Wave | Fan-In | Fan-Out | Excluded | Internal Dependencies |',
    '| :--- | :---: | :---: | :---: | :---: | :--- |',
  ];

  for (const pkg of report.packages) {
    const deps = pkg.dependencies.length > 0 ? pkg.dependencies.join(', ') : '—';
    lines.push(`| \`${pkg.name}\` | ${pkg.depth} | ${pkg.fanIn} | ${pkg.fanOut} | ${pkg.excluded ? 'yes' : 'no'} | ${deps} |`);
  }

  const findings = renderFindingsLines(report, true);
  if (findings.length > 0) lines.push('', ...findings);
  return lines.join('\n');
};

/** Formats workspace dependency-depth metrics as a fixed-width terminal table. */
export const formatDependencyDepthTable = (report: WorkspaceDependencyDepthReport): string => {
  const critical = report.criticalPath.length > 0 ? report.criticalPath.join(' -> ') : '(none)';
  const nameWidth = Math.max(7, ...report.packages.map((p) => p.name.length));
  const pad = (s: string, w: number): string => s.padEnd(w, ' ');
  const lines = [
    `Workspace Dependency Depth: ${report.packages.length} packages, ${report.internalEdges} internal edges, ${report.waveCount} waves (max=${report.maxDepth}, includedMax=${report.maxIncludedDepth})`,
    `Critical Path: ${critical}`,
    '',
    `${pad('Package', nameWidth)}  Wave  FanIn  FanOut  Excl  Dependencies`,
    `${'-'.repeat(nameWidth)}  ----  -----  ------  ----  ------------`,
  ];

  for (const pkg of report.packages) {
    const deps = pkg.dependencies.length > 0 ? pkg.dependencies.join(', ') : '-';
    lines.push(
      `${pad(pkg.name, nameWidth)}  ${String(pkg.depth).padStart(4)}  ${String(pkg.fanIn).padStart(5)}  ${String(pkg.fanOut).padStart(6)}  ${pad(pkg.excluded ? 'yes' : 'no', 4)}  ${deps}`,
    );
  }

  const findings = renderFindingsLines(report, false);
  if (findings.length > 0) lines.push('', ...findings);
  return lines.join('\n');
};
