import path from 'node:path';

interface ParsedWorkflowJob { id: string; name?: string; uses?: string; }

/** Parsed GitHub Actions workflow metadata and job definitions. */
export interface ParsedWorkflow { fileName: string; name?: string; jobs: ParsedWorkflowJob[]; }

const stripYamlScalar = (raw: string): string => {
  const t = raw.trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) return t.slice(1, -1).trim();

  const c = t.indexOf(' #');
  return (c >= 0 ? t.slice(0, c) : t).trim();
};

/** Parses workflow name and job definitions (`id`, `name`, `uses`) from a GitHub Actions YAML file. */
export const parseWorkflowFile = (fileName: string, content: string): ParsedWorkflow => {
  let workflowName: string | undefined;
  let inJobs = false, jobIndent = -1, propIndent = -1;
  let currentJob: ParsedWorkflowJob | undefined;
  const jobs: ParsedWorkflowJob[] = [];

  for (const rawLine of content.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const indent = rawLine.length - rawLine.trimStart().length;

    if (indent === 0) {
      inJobs = trimmed === 'jobs:';
      currentJob = undefined;
      if (trimmed.startsWith('name:')) workflowName = stripYamlScalar(trimmed.slice(5)) || workflowName;
      continue;
    }

    if (!inJobs) continue;
    if (jobIndent === -1) jobIndent = indent;

    if (indent === jobIndent) {
      const m = /^([A-Za-z0-9_-]+):\s*(?:#.*)?$/.exec(trimmed);
      if (m?.[1]) {
        currentJob = { id: m[1] };
        jobs.push(currentJob);
        propIndent = -1;
      }
      continue;
    }

    if (!currentJob || indent < jobIndent || trimmed.startsWith('-')) continue;
    if (propIndent === -1) propIndent = indent;
    if (indent !== propIndent) continue;

    if (trimmed.startsWith('name:')) {
      const v = stripYamlScalar(trimmed.slice(5));
      if (v) currentJob.name = v;
    }
    else if (trimmed.startsWith('uses:')) {
      const v = stripYamlScalar(trimmed.slice(5));
      if (v) currentJob.uses = v;
    }
  }

  return { fileName, ...(workflowName !== undefined ? { name: workflowName } : {}), jobs };
};

/** Collects all check-run context names declared by workflows and reusable workflow calls. */
export const collectDeclaredCheckContexts = (workflows: readonly ParsedWorkflow[]): { exact: Set<string>; remotePrefixes: string[] } => {
  const byFile = new Map(workflows.map((wf) => [wf.fileName, wf]));
  const exact = new Set<string>();
  const remotePrefixes: string[] = [];

  for (const wf of workflows) {
    for (const job of wf.jobs) {
      const callerLabel = job.name ?? job.id;
      exact.add(callerLabel);
      exact.add(job.id);
      if (wf.name) exact.add(`${wf.name} / ${callerLabel}`);
      if (!job.uses) continue;

      if (!job.uses.startsWith('./.github/workflows/')) {
        remotePrefixes.push(`${callerLabel} / `, `${job.id} / `);
        continue;
      }

      const targetFile = path.basename(job.uses.slice('./.github/workflows/'.length).split('@')[0] ?? '');
      for (const sub of byFile.get(targetFile)?.jobs ?? []) {
        const subLabel = sub.name ?? sub.id;
        exact.add(`${callerLabel} / ${subLabel}`);
        exact.add(`${job.id} / ${subLabel}`);
        exact.add(`${callerLabel} / ${sub.id}`);
      }
    }
  }

  return { exact, remotePrefixes };
};
