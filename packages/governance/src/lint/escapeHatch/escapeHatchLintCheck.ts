import { execFileSync } from 'node:child_process';
import { STDIO_MODE } from '@build-once-spa/contracts/cli';
import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import { loadWaiverRegistry } from '#waivers/waiverRegistry.ts';

interface EscapeEntry {
  readonly key: 'allowedCastFiles' | 'allowedDirs';
  readonly value: string;
  readonly line: number;
}

/** Options for auditing newly added `allowedCastFiles` and `allowedDirs` escape entries. */
export interface EscapeHatchLintOptions {
  readonly baseRef?: string;
  readonly baseText?: string;
  readonly waiversPath?: string;
  readonly now?: Date;
}

const CONFIG_REL_PATH = 'build-once-spa.config.ts';
const TICKET_REF_RE = /(?:#\d+|[A-Z]{2,}-\d+|RFC-\d+|https?:\/\/\S+)/;
const COMMENT_TEXT_RE = /(?:\/\/|\/\*)\s*(.+?)(?:\*\/)?$/;

const readGitText = (rootDir: string, args: readonly string[]): string | undefined => {
  try {
    return execFileSync('git', ['-C', rootDir, ...args], {
      encoding: 'utf8',
      stdio: [STDIO_MODE.IGNORE, STDIO_MODE.PIPE, STDIO_MODE.PIPE],
    });
  } catch {
    return undefined;
  }
};

const extractEscapeEntries = (ts: typeof TsModule, filePath: string, text: string): readonly EscapeEntry[] => {
  const sf = ts.createSourceFile(filePath, text, ts.ScriptTarget.Latest, true);
  const entries: EscapeEntry[] = [];

  const visit = (node: TsModule.Node): void => {
    if (ts.isPropertyAssignment(node) && (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name))) {
      const propName = node.name.text;
      if ((propName === 'allowedCastFiles' || propName === 'allowedDirs') && ts.isArrayLiteralExpression(node.initializer)) {
        for (const elem of node.initializer.elements) {
          if (ts.isStringLiteral(elem) || ts.isNoSubstitutionTemplateLiteral(elem)) {
            const line = sf.getLineAndCharacterOfPosition(elem.getStart(sf)).line + 1;
            entries.push({ key: propName, value: elem.text, line });
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  };

  visit(sf);
  return entries;
};

const hasInlineRationale = (lines: readonly string[], lineNum: number): boolean => {
  const candidates = [lines[lineNum - 1] ?? '', lines[lineNum - 2] ?? ''];
  for (const raw of candidates) {
    const match = COMMENT_TEXT_RE.exec(raw);
    if (!match?.[1]) continue;
    const comment = match[1].trim();
    if (!TICKET_REF_RE.test(comment)) continue;
    const withoutTicket = comment.replace(new RegExp(TICKET_REF_RE.source, 'g'), '').replace(/[:\-\s,]+/g, ' ').trim();
    if (/[a-zA-Z]{2,}/.test(withoutTicket)) return true;
  }
  return false;
};

const hasActiveEscapeWaiver = (
  rootDir: string,
  entry: EscapeEntry,
  options?: EscapeHatchLintOptions,
): boolean => {
  const registry = loadWaiverRegistry({
    rootDir,
    ...(options?.waiversPath === undefined ? {} : { waiversPath: options.waiversPath }),
    ...(options?.now === undefined ? {} : { now: options.now }),
  });
  if (!registry.ok) return false;
  return registry.activeWaivers.some((w) => {
    const ruleMatches = w.ruleId === 'RFC-001-ESCAPE-HATCH' || w.ruleId === entry.key;
    if (!ruleMatches) return false;
    return w.scope === entry.value || w.scope === CONFIG_REL_PATH || w.reason.includes(entry.value);
  });
};

const resolveBaselineText = (rootDir: string, options?: EscapeHatchLintOptions): string | undefined => {
  if (options?.baseText !== undefined) return options.baseText;
  if (readGitText(rootDir, ['rev-parse', '--is-inside-work-tree'])?.trim() !== 'true') return undefined;

  const baseRef = options?.baseRef ?? 'origin/main';
  if (readGitText(rootDir, ['rev-parse', '--verify', baseRef]) !== undefined) {
    return readGitText(rootDir, ['show', `${baseRef}:${CONFIG_REL_PATH}`]) ?? '';
  }
  if (readGitText(rootDir, ['rev-parse', '--verify', 'HEAD']) !== undefined) {
    return readGitText(rootDir, ['show', `HEAD:${CONFIG_REL_PATH}`]) ?? '';
  }
  return '';
};

/** Fails closed when `allowedCastFiles` or `allowedDirs` entries are added without rationale and ticket reference. */
export const checkEscapeHatchConfig = (
  ts: typeof TsModule,
  rootDir: string,
  options?: EscapeHatchLintOptions,
): string[] => {
  const configPath = path.join(rootDir, CONFIG_REL_PATH);
  if (!fs.existsSync(configPath)) return [];

  const baseText = resolveBaselineText(rootDir, options);
  if (baseText === undefined) return [];

  const currentText = fs.readFileSync(configPath, 'utf8');
  const baseEntries = new Set(extractEscapeEntries(ts, configPath, baseText).map((e) => `${e.key}:${e.value}`));
  const currentEntries = extractEscapeEntries(ts, configPath, currentText);
  const lines = currentText.split(/\r?\n/);

  const violations: string[] = [];
  for (const entry of currentEntries) {
    if (baseEntries.has(`${entry.key}:${entry.value}`)) continue;
    if (hasInlineRationale(lines, entry.line) || hasActiveEscapeWaiver(rootDir, entry, options)) continue;
    violations.push(
      `${CONFIG_REL_PATH}:${entry.line}: unapproved ${entry.key} escape entry "${entry.value}" added without explicit waiver rationale and ticket reference (RFC-001-ESCAPE-HATCH)`,
    );
  }
  return violations;
};
