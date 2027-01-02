import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { isLiteralCensusClass, type LiteralCensusClass } from '#lint/literalCensus/literalCensusEnums.ts';
import { LITERAL_CENSUS_FORMAT, isLiteralCensusFormat } from '#lint/literalCensus/literalCensusFormatEnums.ts';
import { formatLiteralCensusJson, formatLiteralCensusMarkdown } from '#lint/literalCensus/literalCensusFormatter.ts';
import { runLiteralCensus } from '#lint/literalCensus/literalCensusScanner.ts';
import { getCsvFlag, getOptionalFlag, getOptionalNumberFlag } from '#cli/core/flagUtils.ts';
import { createGovFailure, createGovSuccess } from '#cli/core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '#cli/core/types.ts';

const collectRepoArgs = (event: GovernanceCliEvent): string[] => {
  const collected: string[] = [];
  const rawArgs = event.rawArgs ?? [];

  for (let i = 0; i < rawArgs.length; i += 1) {
    if (rawArgs[i] === '--repo' && rawArgs[i + 1] && !rawArgs[i + 1]?.startsWith('--')) {
      for (const part of (rawArgs[i + 1] ?? '').split(',')) {
        const trimmed = part.trim();
        if (trimmed) collected.push(trimmed);
      }
      i += 1;
    }
  }

  if (collected.length === 0) {
    for (const item of getCsvFlag(event.flags, 'repo') ?? []) collected.push(item);
  }
  for (const item of getCsvFlag(event.flags, 'repos') ?? []) collected.push(item);
  return collected;
};

const resolveCommitSha = (rootDir: string): string => {
  try {
    return execFileSync('git', [
      '-C',
      rootDir,
      'rev-parse',
      '--short=8',
      'HEAD',
    ], { encoding: 'utf8' }).trim() || 'unknown';
  } catch {
    return 'unknown';
  }
};

const parseRepoTarget = (spec: string): { name?: string; rootDir: string; commitSha: string } => {
  const eqIdx = spec.indexOf('=');
  const name = eqIdx > 0 ? spec.slice(0, eqIdx).trim() : undefined;
  const rawPath = eqIdx > 0 ? spec.slice(eqIdx + 1).trim() : spec.trim();
  const rootDir = path.resolve(rawPath);
  return { ...(name ? { name } : {}), rootDir, commitSha: resolveCommitSha(rootDir) };
};

/** Handles `build-once-gov audit-literals [--root <dir>] [--repo <path|name=path> ...] [--classes <csv>] [--top <n>] [--format json|markdown] [--markdown-out <file>]`. */
export const handleAuditLiterals = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const formatFlag = getOptionalFlag(event.flags, 'format');
  const format = formatFlag ?? (Boolean(event.flags['json']) ? LITERAL_CENSUS_FORMAT.JSON : LITERAL_CENSUS_FORMAT.MARKDOWN);
  if (!isLiteralCensusFormat(format)) {
    return createGovFailure('Invalid Format', `Unsupported --format "${format}". Expected json or markdown.`, HTTP_STATUS.BAD_REQUEST);
  }

  const classFilter: LiteralCensusClass[] = [];
  for (const item of getCsvFlag(event.flags, 'classes') ?? []) {
    if (!isLiteralCensusClass(item)) {
      return createGovFailure('Invalid Class Filter', `Unknown LITERAL_CENSUS_CLASS "${item}".`, HTTP_STATUS.BAD_REQUEST);
    }
    classFilter.push(item);
  }

  const topLimit = getOptionalNumberFlag(event.flags, 'top') ?? 15;
  if (topLimit < 1) return createGovFailure('Invalid Top Limit', '--top must be >= 1.', HTTP_STATUS.BAD_REQUEST);

  const repoSpecs = collectRepoArgs(event);
  const fallbackRoot = path.resolve(getOptionalFlag(event.flags, 'root') ?? event.cwd);
  const repos = repoSpecs.length > 0 ? repoSpecs.map(parseRepoTarget) : [{ rootDir: fallbackRoot, commitSha: resolveCommitSha(fallbackRoot) }];

  for (const repo of repos) {
    if (!fs.existsSync(repo.rootDir) || !fs.statSync(repo.rootDir).isDirectory()) {
      return createGovFailure('Invalid Repository Root', `Directory does not exist: ${repo.rootDir}`, HTTP_STATUS.BAD_REQUEST);
    }
  }

  const report = await runLiteralCensus({
    repos,
    topLimit,
    ...(classFilter.length > 0 ? { classFilter } : {}),
  });
  const markdown = formatLiteralCensusMarkdown(report);
  const markdownOut = getOptionalFlag(event.flags, 'markdown-out');

  if (markdownOut) {
    const outPath = path.resolve(event.cwd, markdownOut);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, markdown, 'utf8');
  }

  const rawText = format === LITERAL_CENSUS_FORMAT.MARKDOWN ? markdown : formatLiteralCensusJson(report);
  return createGovSuccess('Literal census completed', report, HTTP_STATUS.OK, rawText);
};
