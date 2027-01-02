import { LITERAL_CLASS_REGISTRY } from './literalCensusEnums.ts';
import type { LiteralCensusReport, RepoLiteralCensusReport } from './types.ts';

const escapeCell = (raw: string): string =>
  raw.replace(/\|/g, '\\|').replace(/\r?\n/g, '\\n').slice(0, 64);

const formatRepoSection = (repo: RepoLiteralCensusReport): string[] => {
  const lines: string[] = [
    `## ${repo.repoName} (\`${repo.commitSha}\`)`,
    '',
    `- **Root:** \`${repo.rootDir}\``,
    `- **Files scanned:** ${repo.fileCount} | **Total literals:** ${repo.totalLiterals} | **Class sum:** ${repo.classSum} (\`${repo.accountingComplete ? '100.0% COMPLETE' : 'INCOMPLETE'}\`) | **TemplateExpression nodes:** ${repo.templateExpressionCount} (\`${repo.structuredTemplateCount}\` structured, \`${repo.templateProseOrGlueCount}\` prose/glue, \`${repo.templateAccountingComplete ? '100.0% COMPLETE' : 'INCOMPLETE'}\`)`,
    '',
    '| Class | Tier | Count | % |',
    '| --- | --- | ---: | ---: |',
  ];

  for (const cls of repo.classes) {
    const desc = LITERAL_CLASS_REGISTRY[cls.literalClass];
    lines.push(`| \`${cls.literalClass}\` | ${desc.tier} | ${cls.count} | ${cls.percentage.toFixed(2)}% |`);
  }

  if (repo.topRepeated.length > 0) {
    lines.push('', '### Top Repeated Literals', '', '| Class | Value | Occurrences | Files | Sample |', '| --- | --- | ---: | ---: | --- |');
    for (const item of repo.topRepeated) {
      lines.push(`| \`${item.literalClass}\` | \`${escapeCell(item.value)}\` | ${item.occurrences} | ${item.fileCount} | \`${item.sample.file}:${item.sample.line}\` |`);
    }
  }

  if (repo.topRepeatedTemplates.length > 0) {
    lines.push('', '### Top Repeated Template Skeletons (>= 2 Files)', '', '| Class | Skeleton | Occurrences | Files | Sample |', '| --- | --- | ---: | ---: | --- |');
    for (const item of repo.topRepeatedTemplates) {
      lines.push(`| \`${item.templateClass}\` | \`${escapeCell(item.skeleton)}\` | ${item.occurrences} | ${item.fileCount} | \`${item.sample.file}:${item.sample.line}\` |`);
    }
  }

  if (repo.topRepeatedTemplateHeads.length > 0) {
    lines.push('', '### Top Repeated TemplateHead Prefixes (>= 2 Files)', '', '| Head Prefix | Occurrences | Files | Sample |', '| --- | ---: | ---: | --- |');
    for (const item of repo.topRepeatedTemplateHeads) {
      lines.push(`| \`${escapeCell(item.headPrefix)}\` | ${item.occurrences} | ${item.fileCount} | \`${item.sample.file}:${item.sample.line}\` |`);
    }
  }

  if (repo.delimitedStemClusters.length > 0) {
    lines.push('', '### Delimited Stem Clusters', '', '| Stem | Variants | Occurrences | Files | Sample |', '| --- | --- | ---: | ---: | --- |');
    for (const c of repo.delimitedStemClusters) {
      lines.push(`| \`${escapeCell(c.stem)}\` | \`${escapeCell(c.variants.join(', '))}\` | ${c.occurrences} | ${c.fileCount} | \`${c.sample.file}:${c.sample.line}\` |`);
    }
  }

  if (repo.predicateFramedHits.length > 0) {
    lines.push('', '### Predicate Framed Call-Site Hits', '', '| File | Line | Method | Literal |', '| --- | ---: | --- | --- |');
    for (const hit of repo.predicateFramedHits) {
      lines.push(`| \`${hit.file}\` | ${hit.line} | \`${hit.method}\` | \`${escapeCell(hit.literal)}\` |`);
    }
  }

  if (repo.topDensityFiles.length > 0) {
    lines.push('', '### Highest-Density Files', '', '| File | Total | Scattered | Templates | Structured | Prose/Glue |', '| --- | ---: | ---: | ---: | ---: | ---: |');
    for (const f of repo.topDensityFiles) {
      lines.push(`| \`${f.file}\` | ${f.totalLiterals} | ${f.scatteredLiterals} | ${f.templateExpressionCount} | ${f.structuredTemplateCount} | ${f.templateProseOrGlueCount} |`);
    }
  }

  lines.push('');
  return lines;
};

/** Formats a `LiteralCensusReport` as deterministic Markdown. */
export const formatLiteralCensusMarkdown = (report: LiteralCensusReport): string => {
  const lines: string[] = [
    '# 100% AST Literal Census Report',
    '',
    `- **Generated:** ${report.generatedAt}`,
    `- **Repositories:** ${report.totals.repoCount} | **Files:** ${report.totals.fileCount} | **Total literals:** ${report.totals.totalLiterals} | **Accounting:** \`${report.totals.accountingComplete ? '100.0% COMPLETE' : 'INCOMPLETE'}\` | **TemplateExpressions:** ${report.totals.templateExpressionCount} (structured: ${report.totals.structuredTemplateCount}, prose/glue: ${report.totals.templateProseOrGlueCount})`,
    '',
    '## Cross-Repository Summary',
    '',
    '| Repository | Commit | Files | Total Literals | Accounting | Templates | Structured | Prose/Glue |',
    '| --- | --- | ---: | ---: | --- | ---: | ---: | ---: |',
  ];

  for (const repo of report.repos) {
    lines.push(`| \`${repo.repoName}\` | \`${repo.commitSha}\` | ${repo.fileCount} | ${repo.totalLiterals} | ${repo.accountingComplete ? '100.0%' : 'ERR'} | ${repo.templateExpressionCount} | ${repo.structuredTemplateCount} | ${repo.templateProseOrGlueCount} |`);
  }

  lines.push('', '## Aggregate Class Distribution', '', '| Class | Precedence | Tier | Count | % |', '| --- | ---: | --- | ---: | ---: |');
  for (const cls of report.totals.classes) {
    const desc = LITERAL_CLASS_REGISTRY[cls.literalClass];
    lines.push(`| \`${cls.literalClass}\` | ${desc.precedence} | ${desc.tier} | ${cls.count} | ${cls.percentage.toFixed(2)}% |`);
  }

  lines.push('');
  for (const repo of report.repos) lines.push(...formatRepoSection(repo));
  return lines.join('\n');
};

/** Formats a `LiteralCensusReport` as deterministic pretty-printed JSON. */
export const formatLiteralCensusJson = (report: LiteralCensusReport): string =>
  JSON.stringify(report, null, 2);
