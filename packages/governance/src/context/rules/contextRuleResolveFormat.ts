import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import type { ResolvedRuleExamples } from '#rfc/score/rfcExamplesResolver.ts';
import type { RfcRuleSpec } from '#rfc/types/score.ts';
import type { ContextRuleRecord } from '../types.ts';

/** Deterministic resolver outcome consumed by governance/agentic CLI controllers. */
export interface ContextRuleResolveOutcome {
  readonly ok: boolean;
  readonly statusCode: number;
  readonly exitCode: 0 | 1 | 2;
  readonly message: string;
  readonly rawText?: string;
  readonly data?: {
    readonly requestedId: string;
    readonly canonicalId: string;
    readonly source: 'registry' | 'manifest';
    readonly rule: ContextRuleRecord | RfcRuleSpec;
    readonly text: string;
    readonly examplesRef?: string;
    readonly warning?: string;
    readonly examples?: ResolvedRuleExamples;
  };
}

/** Builds a failed `ContextRuleResolveOutcome` with explicit HTTP/exit codes. */
export const buildRuleResolveFailure = (
  statusCode: number,
  exitCode: 1 | 2,
  message: string,
): ContextRuleResolveOutcome => {
  return {
    ok: false,
    statusCode,
    exitCode,
    message,
  };
};

const formatExamplesText = (examples: ResolvedRuleExamples, compact: boolean): string => {
  if (compact) {
    return examples.ok
      ? `\nExamples: ${examples.examplesRef} (${examples.source})`
      : `\nExamples: unavailable (${examples.reason})`;
  }
  if (examples.ok) {
    return `\n\nExamples (${examples.examplesRef}):\n${examples.rawSection}`;
  }
  const refLabel = examples.examplesRef ? ` (${examples.examplesRef})` : '';
  return `\n\nExamples${refLabel}: unavailable — ${examples.message}`;
};

/** Builds a formatted `ContextRuleResolveOutcome` for a resolved registry or manifest rule. */
export const buildRuleResolveSuccess = (
  requestedId: string,
  canonicalId: string,
  source: 'registry' | 'manifest',
  location: string,
  rule: ContextRuleRecord | RfcRuleSpec,
  text: string,
  warning: string | undefined,
  compact: boolean,
  examples?: ResolvedRuleExamples,
): ContextRuleResolveOutcome => {
  const alias = requestedId === canonicalId ? '' : ` -> ${canonicalId}`;
  const examplesRef = rule.examplesRef?.trim() || undefined;
  const baseText = compact
    ? `RESOLVED ${requestedId}${alias} (${source}; ${location}) — ${rule.title}`
    : `Resolved ${requestedId}${alias} (${source}; ${location})${warning ? `\nWarning: ${warning}` : ''}\n---\n${text}`;
  const shouldAppendRef =
    examples === undefined &&
    examplesRef !== undefined &&
    (compact || (source === 'registry' && !text.includes(`Examples: ${examplesRef}`)));

  const rawText = examples !== undefined
    ? `${baseText}${formatExamplesText(examples, compact)}`
    : shouldAppendRef
      ? `${baseText}\nExamples: ${examplesRef}`
      : baseText;

  return {
    ok: true,
    statusCode: HTTP_STATUS.OK,
    exitCode: 0,
    message: `Resolved rule "${requestedId}"`,
    rawText,
    data: {
      requestedId,
      canonicalId,
      source,
      rule,
      text,
      ...(examplesRef === undefined ? {} : { examplesRef }),
      ...(warning === undefined ? {} : { warning }),
      ...(examples === undefined ? {} : { examples }),
    },
  };
};

/** Extracts text following `<!-- rule:<anchor> -->` until the next anchor marker or EOF. */
export const extractAnchoredRuleText = (moduleBody: string, anchor: string): string | null => {
  const marker = `<!-- rule:${anchor} -->`;
  const start = moduleBody.indexOf(marker);
  if (start < 0) return null;

  const after = moduleBody.slice(start + marker.length);
  const next = after.search(/<!--\s*rule:/);
  const text = (next === -1 ? after : after.slice(0, next)).trim();
  return text.length === 0 ? null : text;
};
