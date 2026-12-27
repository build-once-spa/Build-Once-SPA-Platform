import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_LINT_CONFIG } from '../config/defaults.ts';
import type { RfcRuleSpec, RfcScoreFinding } from './rfcScoreTypes.ts';

function globToRegExp(glob: string): RegExp {
  const escaped = glob
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*\//g, '__GLOBSTAR_SLASH__')
    .replace(/\*\*/g, '__GLOBSTAR__')
    .replace(/\*/g, '[^/]*')
    .replace(/\?/g, '[^/]')
    .replace(/__GLOBSTAR_SLASH__/g, '(?:.*/)?')
    .replace(/__GLOBSTAR__/g, '.*');
  return new RegExp(`^${escaped}$`);
}

export function matchesGlobPatterns(
  relPath: string,
  includes: readonly string[],
  excludes: readonly string[] = [],
): boolean {
  const norm = relPath.replace(/\\/g, '/');
  const included = includes.some((p) => globToRegExp(p).test(norm));
  if (!included) return false;
  return !excludes.some((p) => globToRegExp(p).test(norm));
}

function walkRepoFiles(
  rootDir: string,
  skipDirs: ReadonlySet<string>,
  dir = rootDir,
  out: string[] = [],
): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skipDirs.has(entry.name)) continue;

    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkRepoFiles(rootDir, skipDirs, full, out);
    else out.push(path.relative(rootDir, full).replace(/\\/g, '/'));
  }

  return out;
}

