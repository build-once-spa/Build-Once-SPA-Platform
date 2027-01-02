import { CHECK_STATUS } from '@build-once-spa/contracts/governance';
import type { SophAttributionReport } from './types.ts';

/** Formats a `SophAttributionReport` as deterministic GitHub-Flavored Markdown. */
export const formatSophAttributionMarkdown = (report: SophAttributionReport): string => {
  const status = !report.enabled ? 'DISABLED' : report.ok ? CHECK_STATUS.PASS : 'REGRESSION';
  const lines: string[] = [
    `## Sophistication Attribution Report (${status})`,
    '',
    `- **Schema Version:** \`${report.schemaVersion}\``,
    `- **Scope:** \`${report.scope}\``,
    `- **Files Analyzed:** ${report.totals.filesAnalyzed} (${report.totals.introducedCount} introduced, ${report.totals.ownModifiedCount} own-modified, ${report.totals.otherModifiedCount} other-modified)`,
    `- **Net Sophistication Delta:** ${report.totals.netSophDelta}`,
    `- **Total Assisted Penalty:** ${report.totals.totalAssistedPenalty} | **Total Editor Reward:** ${report.totals.totalEditorReward}`,
  ];

  if (report.authors.length > 0) {
    lines.push(
      '',
      '### Author Summary',
      '',
      '| Author | Introduced | Own Mod | Other Mod | Assisted Penalty | Editor Reward | Net Score |',
      '| --- | ---: | ---: | ---: | ---: | ---: | ---: |',
    );
    for (const a of report.authors) {
      lines.push(
        `| \`${a.authorId}\` | ${a.introducedDelta} | ${a.ownModifiedDelta} | ${a.otherModifiedDelta} | ${a.assistedPenaltyReceived} | ${a.editorRewardEarned} | ${a.netAttributionScore} |`,
      );
    }
  }

  return lines.join('\n');
};

const escapeCsv = (value: string | number): string => {
  const str = String(value);
  return str.includes(',') || str.includes('"') || str.includes('\n')
    ? `"${str.replaceAll('"', '""')}"`
    : str;
};

/** Formats per-file `SophAttributionReport` records as deterministic CSV. */
export const formatSophAttributionCsv = (report: SophAttributionReport): string => {
  const header = [
    'filePath',
    'language',
    'kind',
    'authorId',
    'firstAuthorId',
    'sophDelta',
    'introducedDelta',
    'ownModifiedDelta',
    'otherModifiedDelta',
    'assistedPenalty',
    'editorReward',
  ].join(',');

  const rows = report.files.map((f) =>
    [
      f.filePath,
      f.language,
      f.kind,
      f.authorId,
      f.firstAuthorId ?? '',
      f.sophDelta,
      f.introducedDelta,
      f.ownModifiedDelta,
      f.otherModifiedDelta,
      f.assistedPenalty,
      f.editorReward,
    ]
      .map(escapeCsv)
      .join(','),
  );

  return [header, ...rows].join('\n');
};
