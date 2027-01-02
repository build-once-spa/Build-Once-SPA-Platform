import fs from 'node:fs';
import path from 'node:path';
import { MERMAID_CHECK_MODE, MERMAID_DIAGRAM_KIND } from './enums.ts';
import { checkMermaidLine } from './mermaidLineCheck.ts';
import { detectDiagramKind, type MermaidDiagramKind } from './sequenceDiagramCheck.ts';
import type { MermaidMobileSafeOptions, MermaidMobileSafeResult, MermaidViolation } from './types.ts';

const DEFAULT_SKIP_DIRS: ReadonlySet<string> = new Set([
  'node_modules', '.git', 'dist', 'dist-lib', 'dist-legacy', 'dist-packages', 'dist-workbench', 'coverage', 'cdk.out',
]);
const SUBGRAPH_START_RE = /^\s*subgraph\b/i;
const SUBGRAPH_END_RE = /^\s*end\s*$/i;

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
  if (mode === MERMAID_CHECK_MODE.OFF) return {
    ok: true,
    filesScanned: 0,
    blocksScanned: 0,
    violations: [],
    warnings: [],
  };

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
    ? {
      ok: true,
      filesScanned: files.length,
      blocksScanned,
      violations: [],
      warnings: hits,
    }
    : {
      ok: hits.length === 0,
      filesScanned: files.length,
      blocksScanned,
      violations: hits,
      warnings: [],
    };
};