export function collectComplianceFiles(options: {
  rootDir: string;
  baseRef?: string;
  allFiles?: boolean;
  files?: readonly string[];
  skipDirs?: readonly string[];
}): string[] {
  const skipDirs = new Set(options.skipDirs ?? DEFAULT_LINT_CONFIG.skipDirs);

  if (options.files) {
    return options.files
      .map((f) => f.replace(/\\/g, '/'))
      .filter((f) => fs.existsSync(path.join(options.rootDir, f)));
  }

  if (options.allFiles) return walkRepoFiles(options.rootDir, skipDirs);

  const baseRef = options.baseRef ?? 'HEAD~1';
  try {
    const raw = execFileSync('git', ['diff', '--name-only', `${baseRef}...HEAD`], {
      cwd: options.rootDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const changed = raw
      .split('\n')
      .map((line) => line.trim().replace(/\\/g, '/'))
      .filter((f) => f.length > 0 && fs.existsSync(path.join(options.rootDir, f)));
    return [...new Set(changed)];
  } catch {
    // Non-git or shallow single-commit checkout: fall back to full repo scan cleanly.
    return walkRepoFiles(options.rootDir, skipDirs);
  }
}

const AST_VIOLATION_RULES: ReadonlyArray<readonly [string, string]> = [
  ['explicit any keyword', 'no-any'],
  ['forbidden ts suppression', 'no-ts-suppression'],
  ['double-cast', 'no-double-cast'],
  ['double cast', 'no-double-cast'],
  ['navigator.userAgent', 'no-platform-leak'],
  ['platform leak', 'no-platform-leak'],
  ['platform media query (matchMedia)', 'no-platform-leak'],
  ['store.getState()', 'selector-only-state'],
  ['silent empty catch block', 'no-empty-catch'],
  ['RFC-001-NO-EMPTY-CATCH', 'no-empty-catch'],
  ['process.env', 'no-controller-env'],
  ['RFC-001 §7.5', 'semantic-readability'],
  ['hardcoded sibling-repo path', 'sibling-paths'],
  ['empty directory is forbidden', 'empty-dirs'],
  ['RFC-001-NO-NON-NULL', 'no-non-null'],
  ['RFC-001-NO-UNSAFE-CAST', 'no-unsafe-cast'],
  ['RFC-005-NO-INLINE-STYLES', 'no-inline-styles'],
  ['RFC-005-THEME-TOKENS', 'theme-tokens'],
  ['RFC-001-BARREL-EXPORTS', 'barrel-exports'],
  ['RFC-001-NO-SIBLING-SHIMS', 'no-sibling-shims'],
  ['RFC-001-ONE-CLASS-PER-FILE', 'one-class-per-file'],
  ['RFC-001-COHESIVE-DIR-BOUNDARIES', 'cohesive-dir-boundaries'],
  ['RFC-001-STRICT-TSCONFIG', 'strict-tsconfig'],
  ['RFC-001-COLOCATED-UNIT-TESTS', 'colocated-unit-tests'],
  ['RFC-001-DOMAIN-TYPE-MODULES', 'domain-type-modules'],
  ['RFC-001-RUNTIME-VERSION-FLOOR-AND-LATEST', 'runtime-version-floor'],
  ['RFC-001-WORKFLOW-STAGE-DAG', 'workflow-stage-dag'],
  ['RFC-001-DIRECTORY-LANDING-README', 'directory-landing-readme'],
  ['RFC-001-MODULARITY-CEILING', 'max-loc-hard'],
  ['RFC-001-MODULARITY-TARGET', 'max-loc-soft'],
];

export function classifyAstViolation(violation: string): string | null {
  for (const [needle, ruleKey] of AST_VIOLATION_RULES) {
    if (violation.includes(needle)) return ruleKey;
  }

  return null;
}

export function parseViolationLocation(violation: string): {
  file: string;
  line: number;
  message: string;
} {
  const withLine = /^([^:]+):(\d+):\s*(.+)$/.exec(violation);
  if (withLine) {
    return {
      file: withLine[1] ?? '',
      line: Number(withLine[2] ?? '1'),
      message: withLine[3] ?? violation,
    };
  }

  const noLine = /^([^:]+):\s*(.+)$/.exec(violation);
  return {
    file: noLine?.[1] ?? '',
    line: 1,
    message: noLine?.[2] ?? violation,
  };
}

/**
 * True when the line directly above carries `rfc-allow <RULE-ID>: <non-empty reason>` for this rule.
 * Scope is exactly the next line; an empty reason never suppresses.
 */
export function isLineAllowed(ruleId: string, previousLine: string | undefined): boolean {
  if (previousLine === undefined) return false;

  const match = /rfc-allow\s+([A-Z0-9-]+)\s*:\s*(\S.*)$/.exec(previousLine);
  return match !== null && match[1] === ruleId;
}

export function evaluateNonAstRuleOnFile(
  rule: RfcRuleSpec,
  relPath: string,
  content: string,
  warnOnly: boolean,
): RfcScoreFinding[] {
  if (!matchesGlobPatterns(relPath, rule.appliesTo, rule.exclude)) return [];

  if (rule.engine === 'file-metric' && rule.metric === 'max-loc' && rule.threshold) {
    const loc = content.split('\n').length;
    if (loc <= rule.threshold) return [];

    return [
      {
        ruleId: rule.id,
        rfc: rule.rfc,
        section: rule.section,
        tier: rule.tier,
        engine: rule.engine,
        blocking: !warnOnly && rule.tier === 'MUST',
        file: relPath,
        line: rule.threshold + 1,
        message: `${relPath} has ${loc} LOC (exceeds ${rule.threshold} LOC ${rule.tier} limit).`,
        why: rule.why,
        fixSuggestion: rule.fixSuggestion,
        docUrl: rule.docUrl,
        penalty: rule.weight,
      },
    ];
  }

  if (rule.engine === 'file-metric' && rule.metric === 'max-words' && rule.threshold) {
    const trimmed = content.trim();
    const words = trimmed === '' ? 0 : trimmed.split(/\s+/).length;
    if (words <= rule.threshold) return [];

    return [
      {
        ruleId: rule.id,
        rfc: rule.rfc,
        section: rule.section,
        tier: rule.tier,
        engine: rule.engine,
        blocking: !warnOnly && rule.tier === 'MUST',
        file: relPath,
        line: 1,
        message: `${relPath} has ${words} words (exceeds ${rule.threshold} words ${rule.tier} limit).`,
        why: rule.why,
        fixSuggestion: rule.fixSuggestion,
        docUrl: rule.docUrl,
        penalty: rule.weight,
      },
    ];
  }

  if (rule.engine === 'pattern' && rule.pattern) {
    const findings: RfcScoreFinding[] = [];
    const regex = new RegExp(rule.pattern, 'gm');
    const lines = content.split('\n');

    for (let i = 0; i < lines.length; i += 1) {
      regex.lastIndex = 0;
      if (!regex.test(lines[i] ?? '')) continue;
      if (isLineAllowed(rule.id, lines[i - 1])) continue;

      findings.push({
        ruleId: rule.id,
        rfc: rule.rfc,
        section: rule.section,
        tier: rule.tier,
        engine: rule.engine,
        blocking: !warnOnly && rule.tier === 'MUST',
        file: relPath,
        line: i + 1,
        message: `${rule.title} matched on line ${i + 1}.`,
        why: rule.why,
        fixSuggestion: rule.fixSuggestion,
        docUrl: rule.docUrl,
        penalty: rule.weight,
      });
    }

    return findings;
  }

  return [];
}
