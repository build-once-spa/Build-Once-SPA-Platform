import { CHECK_STATUS } from '@build-once-spa/contracts/governance';
import type {
  MetricNumericDelta,
  RepoMetricsCaptureReport,
  RepoMetricsDiffReport,
  RepoMetricsSnapshot,
} from './repoMetricsModel.ts';

const formatBytes = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const formatDeltaCell = (d: MetricNumericDelta): string => {
  const sign = d.delta > 0 ? '+' : '';
  const pct = d.deltaPct === null ? 'n/a' : `${d.deltaPct > 0 ? '+' : ''}${d.deltaPct}%`;
  return `${sign}${d.delta} (${pct})`;
};

const renderSnapshotSection = (snap: RepoMetricsSnapshot): string[] => {
  const t = snap.topology;
  const e = snap.encapsulation;
  const b = snap.bundleSpace;
  const m = snap.packageMetadata;

  const lines = [
    `### \`${snap.repoName}\``,
    '',
    '| Category | Metric | Value |',
    '| :--- | :--- | ---: |',
    ...(snap.repoCommitSha !== undefined
      ? [`| Provenance | Commit SHA | \`${snap.repoCommitSha ?? 'non-git'}\` |`]
      : []),
    `| Topology | Workspace Packages | ${t.workspacePackageCount} |`,
    `| Topology | Wave Depth (max / avg) | ${t.maxWaveDepth} / ${t.avgWaveDepth} |`,
    `| Topology | Edges / Cycles / Undeclared Barrels | ${t.dependencyEdges} / ${t.cycleCount} / ${t.internalBarrelCount} |`,
    `| Placement | Hits (lifecycle / islands / gravity) | ${t.placement.total} (${t.placement.lifecycle} / ${t.placement.islands} / ${t.placement.gravity}) |`,
    `| Encapsulation | Files Scanned | ${e.filesScanned} |`,
    `| Encapsulation | Exports per File (max / mean) | ${e.maxExportsPerFile} / ${e.meanExportsPerFile} |`,
    `| Encapsulation | Max Upward Relative Import Depth | ${e.maxUpwardRelativeImportDepth} |`,
    `| Purity | Non-Arrow Functions / Arrow-First % | ${e.nonArrowFunctionCount} / ${e.arrowFirstPct}% |`,
    `| Bundle Space | Dist Raw / Gzip (${b.totalDistFiles} files) | ${formatBytes(b.totalRawBytes)} / ${formatBytes(b.totalGzipBytes)} |`,
    `| Bundle Space | Tarball Bytes / Entries | ${formatBytes(b.totalTarballBytes)} / ${b.totalTarballEntries} |`,
    `| Metadata | \`package.json\` Completeness | ${m.passedChecks}/${m.totalChecks} (${(m.completenessRatio * 100).toFixed(1)}%) |`,
  ];

  if (snap.extended) {
    const ext = snap.extended;
    lines.push(
      `| Extended Lint | Violations / Warnings / \`*Like\` | ${ext.lint.violationCount} / ${ext.lint.warningCount} / ${ext.lint.likeInterfaceCount} |`,
      `| Extended Tests | Test Files / Coverage Lines | ${ext.testHealth.testFileCount} / ${ext.testHealth.coverageLinesPct ?? 'n/a'}% |`,
      `| Extended AI Context | \`AGENTS.md\` Bytes (~Tokens) | ${ext.aiContext.agentsMdBytes} B (~${ext.aiContext.agentsEstTokens}) |`,
    );
  }

  if (snap.commands.length > 0) {
    lines.push('', '| Command | Status | Duration |', '| :--- | :---: | ---: |');
    for (const cmd of snap.commands) {
      lines.push(`| \`${cmd.command}\` | ${cmd.ok ? CHECK_STATUS.PASS : CHECK_STATUS.FAIL} | ${cmd.durationMs} ms |`);
    }
  }
  return lines;
};

/** Formats a captured multi-repo metrics snapshot report as GitHub-Flavored Markdown. */
export const formatCaptureReportMarkdown = (report: RepoMetricsCaptureReport): string => {
  const toolMeta = report.toolVersion ? ` · **Tool:** \`v${report.toolVersion}\`` : '';
  const lines = [
    '# Repository Metrics Capture Report',
    '',
    `- **Schema:** \`${report.schemaVersion}\` · **Captured:** \`${report.capturedAt}\` · **Repos:** ${report.repos.length}${toolMeta}`,
  ];
  if (report.captureCommand) {
    lines.push(`- **Command:** \`${report.captureCommand}\``);
  }

  for (const repo of report.repos) {
    lines.push('', ...renderSnapshotSection(repo));
  }
  return lines.join('\n');
};

/** Formats a Before vs. After repository metrics diff report as GitHub-Flavored Markdown. */
export const formatDiffReportMarkdown = (report: RepoMetricsDiffReport): string => {
  const lines = [
    '# Repository Metrics Before vs. After Diff',
    '',
    `- **Schema:** \`${report.schemaVersion}\` · **Compared:** \`${report.comparedAt}\` · **Repos:** ${report.entries.length}`,
  ];

  for (const entry of report.entries) {
    lines.push(
      '',
      `### \`${entry.repoKey}\` (${entry.status})`,
      '',
      '| Metric | Before | After | Delta |',
      '| :--- | ---: | ---: | ---: |',
    );
    for (const [key, delta] of Object.entries(entry.metrics)) {
      lines.push(`| \`${key}\` | ${delta.before} | ${delta.after} | ${formatDeltaCell(delta)} |`);
    }
  }

  return lines.join('\n');
};
