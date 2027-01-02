import { scanAbsolutePaths, scanSecrets } from '@build-once-spa/governance/context';
import type { RenderedTemplateResult, TemplateDriftResult, TemplateValidationFinding } from './types.ts';

const WORKSTATION_PATH_RE = /(?:\/Users\/[A-Za-z0-9._-]+|\/home\/[A-Za-z0-9._-]+|[A-Za-z]:\\Users\\[A-Za-z0-9._-]+)/g;
const EXTRA_SECRET_RE = /(?:AIza[0-9A-Za-z_-]{20,}|Bearer\s+[A-Za-z0-9._-]{10,}|xox[bp]-[A-Za-z0-9-]{10,}|npm_[A-Za-z0-9]{20,})/;
const PLACEHOLDER_RE = /\{\{\s*([A-Za-z0-9_.-]+)\s*\}\}/g;

const uniqueSorted = (items: readonly string[]): readonly string[] =>
  [...new Set(items)].sort((a, b) => a.localeCompare(b));

/** Replaces local workstation home paths (`/Users/...`, `/home/...`, `C:\Users\...`) with `~`. */
export const sanitizeTemplateText = (
  text: string,
  enabled = true,
): { readonly text: string; readonly sanitizedCount: number } => {
  if (!enabled) return { text, sanitizedCount: 0 };

  let sanitizedCount = 0;
  const sanitized = text.replace(WORKSTATION_PATH_RE, () => {
    sanitizedCount += 1;
    return '~';
  });

  return { text: sanitized, sanitizedCount };
};

/** Substitutes `{{key}}` placeholders deterministically and tracks unresolved keys. */
export const substituteTemplatePlaceholders = (
  template: string,
  variables: Readonly<Record<string, string>> = {},
): { readonly text: string; readonly resolved: readonly string[]; readonly unresolved: readonly string[] } => {
  const resolved: string[] = [];
  const unresolved: string[] = [];

  const text = template.replace(PLACEHOLDER_RE, (rawMatch, rawKey: string) => {
    const key = rawKey.trim();
    const value = Object.hasOwn(variables, key) ? variables[key] : undefined;
    if (value !== undefined) {
      resolved.push(key);
      return value;
    }

    unresolved.push(key);
    return rawMatch;
  });

  return { text, resolved: uniqueSorted(resolved), unresolved: uniqueSorted(unresolved) };
};

const scanExtraUnresolved = (markdown: string, preTracked: readonly string[]): readonly string[] => {
  const found: string[] = [...preTracked];
  for (const match of markdown.matchAll(PLACEHOLDER_RE)) {
    const key = match[1]?.trim();
    if (key) found.push(key);
  }
  return uniqueSorted(found);
};

/** Validates rendered Markdown for unresolved placeholders, secrets, workstation paths, and byte budgets. */
export const validateRenderedTemplate = (
  markdown: string,
  options: { readonly label: string; readonly maxBytes: number; readonly unresolvedPlaceholders?: readonly string[] },
): readonly TemplateValidationFinding[] => {
  const findings: TemplateValidationFinding[] = [];

  for (const key of scanExtraUnresolved(markdown, options.unresolvedPlaceholders ?? [])) {
    findings.push({
      code: 'unresolved-placeholder',
      severity: 'error',
      field: key,
      message: `Unresolved template placeholder "{{${key}}}" in ${options.label}.`,
    });
  }

  for (const finding of scanAbsolutePaths(options.label, markdown)) {
    findings.push({ code: 'workstation-path', severity: 'error', message: finding.message });
  }
  if (/\/home\/[A-Za-z0-9._-]+/.test(markdown)) {
    findings.push({
      code: 'workstation-path',
      severity: 'error',
      message: `Contains a local Linux workstation path in ${options.label}.`,
    });
  }

  for (const finding of scanSecrets(options.label, markdown)) {
    findings.push({ code: 'unsafe-secret', severity: 'error', message: finding.message });
  }
  if (EXTRA_SECRET_RE.test(markdown)) {
    findings.push({
      code: 'unsafe-secret',
      severity: 'error',
      message: `Contains a secret-like token pattern in ${options.label}.`,
    });
  }

  const bytes = Buffer.byteLength(markdown, 'utf8');
  if (bytes > options.maxBytes) {
    findings.push({
      code: 'budget-exceeded',
      severity: 'error',
      message: `Rendered template is ${bytes} bytes, exceeding the ${options.maxBytes}-byte ceiling.`,
    });
  }

  return findings;
};

/** Verifies deterministic rendering and compares against an existing on-disk template string. */
export const checkTemplateDrift = (
  renderFn: () => RenderedTemplateResult,
  existingMarkdown: string | null,
): TemplateDriftResult => {
  const first = renderFn();
  const second = renderFn();
  const deterministic = first.markdown === second.markdown;
  const drifted = existingMarkdown === null || existingMarkdown !== first.markdown;
  const findings: TemplateValidationFinding[] = [...first.findings];

  if (!deterministic) {
    findings.push({
      code: 'non-deterministic',
      severity: 'error',
      message: 'Template rendering produced non-deterministic output across consecutive invocations.',
    });
  }

  return {
    ok: deterministic && !drifted && first.ok,
    drifted,
    deterministic,
    findings,
  };
};
