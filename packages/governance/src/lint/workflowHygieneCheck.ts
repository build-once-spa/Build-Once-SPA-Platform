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

interface ParsedHygieneJob {
  readonly id: string;
  readonly line: number;
  readonly body: string;
  readonly jobNameLine?: { readonly line: number; readonly text: string };
}

const parseWorkflowTopAndJobs = (content: string): {
  topName?: { readonly line: number; readonly value: string };
  isReusable: boolean;
  jobs: ParsedHygieneJob[];
} => {
  const lines = content.split('\n');
  let topName: { readonly line: number; readonly value: string } | undefined;
  let isReusable = false;
  let inJobs = false;

  let currentId = '';
  let currentLine = 0;
  let currentBody: string[] = [];
  let currentNameLine: { readonly line: number; readonly text: string } | undefined;
  const jobs: ParsedHygieneJob[] = [];

  const flushJob = (): void => {
    if (!currentId) return;
    jobs.push({ id: currentId, line: currentLine, body: currentBody.join('\n'), ...(currentNameLine ? { jobNameLine: currentNameLine } : {}) });
  };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? '';
    if (!inJobs) {
      const nameMatch = /^name:\s*(.+?)\s*$/.exec(line);
      if (nameMatch?.[1] && !topName) {
        topName = { line: i + 1, value: nameMatch[1].replace(/^['"]|['"]$/g, '') };
      }
      if (/^\s*workflow_call\s*:/.test(line)) isReusable = true;
      if (/^jobs:\s*$/.test(line)) inJobs = true;
      continue;
    }

    if (/^[a-zA-Z0-9_-]+:/.test(line)) break;
    const jobMatch = /^ {2}([a-zA-Z0-9_-]+):\s*(?:#.*)?$/.exec(line);
    if (jobMatch?.[1]) {
      flushJob();
      currentId = jobMatch[1];
      currentLine = i + 1;
      currentBody = [];
      currentNameLine = undefined;
      continue;
    }
    if (!currentId) continue;

    currentBody.push(line);
    const jobNameMatch = /^ {4}name:\s*(.+?)\s*$/.exec(line);
    if (jobNameMatch?.[1]) currentNameLine = { line: i + 1, text: jobNameMatch[1] };
  }

  flushJob();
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
      const callsSharedBuild = SHARED_BUILD_USE_RE.test(job.body) && !OVERRIDE_BUILD_CMD_RE.test(job.body);
      if (FULL_BUILD_CMD_RE.test(job.body) || callsSharedBuild) fullBuildJobs += 1;
    }

    if (!entry.name.startsWith('reusable-') && !parsed.isReusable && hasSharedBuild && fullBuildJobs > 1) {
      hits.push(`${relPath}:1: non-reusable workflow executes "npm run build" in ${fullBuildJobs} jobs alongside shared-build/build (RFC-001-WORKFLOW-HYGIENE)`);
    }
  }

  return hits;
};
