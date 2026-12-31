import fs from 'node:fs';
import path from 'node:path';
import { MERMAID_CHECK_MODE, MERMAID_DIAGRAM_KIND, MERMAID_VIOLATION_CODE } from './enums.ts';
import { checkSequenceDiagramLine, detectDiagramKind, type MermaidDiagramKind } from './sequenceDiagramCheck.ts';
import type { MermaidMobileSafeOptions, MermaidMobileSafeResult, MermaidViolation } from './types.ts';

const DEFAULT_SKIP_DIRS: ReadonlySet<string> = new Set([
  'node_modules', '.git', 'dist', 'dist-lib', 'dist-legacy', 'dist-packages', 'dist-workbench', 'coverage', 'cdk.out',
]);
const HTML_TAG_RE = /<\/?(?:br|b|i|u|s|p|strong|em|span|div|sub|sup|code|pre|small|big|font|hr|ul|ol|li|table|tr|td|th)\b[^>]*>/i;
const RAW_NEWLINE_RE = /\\n/;
const EDGE_LABEL_RE = /(?:-->|-.->|==>|---|-\.-)\s*\|([^|\n]+)\|/g;
const EDGE_PUNCTUATION_RE = /[()[\]{}:;/&<>]/;
const SUBGRAPH_START_RE = /^\s*subgraph\b/i;
const SUBGRAPH_END_RE = /^\s*end\s*$/i;
const INNER_DIRECTION_RE = /^\s*direction\s+(?:TB|TD|BT|RL|LR)\b/i;
const NON_ASCII_OPERATOR_RE = /[→←—≤≥]/;

const checkMermaidLine = (
  file: string,
  lineNum: number,
  raw: string,
  subgraphDepth: number,
  diagramKind: MermaidDiagramKind,
): MermaidViolation[] => {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('%%')) return [];
  const hits: MermaidViolation[] = [];

  if (HTML_TAG_RE.test(trimmed)) {
    hits.push({ file, line: lineNum, code: MERMAID_VIOLATION_CODE.HTML_TAG, message: `${file}:${lineNum}: HTML tag inside Mermaid block breaks Android rendering` });
  }
  if (RAW_NEWLINE_RE.test(trimmed)) {
    hits.push({ file, line: lineNum, code: MERMAID_VIOLATION_CODE.RAW_NEWLINE_ESCAPE, message: `${file}:${lineNum}: raw \\n escape inside Mermaid label breaks mobile rendering` });
  }

  if (diagramKind !== MERMAID_DIAGRAM_KIND.SEQUENCE) {
    for (const match of trimmed.matchAll(EDGE_LABEL_RE)) {
      const label = (match[1] ?? '').trim();
      if (!label) continue;
      const isQuoted = label.startsWith('"') && label.endsWith('"') && label.length >= 2;
      const inner = isQuoted ? label.slice(1, -1) : label;
      if (isQuoted && EDGE_PUNCTUATION_RE.test(inner)) {
        hits.push({ file, line: lineNum, code: MERMAID_VIOLATION_CODE.QUOTED_EDGE_PUNCTUATION, message: `${file}:${lineNum}: quoted edge label |${label}| contains / or special punctuation unsafe on mobile Mermaid` });
      } else if (!isQuoted && EDGE_PUNCTUATION_RE.test(label)) {
        hits.push({ file, line: lineNum, code: MERMAID_VIOLATION_CODE.UNQUOTED_EDGE_PUNCTUATION, message: `${file}:${lineNum}: unquoted special punctuation in Mermaid edge label |${label}|` });
      }
    }
  } else {
    hits.push(...checkSequenceDiagramLine(file, lineNum, trimmed));
  }

  if (subgraphDepth > 0 && INNER_DIRECTION_RE.test(trimmed)) {
    hits.push({ file, line: lineNum, code: MERMAID_VIOLATION_CODE.INNER_SUBGRAPH_DIRECTION, message: `${file}:${lineNum}: inner direction directive inside subgraph is unsafe on mobile Mermaid` });
  }
  if (NON_ASCII_OPERATOR_RE.test(trimmed)) {
    hits.push({ file, line: lineNum, code: MERMAID_VIOLATION_CODE.NON_ASCII_OPERATOR, message: `${file}:${lineNum}: non-ASCII Mermaid operator (use ASCII ->, --, <=, >=)` });
  }

  return hits;
};

/** Scans a single Markdown string for Android/mobile-unsafe Mermaid syntax. */
export const checkMermaidMobileSafeInMarkdown = (
  content: string,
  filePath: string,
): { readonly blocksScanned: number; readonly violations: readonly MermaidViolation[] } => {
  const lines = content.split(/\r?\n/);
  const violations: MermaidViolation[] = [];
  let inMermaid = false;
  let blocksScanned = 0;
  let subgraphDepth = 0;
  let diagramKind: MermaidDiagramKind = MERMAID_DIAGRAM_KIND.UNKNOWN;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? '';
    const trimmed = line.trim();

    if (!inMermaid && /^```mermaid\b/i.test(trimmed)) {
      inMermaid = true;
      blocksScanned += 1;
      subgraphDepth = 0;
      diagramKind = MERMAID_DIAGRAM_KIND.UNKNOWN;
      continue;
    }

    if (inMermaid && /^```/.test(trimmed)) {
      inMermaid = false;
      subgraphDepth = 0;
      diagramKind = MERMAID_DIAGRAM_KIND.UNKNOWN;
      continue;
    }

    if (!inMermaid) continue;
    if (trimmed && !trimmed.startsWith('%%')) {
      diagramKind = detectDiagramKind(trimmed, diagramKind);
    }
    violations.push(...checkMermaidLine(filePath, i + 1, line, subgraphDepth, diagramKind));
    if (SUBGRAPH_START_RE.test(trimmed)) subgraphDepth += 1;
    else if (SUBGRAPH_END_RE.test(trimmed) && subgraphDepth > 0) subgraphDepth -= 1;
  }

  return { blocksScanned, violations };
};

const collectMarkdownFiles = (rootDir: string, skipDirs: ReadonlySet<string>): string[] => {
  const results: string[] = [];

  const walk = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!skipDirs.has(entry.name)) walk(path.join(dir, entry.name));
      } else if (entry.isFile() && entry.name.endsWith('.md')) {
        results.push(path.join(dir, entry.name));
      }
    }
  };

  walk(rootDir);
  return results;
};

/** Scans Markdown files under `rootDir` for Android/mobile-unsafe Mermaid blocks. */
export const checkMermaidMobileSafe = (rootDir: string, options?: MermaidMobileSafeOptions): MermaidMobileSafeResult => {
  const mode = options?.mode ?? MERMAID_CHECK_MODE.ERROR;
  if (mode === MERMAID_CHECK_MODE.OFF) return { ok: true, filesScanned: 0, blocksScanned: 0, violations: [], warnings: [] };

  const files = collectMarkdownFiles(rootDir, options?.skipDirs ?? DEFAULT_SKIP_DIRS);
  const hits: MermaidViolation[] = [];
  let blocksScanned = 0;

  for (const filePath of files) {
    const rel = path.relative(rootDir, filePath).replace(/\\/g, '/');
    const res = checkMermaidMobileSafeInMarkdown(fs.readFileSync(filePath, 'utf8'), rel);
    blocksScanned += res.blocksScanned;
    hits.push(...res.violations);
  }

  return mode === MERMAID_CHECK_MODE.WARN
    ? { ok: true, filesScanned: files.length, blocksScanned, violations: [], warnings: hits }
    : { ok: hits.length === 0, filesScanned: files.length, blocksScanned, violations: hits, warnings: [] };
};
