import fs from 'node:fs';
import path from 'node:path';

/** Snapshot of a GitHub issue evaluated for assign-at-work-start drift (`RFC-001-ASSIGN-AT-WORK-START`). */
export interface AssignedIssueRecord {
  readonly number: number;
  readonly title: string;
  readonly assignees: readonly string[];
  readonly labels: readonly string[];
  readonly hasOpenPr?: boolean;
  readonly state?: string;
}

/** Classification report separating active in-flight issues from unstarted backlog candidates. */
export interface AssignmentDriftReport {
  readonly ok: boolean;
  readonly active: readonly AssignedIssueRecord[];
  readonly unstartedCandidates: readonly AssignedIssueRecord[];
  readonly totalAssigned: number;
  readonly findings: readonly string[];
}

const ACTIVE_DELIVERY_LABELS: ReadonlySet<string> = new Set([
  'delivery:in-progress',
  'delivery:pr-checks-running',
  'delivery:ready-for-review',
  'delivery:merged-pending-prod',
]);

const EMPTY_YAML_VALUES: ReadonlySet<string> = new Set(['[]', '""', "''", 'null', '~']);
const ASSIGNEES_KEY_RE = /^([ \t]*)assignees\s*:\s*(.*)$/;

const hasYamlListItems = (lines: readonly string[], startIndex: number, baseIndent: number): boolean => {
  for (let i = startIndex + 1; i < lines.length; i += 1) {
    const raw = lines[i] ?? '';
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const indent = raw.length - raw.trimStart().length;
    if (indent <= baseIndent && !trimmed.startsWith('-')) return false;

    return trimmed.startsWith('-');
  }

  return false;
};

const extractYamlLines = (content: string, isMarkdown: boolean): readonly { readonly line: string; readonly lineNo: number }[] => {
  const lines = content.split('\n');
  if (!isMarkdown) return lines.map((line, idx) => ({ line, lineNo: idx + 1 }));

  if ((lines[0] ?? '').trim() !== '---') return [];
  const endIdx = lines.findIndex((line, idx) => idx > 0 && line.trim() === '---');
  if (endIdx < 0) return [];

  return lines.slice(1, endIdx).map((line, idx) => ({ line, lineNo: idx + 2 }));
};

const scanTemplateFile = (fullPath: string, relPath: string): string[] => {
  const content = fs.readFileSync(fullPath, 'utf8');
  const isMarkdown = relPath.toLowerCase().endsWith('.md');
  const entries = extractYamlLines(content, isMarkdown);
  const rawLines = entries.map((entry) => entry.line);
  const hits: string[] = [];

  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    if (!entry) continue;

    const trimmed = entry.line.trim();
    if (trimmed.startsWith('#')) continue;

    const match = ASSIGNEES_KEY_RE.exec(entry.line);
    if (!match) continue;

    const indentLen = (match[1] ?? '').length;
    const value = (match[2] ?? '').replace(/#.*$/, '').trim();
    const isEmptyScalar = value.length === 0 ? !hasYamlListItems(rawLines, i, indentLen) : EMPTY_YAML_VALUES.has(value.toLowerCase());

    if (!isEmptyScalar) {
      hits.push(
        `${relPath}:${entry.lineNo}: issue template must not hardcode assignees at creation; assign only when work starts (RFC-001-ASSIGN-AT-WORK-START)`,
      );
    }
  }

  return hits;
};

/** Checks `.github/ISSUE_TEMPLATE/*.{yml,yaml,md}` and `config.yml` for hardcoded `assignees:` auto-assignment. */
export const checkAssignAtStartTemplates = (rootDir: string): string[] => {
  const templateDir = path.join(rootDir, '.github', 'ISSUE_TEMPLATE');
  if (!fs.existsSync(templateDir) || !fs.statSync(templateDir).isDirectory()) return [];

  const hits: string[] = [];
  for (const entry of fs.readdirSync(templateDir, { withFileTypes: true })) {
    if (!entry.isFile() || !/\.(?:ya?ml|md)$/i.test(entry.name)) continue;

    const relPath = `.github/ISSUE_TEMPLATE/${entry.name}`;
    hits.push(...scanTemplateFile(path.join(templateDir, entry.name), relPath));
  }

  return hits;
};

const isActiveAssignedIssue = (issue: AssignedIssueRecord): boolean => {
  if (issue.hasOpenPr === true) return true;

  return issue.labels.some((label) => ACTIVE_DELIVERY_LABELS.has(label.trim().toLowerCase()));
};

/** Classifies open assigned issues into active in-flight work vs unstarted backlog candidates for human review. */
export const auditUnstartedAutoAssignedIssues = (issues: readonly AssignedIssueRecord[]): AssignmentDriftReport => {
  const active: AssignedIssueRecord[] = [];
  const unstartedCandidates: AssignedIssueRecord[] = [];
  const findings: string[] = [];

  for (const issue of issues) {
    if (issue.state !== undefined && issue.state.toLowerCase() !== 'open') continue;
    if (issue.assignees.length === 0) continue;

    if (isActiveAssignedIssue(issue)) {
      active.push(issue);
      continue;
    }

    unstartedCandidates.push(issue);
    findings.push(
      `#${issue.number}: "${issue.title}" assigned to [${issue.assignees.join(', ')}] has no active delivery label or open PR; review for Zone 1 unassignment (RFC-001-ASSIGN-AT-WORK-START)`,
    );
  }

  return {
    ok: unstartedCandidates.length === 0,
    active,
    unstartedCandidates,
    totalAssigned: active.length + unstartedCandidates.length,
    findings,
  };
};
