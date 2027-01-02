import fs from 'node:fs';
import path from 'node:path';
import type { ResolvedLintStructureConfig } from '../config/types/structurePolicy.ts';
import { isAllowedLintFile } from './lintPathUtils.ts';

const BUILD_VERIFY_JOB_RE = /(?:verify|build|test|lint|check|gate|typecheck)/i;
const DEPLOY_PUBLISH_JOB_RE = /(?:deploy|publish|release|sync-root)/i;
const CLEANUP_ROLLBACK_JOB_RE = /(?:cleanup|rollback)/i;

interface ParsedWorkflowJob {
  readonly id: string;
  readonly line: number;
  hasNeeds: boolean;
  ifLine: string;
}

const parseWorkflowJobs = (content: string): ParsedWorkflowJob[] => {
  const jobs: ParsedWorkflowJob[] = [];
  let inJobs = false;
  let current: ParsedWorkflowJob | null = null;
  const lines = content.split('\n');

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? '';
    if (/^jobs:\s*$/.test(line)) {
      inJobs = true;
      continue;
    }
    if (inJobs && /^[a-zA-Z0-9_-]+:/.test(line)) break;
    if (!inJobs) continue;

    const jobMatch = /^ {2}([a-zA-Z0-9_-]+):\s*(?:#.*)?$/.exec(line);
    if (jobMatch?.[1]) {
      current = {
        id: jobMatch[1],
        line: i + 1,
        hasNeeds: false,
        ifLine: '',
      };
      jobs.push(current);
      continue;
    }

    if (current && /^ {4}needs:/.test(line)) current.hasNeeds = true;
    else if (current && /^ {4}if:/.test(line)) current.ifLine = line;
  }

  return jobs;
};

/** Verifies deploy/publish workflow jobs declare `needs:` on prerequisite build/verify stages and fail closed. */
export const checkWorkflowStageDag = (
  rootDir: string,
  allowedFiles: ReadonlySet<string>,
  policy: ResolvedLintStructureConfig,
): string[] => {
  if (!policy.workflowStageDag) return [];

  const wfDir = path.join(rootDir, '.github', 'workflows');
  if (!fs.existsSync(wfDir) || !fs.statSync(wfDir).isDirectory()) return [];

  const hits: string[] = [];
  for (const entry of fs.readdirSync(wfDir, { withFileTypes: true })) {
    if (!entry.isFile() || !/\.(?:yml|yaml)$/i.test(entry.name) || entry.name.startsWith('reusable-')) continue;

    const relPath = `.github/workflows/${entry.name}`;
    if (isAllowedLintFile(relPath, allowedFiles)) continue;

    const jobs = parseWorkflowJobs(fs.readFileSync(path.join(wfDir, entry.name), 'utf8'));
    if (!jobs.some((j) => BUILD_VERIFY_JOB_RE.test(j.id))) continue;

    for (const job of jobs) {
      if (!DEPLOY_PUBLISH_JOB_RE.test(job.id) || CLEANUP_ROLLBACK_JOB_RE.test(job.id)) continue;

      if (!job.hasNeeds) {
        hits.push(`${relPath}:${job.line}: deploy/publish job "${job.id}" must declare needs: on prerequisite build/verify gates (RFC-001-WORKFLOW-STAGE-DAG)`);
      }

      const unsafeAlways = job.ifLine.includes('always()') && !job.ifLine.includes('needs.') && !job.ifLine.includes('closed');
      if (unsafeAlways) {
        hits.push(`${relPath}:${job.line}: deploy/publish job "${job.id}" must fail closed instead of advancing on always() (RFC-001-WORKFLOW-STAGE-DAG)`);
      }
    }
  }

  return hits;
};
