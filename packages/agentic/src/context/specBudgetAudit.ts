import fs from 'node:fs';
import path from 'node:path';

/** Default maximum byte budget for `SKILL.md` and `modules/*.md` spec files (12 KiB). */
export const DEFAULT_SPEC_MAX_BYTES = 12288;

/** Default maximum line budget for compact `SKILL.md` and `modules/*.md` spec files. */
export const DEFAULT_SPEC_MAX_LINES = 150;

/** Byte and line measurement for a single `SKILL.md` or `modules/*.md` file. */
export interface SpecBudgetFileEntry {
  readonly path: string;
  readonly kind: 'module' | 'skill';
  readonly bytes: number;
  readonly lines: number;
  readonly withinBudget: boolean;
  readonly overBytes: number;
  readonly overLines: number;
}

/** Result of auditing `SKILL.md` and `modules/*.md` against spec-vs-reference byte/line budgets. */
export interface SpecBudgetAuditReport {
  readonly ok: boolean;
  readonly maxBytes: number;
  readonly maxLines: number;
  readonly checkedCount: number;
  readonly files: readonly SpecBudgetFileEntry[];
  readonly violations: readonly SpecBudgetFileEntry[];
}

const collectMarkdownFiles = (rootDir: string): { readonly absPath: string; readonly relPath: string; readonly kind: 'module' | 'skill' }[] => {
  const collected: { readonly absPath: string; readonly relPath: string; readonly kind: 'module' | 'skill' }[] = [];

  const moduleDirs = [
    path.join(rootDir, 'packages', 'agentic', 'base-context', 'modules'),
    path.join(rootDir, 'base-context', 'modules'),
    path.join(rootDir, '.ai', 'modules'),
    path.join(rootDir, 'modules'),
  ];

  const seen = new Set<string>();
  for (const dir of moduleDirs) {
    if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) continue;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.endsWith('.md')) continue;
      const absPath = path.join(dir, entry.name);
      if (seen.has(absPath)) continue;
      seen.add(absPath);
      collected.push({
        absPath,
        relPath: path.relative(rootDir, absPath) || absPath,
        kind: 'module',
      });
    }
  }

  const skillRoots = [
    path.join(rootDir, 'packages', 'agentic', 'skills'),
    path.join(rootDir, 'skills'),
  ];

  for (const dir of skillRoots) {
    if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) continue;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const skillFile = path.join(dir, entry.name, 'SKILL.md');
      if (!fs.existsSync(skillFile) || seen.has(skillFile)) continue;
      seen.add(skillFile);
      collected.push({
        absPath: skillFile,
        relPath: path.relative(rootDir, skillFile) || skillFile,
        kind: 'skill',
      });
    }
  }

  return collected.sort((a, b) => a.relPath.localeCompare(b.relPath));
};

/** Audits `SKILL.md` and `modules/*.md` files against compact spec-vs-reference byte/line budgets. */
export const auditSpecVsReferenceBudgets = (options: {
  readonly rootDir: string;
  readonly maxBytes?: number;
  readonly maxLines?: number;
}): SpecBudgetAuditReport => {
  const maxBytes = options.maxBytes ?? DEFAULT_SPEC_MAX_BYTES;
  const maxLines = options.maxLines ?? DEFAULT_SPEC_MAX_LINES;
  const targets = collectMarkdownFiles(options.rootDir);

  const files: SpecBudgetFileEntry[] = targets.map((target) => {
    const content = fs.readFileSync(target.absPath, 'utf8');
    const bytes = Buffer.byteLength(content, 'utf8');
    const lines = content.split('\n').length;
    const overBytes = Math.max(0, bytes - maxBytes);
    const overLines = Math.max(0, lines - maxLines);

    return {
      path: target.relPath,
      kind: target.kind,
      bytes,
      lines,
      withinBudget: overBytes === 0 && overLines === 0,
      overBytes,
      overLines,
    };
  });

  const violations = files.filter((f) => !f.withinBudget);
  return {
    ok: violations.length === 0,
    maxBytes,
    maxLines,
    checkedCount: files.length,
    files,
    violations,
  };
};

/** Formats a `SpecBudgetAuditReport` into concise human-readable text. */
export const formatSpecBudgetReport = (report: SpecBudgetAuditReport): string => {
  const header = `spec-budget: checked ${report.checkedCount} file(s) (max ${report.maxBytes} B, ${report.maxLines} lines), ${report.violations.length} violation(s)`;
  if (report.violations.length === 0) return header;

  const lines = report.violations.map(
    (v) => `  OVER ${v.path} (${v.kind}): ${v.bytes} B (+${v.overBytes} B), ${v.lines} lines (+${v.overLines})`,
  );
  return [header, ...lines].join('\n');
};
