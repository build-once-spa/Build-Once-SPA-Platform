import fs from 'node:fs';
import { RFC_INLINE_LINKS_MODE, RFC_INLINE_LINK_VIOLATION_CODE } from './rfcInlineLinksEnums.ts';
import type {
  RfcInlineLinkViolation,
  RfcInlineLinksOptions,
  RfcInlineLinksResult,
} from './types/inlineLinks.ts';

/** Maximum line distance after a rule heading where its inline `examples/` link must appear. */
export const INLINE_EXAMPLE_MAX_DISTANCE_LINES = 8 as const;

const BUNDLED_DUMP_RE = /^\s*\*\*Rule Examples:\*\*/i;
const HEADING_RE = /^#{1,6}\s+(.+)$/;
const EXAMPLES_LINK_RE = /examples\//i;
const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Validates a single RFC Markdown file for bundled example dumps, heading declarations, and inline `examples/` links. */
export const checkRfcInlineLinksInContent = (
  filePath: string,
  content: string,
  activeRuleCodes: readonly string[],
): readonly RfcInlineLinkViolation[] => {
  const lines = content.split(/\r?\n/);
  const violations: RfcInlineLinkViolation[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    if (BUNDLED_DUMP_RE.test(lines[i] ?? '')) {
      violations.push({
        file: filePath,
        line: i + 1,
        code: RFC_INLINE_LINK_VIOLATION_CODE.BUNDLED_EXAMPLES_DUMP,
        message: `${filePath}:${i + 1}: bundled '**Rule Examples:**' dump is forbidden; place examples/ links inline beside each rule heading`,
      });
    }
  }

  for (const ruleCode of activeRuleCodes) {
    const ruleRe = new RegExp(`(?:^|[^A-Za-z0-9_-])${escapeRegExp(ruleCode)}(?:$|[^A-Za-z0-9_-])`);
    const headingIdx = lines.findIndex((line) => {
      const m = HEADING_RE.exec(line.trim());
      return m !== null && ruleRe.test(m[1] ?? '');
    });

    if (headingIdx === -1) {
      violations.push({
        file: filePath,
        line: 1,
        code: RFC_INLINE_LINK_VIOLATION_CODE.MISSING_RULE_HEADING,
        ruleCode,
        message: `${filePath}: active manifest rule '${ruleCode}' is not declared in a Markdown heading`,
      });
      continue;
    }

    const windowEnd = Math.min(lines.length, headingIdx + 1 + INLINE_EXAMPLE_MAX_DISTANCE_LINES);
    const hasInlineExample = lines.slice(headingIdx, windowEnd).some((line) => EXAMPLES_LINK_RE.test(line));
    if (!hasInlineExample) {
      violations.push({
        file: filePath,
        line: headingIdx + 1,
        code: RFC_INLINE_LINK_VIOLATION_CODE.MISSING_INLINE_EXAMPLE_LINK,
        ruleCode,
        message: `${filePath}:${headingIdx + 1}: rule '${ruleCode}' must place an examples/ link inline within ${INLINE_EXAMPLE_MAX_DISTANCE_LINES} lines of its heading`,
      });
    }
  }

  return violations;
};

/** Validates RFC rule declaration files for inline rule codes and inline `examples/` links. */
export const checkRfcInlineLinks = (options: RfcInlineLinksOptions): RfcInlineLinksResult => {
  const mode = options.mode ?? RFC_INLINE_LINKS_MODE.ERROR;
  if (mode === RFC_INLINE_LINKS_MODE.OFF) {
    return {
      ok: true,
      filesChecked: 0,
      rulesChecked: 0,
      violations: [],
      warnings: [],
    };
  }

  const hits: RfcInlineLinkViolation[] = [];
  let rulesChecked = 0;

  for (const entry of options.files) {
    const content = entry.content ?? fs.readFileSync(entry.filePath, 'utf8');
    rulesChecked += entry.activeRuleCodes.length;
    hits.push(...checkRfcInlineLinksInContent(entry.filePath, content, entry.activeRuleCodes));
  }

  return mode === RFC_INLINE_LINKS_MODE.WARN
    ? {
      ok: true,
      filesChecked: options.files.length,
      rulesChecked,
      violations: [],
      warnings: hits,
    }
    : {
      ok: hits.length === 0,
      filesChecked: options.files.length,
      rulesChecked,
      violations: hits,
      warnings: [],
    };
};
