import fs from 'node:fs';
import path from 'node:path';
import type { ResolvedLintStructureConfig } from '../config/types/structurePolicy.ts';
import { isAllowedLintFile } from './lintPathUtils.ts';

const MAX_WORKFLOW_NAME_CHARS = 36;
const DUPLICATE_TEST_CHAIN_RE = /test:run\b[^\n]*&&[\s\S]*?test:coverage:gate/;
const FULL_BUILD_CMD_RE = /\bnpm\s+run\s+build\b(?![:-])/;
const SHARED_BUILD_USE_RE = /reusable-shared-build\.ya?ml/;
const OVERRIDE_BUILD_CMD_RE = /build-command:\s*(?!['"]?npm\s+run\s+build['"]?\s*$)\S+/m;
const JOB_NAME_EXPR_RE = /\$\{\{\s*(?:github\.sha|inputs\.artifact-name)\s*\}\}/;
const CALLEE_WORKFLOW_RE = /\.github\/workflows\/([^/@\s]+\.ya?ml)(?:@[^\s]+)?$/i;
const stripQuotes = (v: string): string => v.replace(/^['"]|['"]$/g, '').trim();

interface ParsedHygieneJob {
  readonly id: string;
  readonly line: number;
  readonly body: string;
  readonly uses?: string;
  readonly jobNameLine?: { readonly line: number; readonly text: string };
}

const parseWorkflowTopAndJobs = (content: string) => {
  const lines = content.split('\n');
  let topName: { readonly line: number; readonly value: string } | undefined;
  let isReusable = false;
  let inJobs = false;
  let cur: { id: string; line: number; body: string[]; uses?: string; name?: { line: number; text: string } } | null = null;
  const jobs: ParsedHygieneJob[] = [];

  const flush = (): void => {
    if (!cur) return;
    jobs.push({
      id: cur.id, line: cur.line, body: cur.body.join('\n'),
      ...(cur.uses ? { uses: cur.uses } : {}), ...(cur.name ? { jobNameLine: cur.name } : {}),
    });
  };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? '';
    if (!inJobs) {
      const m = /^name:\s*(.+?)\s*$/.exec(line);
      if (m?.[1] && !topName) topName = { line: i + 1, value: stripQuotes(m[1]) };
      if (/^\s*workflow_call\s*:/.test(line)) isReusable = true;
      if (/^jobs:\s*$/.test(line)) inJobs = true;
      continue;
    }

    if (/^[a-zA-Z0-9_-]+:/.test(line)) break;
    const jm = /^ {2}([a-zA-Z0-9_-]+):\s*(?:#.*)?$/.exec(line);
    if (jm?.[1]) {
      flush();
      cur = { id: jm[1], line: i + 1, body: [] };
      continue;
    }
    if (!cur) continue;

    cur.body.push(line);
    const nm = /^ {4}name:\s*(.+?)\s*$/.exec(line);
    if (nm?.[1]) cur.name = { line: i + 1, text: nm[1] };
    const um = /^ {4}uses:\s*(.+?)\s*$/.exec(line);
    if (um?.[1]) cur.uses = stripQuotes(um[1]);
  }

  flush();
  return { ...(topName ? { topName } : {}), isReusable, jobs };
};

/** Verifies workflow hygiene: no duplicate test/build execution and concise workflow/job names. */
export const checkWorkflowHygiene = (rootDir: string, allowedFiles: ReadonlySet<string>, policy: ResolvedLintStructureConfig): string[] => {
  if (!policy.workflowStageDag) return [];
  const wfDir = path.join(rootDir, '.github', 'workflows');
  if (!fs.existsSync(wfDir) || !fs.statSync(wfDir).isDirectory()) return [];

  const hits: string[] = [];
  for (const entry of fs.readdirSync(wfDir, { withFileTypes: true })) {
    if (!entry.isFile() || !/\.(?:yml|yaml)$/i.test(entry.name)) continue;
    const relPath = `.github/workflows/${entry.name}`;
    if (isAllowedLintFile(relPath, allowedFiles)) continue;

    const parsed = parseWorkflowTopAndJobs(fs.readFileSync(path.join(wfDir, entry.name), 'utf8'));
    if (parsed.topName && parsed.topName.value.length > MAX_WORKFLOW_NAME_CHARS) {
      hits.push(`${relPath}:${parsed.topName.line}: workflow name "${parsed.topName.value}" exceeds ${MAX_WORKFLOW_NAME_CHARS} chars (RFC-001-WORKFLOW-HYGIENE)`);
    }

    const hasSharedBuild = parsed.jobs.some((j) => j.id === 'shared-build' || j.id === 'build');
    let fullBuildJobs = 0;

    for (const job of parsed.jobs) {
      if (job.jobNameLine && JOB_NAME_EXPR_RE.test(job.jobNameLine.text)) {
        hits.push(`${relPath}:${job.jobNameLine.line}: job "${job.id}" name must not embed github.sha or inputs.artifact-name (RFC-001-WORKFLOW-HYGIENE)`);
      }
      if (DUPLICATE_TEST_CHAIN_RE.test(job.body)) {
        hits.push(`${relPath}:${job.line}: job "${job.id}" chains test:run with test:coverage:gate (duplicate test execution; RFC-001-WORKFLOW-HYGIENE)`);
      }
      if (FULL_BUILD_CMD_RE.test(job.body) || (SHARED_BUILD_USE_RE.test(job.body) && !OVERRIDE_BUILD_CMD_RE.test(job.body))) fullBuildJobs += 1;
    }

    if (!entry.name.startsWith('reusable-') && !parsed.isReusable && hasSharedBuild && fullBuildJobs > 1) {
      hits.push(`${relPath}:1: non-reusable workflow executes "npm run build" in ${fullBuildJobs} jobs alongside shared-build/build (RFC-001-WORKFLOW-HYGIENE)`);
    }
  }

  return hits;
};

/** Emits SHOULD warnings when a caller job `name:` matches its callee reusable job `name:` (`<X> / <X>` stutter). */
export const checkWorkflowHygieneWarnings = (rootDir: string, allowedFiles: ReadonlySet<string>, policy: ResolvedLintStructureConfig): string[] => {
  if (!policy.workflowStageDag) return [];
  const wfDir = path.join(rootDir, '.github', 'workflows');
  if (!fs.existsSync(wfDir) || !fs.statSync(wfDir).isDirectory()) return [];

  const parsedByFile = new Map(
    fs.readdirSync(wfDir, { withFileTypes: true })
      .filter((e) => e.isFile() && /\.(?:yml|yaml)$/i.test(e.name))
      .map((e) => [e.name, parseWorkflowTopAndJobs(fs.readFileSync(path.join(wfDir, e.name), 'utf8'))] as const),
  );

  const warnings: string[] = [];
  for (const [fileName, parsed] of parsedByFile) {
    const relPath = `.github/workflows/${fileName}`;
    if (isAllowedLintFile(relPath, allowedFiles)) continue;

    for (const job of parsed.jobs) {
      const calleeFile = job.uses ? CALLEE_WORKFLOW_RE.exec(job.uses)?.[1] : undefined;
      const callee = calleeFile ? parsedByFile.get(calleeFile) : undefined;
      const callerName = job.jobNameLine ? stripQuotes(job.jobNameLine.text) : '';
      if (!callee || !calleeFile || !callerName || !job.jobNameLine) continue;

      for (const cj of callee.jobs) {
        const calleeName = cj.jobNameLine ? stripQuotes(cj.jobNameLine.text) : '';
        if (calleeName && callerName.toLowerCase() === calleeName.toLowerCase()) {
          warnings.push(`${relPath}:${job.jobNameLine.line}: caller job "${job.id}" name "${callerName}" matches callee "${calleeFile}" job "${cj.id}" name "${calleeName}" ("${callerName} / ${calleeName}" stutter; RFC-001 §10.4.1)`);
        }
      }
    }
  }

  return warnings;
};
