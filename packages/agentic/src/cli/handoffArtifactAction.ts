import fs from 'node:fs';
import path from 'node:path';
import { renderHandoffArtifactTemplate, validateHandoffArtifacts } from '@build-once-spa/governance/handoff';
import type { HandoffArtifactRequirement, ResolvedWorkLogConfig } from '../context/types.ts';
import type { AgenticCliEvent, AgenticCliResponse } from './types.ts';

const getOptionalFlag = (flags: AgenticCliEvent['flags'], key: string): string | undefined => {
  const value = flags[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
};

/** Handles `context handoff --template` and `--check <file> [--require ...] [--json]`. */
export const handleHandoffArtifactAction = (
  event: AgenticCliEvent,
  rootDir: string,
  text: (value: string) => string | undefined,
  workLog?: ResolvedWorkLogConfig,
): AgenticCliResponse | null => {
  if (event.flags['template']) {
    const template = renderHandoffArtifactTemplate(workLog);
    const templateResult = validateHandoffArtifacts(template);
    const raw = text(template);
    return {
      statusCode: 200,
      ok: true,
      ...(raw === undefined ? {} : { rawText: raw }),
      body: { code: 200, type: 'OK', message: 'Handoff artifact template', data: { template, ok: templateResult.ok } },
    };
  }

  const checkTarget = getOptionalFlag(event.flags, 'check');
  if (!checkTarget) return null;

  const checkPath = path.resolve(rootDir, checkTarget);
  if (!fs.existsSync(checkPath)) {
    return { statusCode: 400, ok: false, exitCode: 2, body: { code: 400, type: 'USAGE_ERROR', message: `Handoff check file not found: ${checkTarget}` } };
  }

  const requireRaw = getOptionalFlag(event.flags, 'require') ?? 'all';
  if (requireRaw !== 'all' && requireRaw !== 'merge-queue' && requireRaw !== 'provenance') {
    return { statusCode: 400, ok: false, exitCode: 2, body: { code: 400, type: 'USAGE_ERROR', message: '--require must be one of all|merge-queue|provenance' } };
  }

  const requireMode: HandoffArtifactRequirement = requireRaw;
  const result = validateHandoffArtifacts(fs.readFileSync(checkPath, 'utf8'), {
    require: requireMode,
  });

  const summary = result.ok
    ? `PASS handoff artifact gate: require=${result.require}, merge-queue=${result.checks.mergeQueue}, provenance=${result.checks.provenance}`
    : `FAIL handoff artifact gate:\n${result.findings.map((finding) => `ERROR ${finding.code}: ${finding.message}`).join('\n')}`;
  const raw = text(summary);

  if (!result.ok) {
    return {
      statusCode: 422,
      ok: false,
      exitCode: 1,
      ...(raw === undefined ? {} : { rawText: raw }),
      body: { code: 422, type: 'FINDINGS', message: 'Handoff artifact gate failed', data: { file: checkPath, ...result } },
    };
  }
  return {
    statusCode: 200,
    ok: true,
    ...(raw === undefined ? {} : { rawText: raw }),
    body: { code: 200, type: 'OK', message: 'Handoff artifact gate passed', data: { file: checkPath, ...result } },
  };
};
