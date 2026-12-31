import type { RFC_INLINE_LINKS_MODE, RFC_INLINE_LINK_VIOLATION_CODE } from '../rfcInlineLinksEnums.ts';

/** Enforcement mode type for `rfc-inline-code-and-example-links`. */
export type RfcInlineLinksMode = (typeof RFC_INLINE_LINKS_MODE)[keyof typeof RFC_INLINE_LINKS_MODE];

/** Violation code type emitted by `checkRfcInlineLinks`. */
export type RfcInlineLinkViolationCode = (typeof RFC_INLINE_LINK_VIOLATION_CODE)[keyof typeof RFC_INLINE_LINK_VIOLATION_CODE];

/** Individual violation emitted by `checkRfcInlineLinks`. */
export interface RfcInlineLinkViolation {
  readonly file: string;
  readonly line: number;
  readonly code: RfcInlineLinkViolationCode;
  readonly ruleCode?: string;
  readonly message: string;
}

/** Input descriptor for a single RFC Markdown declaration file. */
export interface RfcInlineLinksFileInput {
  readonly filePath: string;
  readonly content?: string;
  readonly activeRuleCodes: readonly string[];
}

/** Options accepted by `checkRfcInlineLinks`. */
export interface RfcInlineLinksOptions {
  readonly mode?: RfcInlineLinksMode;
  readonly files: readonly RfcInlineLinksFileInput[];
}

/** Summary report returned by `checkRfcInlineLinks`. */
export interface RfcInlineLinksResult {
  readonly ok: boolean;
  readonly filesChecked: number;
  readonly rulesChecked: number;
  readonly violations: readonly RfcInlineLinkViolation[];
  readonly warnings: readonly RfcInlineLinkViolation[];
}
