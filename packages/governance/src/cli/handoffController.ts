import fs from 'node:fs';
import path from 'node:path';
import { validateMergeQueueMarkdown } from '../handoff/mergeQueueGate.ts';
import { HANDOFF_PROVENANCE_TEMPLATE, validateHandoffProvenance } from '../handoff/provenanceGate.ts';
import { getOptionalFlag } from './flagUtils.ts';
import { createGovFailure, createGovSuccess } from './responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from './types.ts';

interface FileInput {
  readonly ok: true;
  readonly path: string;
  readonly content: string;
}

interface FileInputError {
  readonly ok: false;
  readonly response: GovernanceCliResponse;
}

function readInputFile(event: GovernanceCliEvent, flag = 'file'): FileInput | FileInputError {
  const file = getOptionalFlag(event.flags, flag);
  if (!file) {
    return {
      ok: false,
      response: createGovFailure(
        'Missing Required Flag',
        `Pass --${flag} <path> (or --template to print a valid reusable template).`,
        400,
      ),
    };
  }

  const resolved = path.resolve(event.cwd, file);
  if (!fs.existsSync(resolved)) {
    return { ok: false, response: createGovFailure('Input File Not Found', `File not found: ${file}`, 400) };
  }

  return { ok: true, path: resolved, content: fs.readFileSync(resolved, 'utf8') };
}

function formatFindings(findings: readonly { readonly code: string; readonly message: string }[]): string {
  return findings.map((finding) => `ERROR ${finding.code}: ${finding.message}`).join('\n');
}

/** Handles `build-once-gov check-merge-queue --file <path> [--format json|markdown]` (`RFC-004 §4.10`). */
export async function handleCheckMergeQueue(event: GovernanceCliEvent): Promise<GovernanceCliResponse> {
  const input = readInputFile(event);
  if (!input.ok) return input.response;

  const result = validateMergeQueueMarkdown(input.content);
  const format = getOptionalFlag(event.flags, 'format') ?? 'json';
  const rawText = format === 'markdown'
    ? (result.ok
      ? `PASS merge-queue gate: ${result.kind} (${result.targets.length} ordered targets)`
      : `FAIL merge-queue gate:\n${formatFindings(result.findings)}`)
    : undefined;

  if (!result.ok) {
    return createGovFailure(
      'Merge Queue Gate Failed',
      `Merge queue validation found ${result.findings.length} finding(s).`,
      422,
      { file: input.path, ...result },
      rawText,
    );
  }

  return createGovSuccess(
    result.kind === 'no-ordered-queue-required'
      ? 'No ordered merge queue required'
      : `Merge queue valid (${result.targets.length} ordered targets)`,
    { file: input.path, ...result },
    200,
    rawText,
  );
}

/** Handles `build-once-gov check-handoff --file <path> [--template] [--format json|markdown]` (`RFC-004 §4.11`). */
export async function handleCheckHandoff(event: GovernanceCliEvent): Promise<GovernanceCliResponse> {
  if (event.flags['template']) {
    const result = validateHandoffProvenance(HANDOFF_PROVENANCE_TEMPLATE);
    return createGovSuccess('Handoff provenance template', { template: HANDOFF_PROVENANCE_TEMPLATE, ok: result.ok }, 200, HANDOFF_PROVENANCE_TEMPLATE);
  }

  const input = readInputFile(event);
  if (!input.ok) return input.response;

  const result = validateHandoffProvenance(input.content);
  const format = getOptionalFlag(event.flags, 'format') ?? 'json';
  const rawText = format === 'markdown'
    ? (result.ok ? 'PASS handoff provenance gate: commands/method + progress/checkpoints present' : `FAIL handoff provenance gate:\n${formatFindings(result.findings)}`)
    : undefined;

  if (!result.ok) {
    return createGovFailure(
      'Handoff Provenance Gate Failed',
      `Handoff provenance validation found ${result.findings.length} finding(s).`,
      422,
      { file: input.path, ...result },
      rawText,
    );
  }

  return createGovSuccess('Handoff provenance valid', { file: input.path, ...result }, 200, rawText);
}
