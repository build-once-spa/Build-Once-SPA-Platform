import fs from 'node:fs';
import path from 'node:path';
import type { HandoffCheckFinding, WorktreeEntry } from './types/ledger.ts';

const REQUIRED_SECTION_GROUPS: readonly { readonly label: string; readonly pattern: RegExp }[] = [
  { label: 'Active Handoff / In-flight work', pattern: /^#{2,3}\s+(?:active\s+handoff|in-flight\s+work|in\s+flight)\b/im },
  { label: 'Next steps / Queue', pattern: /^#{2,3}\s+(?:\d+\.\s*)?(?:next\s+steps|exact\s+ordered\s+next\s+queue|next\s+queue|in-flight\s+work)\b/im },
  { label: 'Constraints / Verification', pattern: /^#{2,3}\s+(?:\d+\.\s*)?(?:hard\s+standing\s+constraints|never-do\s+constraints|verification\s*&\s*provenance|constraints)\b/im },
];

/** Parses the top `Updated: <ISO-8601>` header from `HANDOFF.md`. */
export const parseHandoffUpdatedHeader = (
  markdown: string,
): { readonly raw: string; readonly iso: string | null; readonly ms: number | null } | null => {
  const match = /^Updated:\s*([^\s—]+)/im.exec(markdown);
  if (!match || !match[1]) return null;

  const raw = match[1].trim();
  const parsedMs = Date.parse(raw);
  if (!Number.isFinite(parsedMs)) {
    return { raw, iso: null, ms: null };
  }

  return { raw, iso: new Date(parsedMs).toISOString(), ms: parsedMs };
};

/** Checks that required ledger sections exist and contain non-empty content. */
export const checkHandoffRequiredSections = (markdown: string): readonly HandoffCheckFinding[] => {
  const findings: HandoffCheckFinding[] = [];

  for (const group of REQUIRED_SECTION_GROUPS) {
    const match = group.pattern.exec(markdown);
    if (!match) {
      findings.push({
        code: 'HANDOFF_MISSING_SECTION',
        severity: 'error',
        message: `Missing required handoff ledger section: ${group.label}.`,
      });
      continue;
    }

    const headingHashes = /^(#{1,3})/.exec(match[0].trimStart())?.[1] ?? '##';
    const afterHeading = markdown.slice(match.index + match[0].length);
    const nextSameOrHigher = new RegExp(`\\r?\\n#{1,${headingHashes.length}}\\s+`);

    const nextHeadingIdx = afterHeading.search(nextSameOrHigher);
    const body = (nextHeadingIdx === -1 ? afterHeading : afterHeading.slice(0, nextHeadingIdx)).trim();
    if (body.length === 0) {
      findings.push({
        code: 'HANDOFF_MISSING_SECTION',
        severity: 'error',
        message: `Required handoff ledger section is empty: ${group.label}.`,
      });
    }
  }

  return findings;
};

/** Verifies sibling `HANDOFF.pdf` exists, has `%PDF-` header, and is at least as fresh as `HANDOFF.md`. */
export const checkSiblingHandoffPdf = (
  pdfPath: string,
  mdMtimeMs: number,
): readonly HandoffCheckFinding[] => {
  if (!fs.existsSync(pdfPath)) {
    return [{
      code: 'HANDOFF_PDF_MISSING',
      severity: 'error',
      message: `Missing sibling PDF: ${path.basename(pdfPath)}. Run \`build-once-agentic handoff checkpoint\`.`,
      path: pdfPath,
    }];
  }

  const stat = fs.statSync(pdfPath);
  const fd = fs.openSync(pdfPath, 'r');
  const headerBuf = Buffer.alloc(5);
  let bytesRead = 0;

  try {
    bytesRead = fs.readSync(fd, headerBuf, 0, 5, 0);
  } finally {
    fs.closeSync(fd);
  }

  if (bytesRead < 5 || headerBuf.toString('ascii', 0, 5) !== '%PDF-') {
    return [{
      code: 'HANDOFF_PDF_INVALID',
      severity: 'error',
      message: `Sibling PDF does not start with %PDF- header: ${path.basename(pdfPath)}.`,
      path: pdfPath,
    }];
  }

  if (stat.mtimeMs < mdMtimeMs) {
    return [{
      code: 'HANDOFF_PDF_STALE',
      severity: 'error',
      message: `Sibling PDF is older than HANDOFF.md (${new Date(stat.mtimeMs).toISOString()} < ${new Date(mdMtimeMs).toISOString()}).`,
      path: pdfPath,
    }];
  }

  return [];
};

/** Cross-checks linked `git worktree` entries against `HANDOFF.md` contents. */
export const findUnrecordedWorktrees = (
  markdown: string,
  worktrees: readonly WorktreeEntry[],
): readonly WorktreeEntry[] => {
  return worktrees.filter((wt) => {
    if (wt.isMain || wt.isBare) return false;
    const base = path.basename(wt.path);
    const hasPath = markdown.includes(wt.path) || (base.length > 0 && markdown.includes(base));
    const hasBranch = wt.branch !== null && wt.branch.length > 0 && markdown.includes(wt.branch);
    return !hasPath && !hasBranch;
  });
};
