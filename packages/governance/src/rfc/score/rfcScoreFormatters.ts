import type { RfcScoreReport } from '../types/score.ts';

/** Stable HTML marker used to update an existing PR compliance comment in place. */
export const RFC_SCORE_COMMENT_MARKER = '<!-- rfc-compliance-scorecard -->';

export const formatRfcScoreMarkdown = (report: RfcScoreReport): string => {
  const icon = report.status === 'pass' ? '✅' : report.status === 'warn' ? '⚠️' : '❌';
  const lines = [
    RFC_SCORE_COMMENT_MARKER,
    `## ${icon} RFC Compliance Scorecard: **${report.score}/100** (${report.status.toUpperCase()})`,
    '',
    `- **Manifest:** \`${report.manifestVersion}\` (${report.manifestSourceMode})`,
    `- **Source:** ${report.manifestSource}`,
    `- **Scope:** ${report.filesEvaluated} file(s) evaluated`,
    ...(report.mechanicalRulesTotal !== undefined
      ? [
          `- **Rule Coverage:** ${report.mechanicalRulesTotal}/${report.mechanicalRulesTotal + (report.semanticRulesTotal ?? 0)} rules mechanically verified (${report.semanticRulesTotal ?? 0} semantic/advisory)`,
        ]
      : []),
    `- **Thresholds:** Fail \`< ${report.failUnder}\` | Warn \`< ${report.warnUnder}\` | Mode: ${report.warnOnly ? 'warn-only' : 'hard-gate'}`,
    `- **Findings:** ${report.mustFindings} \`MUST\`, ${report.shouldFindings} \`SHOULD\`, ${report.advisoryFindings} advisory`,
  ];

  if (report.advisoryNote) lines.push(`- **Advisory Note:** ${report.advisoryNote}`);
  if (report.waiverTelemetry) {
    const wt = report.waiverTelemetry;
    const nearest = wt.nearestExpiry ? `, nearest expiry: \`${wt.nearestExpiry}\`` : '';
    const owners = wt.owners.length > 0 ? `, owners: ${wt.owners.join(', ')}` : '';
    lines.push(`- **Waivers:** ${wt.activeCount} active (${wt.suppressedCount ?? 0} finding(s) suppressed), ${wt.expiredCount} expired, ${wt.errorCount} error(s)${nearest}${owners}`);
  }

  if (report.breakdown.length > 0) {
    lines.push('', '### Breakdown by RFC', '');
    for (const entry of report.breakdown) {
      lines.push(
        `- **${entry.rfc}:** ${entry.mustFindings} \`MUST\`, ${entry.shouldFindings} \`SHOULD\` (penalty: \`-${entry.penalty}\`)`,
      );
    }
  }

  if (report.findings.length === 0) {
    lines.push('', 'All evaluated files comply with the synced RFC manifest.');
    return lines.join('\n');
  }

  lines.push('', '### Findings & Suggested Fixes', '');
  for (const f of report.findings.slice(0, 30)) {
    const label = f.engine === 'semantic' ? 'ADVISORY' : f.tier;
    const examplesRef = f.examplesRef ?? f.exampleRemediation?.examplesRef;
    lines.push(
      `- **[${label}] \`${f.ruleId}\` (${f.rfc} ${f.section})** — \`${f.file}:${f.line}\``,
      `  - **Issue:** ${f.message}`,
      `  - **Why:** ${f.why}`,
      `  - **Suggested fix:** ${f.fixSuggestion}`,
      ...(examplesRef ? [`  - **Examples:** \`${examplesRef}\``] : []),
      ...(f.exampleRemediation?.badSnippet
        ? ['  - **Counter-Example (Bad):**', ...f.exampleRemediation.badSnippet.split('\n').map((l) => `    ${l}`)]
        : []),
      ...(f.exampleRemediation?.goodSnippet
        ? ['  - **Example (Good):**', ...f.exampleRemediation.goodSnippet.split('\n').map((l) => `    ${l}`)]
        : []),
      `  - **Spec:** ${f.docUrl}`,
    );
  }

  if (report.findings.length > 30) {
    lines.push('', `_...and ${report.findings.length - 30} additional finding(s)._`);
  }

  return lines.join('\n');
};

export const formatRfcScoreSarif = (report: RfcScoreReport): string => {
  const seen = new Map<string, { id: string; shortDescription: { text: string }; helpUri: string }>();
  for (const f of report.findings) {
    if (!seen.has(f.ruleId)) {
      seen.set(f.ruleId, {
        id: f.ruleId,
        shortDescription: { text: `${f.rfc} ${f.section}: ${f.why}` },
        helpUri: f.docUrl,
      });
    }
  }

  const sarif = {
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    version: '2.1.0',
    runs: [
      {
        tool: {
          driver: {
            name: 'build-once-gov rfc-score',
            version: report.manifestVersion,
            rules: [...seen.values()],
          },
        },
        results: report.findings.map((f) => {
          const examplesRef = f.examplesRef ?? f.exampleRemediation?.examplesRef;
          return {
            ruleId: f.ruleId,
            level: f.blocking ? 'error' : 'warning',
            message: { text: `${f.message} Fix: ${f.fixSuggestion}${examplesRef ? ` Examples: ${examplesRef}` : ''}` },
            locations: [
              {
                physicalLocation: {
                  artifactLocation: { uri: f.file },
                  region: { startLine: Math.max(1, f.line) },
                },
              },
            ],
          };
        }),
      },
    ],
  };

  return `${JSON.stringify(sarif, null, 2)}\n`;
};
