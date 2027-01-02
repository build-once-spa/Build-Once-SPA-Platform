/** Closed-world classification buckets for the 100% AST literal census. */
export const LITERAL_CENSUS_CLASS = Object.freeze({
  STRUCTURAL_OR_SSOT: 'STRUCTURAL_OR_SSOT',
  LANGUAGE_PRIMITIVE: 'LANGUAGE_PRIMITIVE',
  PROTOCOL_TRANSPORT: 'PROTOCOL_TRANSPORT',
  UI_DOM_INTERACTION: 'UI_DOM_INTERACTION',
  INFRA_OR_RUNTIME_LITERAL: 'INFRA_OR_RUNTIME_LITERAL',
  UNTYPED_DISCRIMINANT_OR_KEY: 'UNTYPED_DISCRIMINANT_OR_KEY',
  MAGIC_NUMERIC_CONFIG: 'MAGIC_NUMERIC_CONFIG',
  DIAGNOSTIC_LOG_MESSAGE: 'DIAGNOSTIC_LOG_MESSAGE',
  UNCLASSIFIED_RESIDUAL: 'UNCLASSIFIED_RESIDUAL',
} as const);

/** Union of all 8 literal census classification keys. */
export type LiteralCensusClass = (typeof LITERAL_CENSUS_CLASS)[keyof typeof LITERAL_CENSUS_CLASS];

/** Ordered evaluation precedence for `LITERAL_CENSUS_CLASS`. */
export const LITERAL_CENSUS_CLASSES: readonly LiteralCensusClass[] = Object.freeze([
  LITERAL_CENSUS_CLASS.STRUCTURAL_OR_SSOT,
  LITERAL_CENSUS_CLASS.LANGUAGE_PRIMITIVE,
  LITERAL_CENSUS_CLASS.PROTOCOL_TRANSPORT,
  LITERAL_CENSUS_CLASS.UI_DOM_INTERACTION,
  LITERAL_CENSUS_CLASS.INFRA_OR_RUNTIME_LITERAL,
  LITERAL_CENSUS_CLASS.UNTYPED_DISCRIMINANT_OR_KEY,
  LITERAL_CENSUS_CLASS.MAGIC_NUMERIC_CONFIG,
  LITERAL_CENSUS_CLASS.DIAGNOSTIC_LOG_MESSAGE,
  LITERAL_CENSUS_CLASS.UNCLASSIFIED_RESIDUAL,
]);

/** Type guard for `LiteralCensusClass`. */
export const isLiteralCensusClass = (value: string): value is LiteralCensusClass =>
  LITERAL_CENSUS_CLASSES.some((cls) => cls === value);

/** Tier grouping for literal census classes. */
export type LiteralCensusTier = 'boundary' | 'scattered' | 'residual';

/** Coupled metadata descriptor for each literal census class. */
export interface LiteralClassDescriptor {
  readonly precedence: number;
  readonly label: string;
  readonly tier: LiteralCensusTier;
  readonly description: string;
}

/** Exhaustive coupled registry describing every `LiteralCensusClass`. */
export const LITERAL_CLASS_REGISTRY: Readonly<Record<LiteralCensusClass, LiteralClassDescriptor>> = Object.freeze({
  [LITERAL_CENSUS_CLASS.STRUCTURAL_OR_SSOT]: {
    precedence: 1,
    label: 'Structural / SSOT',
    tier: 'boundary',
    description: 'Module specifiers, type-position literals, enum members, and UPPER_SNAKE_CASE / frozen SSOT constants.',
  },
  [LITERAL_CENSUS_CLASS.LANGUAGE_PRIMITIVE]: {
    precedence: 2,
    label: 'Language Primitive',
    tier: 'boundary',
    description: 'Empty/whitespace strings, typeof result tags, and sentinel integers 0, 1, -1.',
  },
  [LITERAL_CENSUS_CLASS.PROTOCOL_TRANSPORT]: {
    precedence: 3,
    label: 'Protocol / Transport',
    tier: 'scattered',
    description: 'HTTP methods, headers, status codes, MIME types, URL schemes, API routes, and cloud/IAM ARNs.',
  },
  [LITERAL_CENSUS_CLASS.UI_DOM_INTERACTION]: {
    precedence: 4,
    label: 'UI / DOM Interaction',
    tier: 'scattered',
    description: 'DOM selectors, attributes, custom element tags, CSS tokens, and browser event names.',
  },
  [LITERAL_CENSUS_CLASS.INFRA_OR_RUNTIME_LITERAL]: {
    precedence: 5,
    label: 'Infra / Runtime Literal',
    tier: 'scattered',
    description: 'Delimited file-convention markers (.test., .d.ts, __tests__), OS platforms, and POSIX/Node runtime codes.',
  },
  [LITERAL_CENSUS_CLASS.UNTYPED_DISCRIMINANT_OR_KEY]: {
    precedence: 6,
    label: 'Untyped Discriminant / Key',
    tier: 'scattered',
    description: 'Inline string comparisons, switch cases, element-access keys, and discriminant property values.',
  },
  [LITERAL_CENSUS_CLASS.MAGIC_NUMERIC_CONFIG]: {
    precedence: 7,
    label: 'Magic Numeric Config',
    tier: 'scattered',
    description: 'Non-primitive numeric literals (timeouts, thresholds, dimensions, ports, limits).',
  },
  [LITERAL_CENSUS_CLASS.DIAGNOSTIC_LOG_MESSAGE]: {
    precedence: 8,
    label: 'Diagnostic / Log Message',
    tier: 'scattered',
    description: 'Log, assertion, error, and CLI/diagnostic prose strings.',
  },
  [LITERAL_CENSUS_CLASS.UNCLASSIFIED_RESIDUAL]: {
    precedence: 9,
    label: 'Unclassified Residual',
    tier: 'residual',
    description: 'Remaining string literals not matched by structural, primitive, or scattered rules.',
  },
});

/** Closed-world classification buckets for `TemplateExpression` AST nodes. */
export const TEMPLATE_CENSUS_CLASS = Object.freeze({
  STRUCTURED_TEMPLATE_CANDIDATE: 'STRUCTURED_TEMPLATE_CANDIDATE',
  TEMPLATE_PROSE_OR_GLUE: 'TEMPLATE_PROSE_OR_GLUE',
} as const);

/** Union of all template literal census classification keys. */
export type TemplateCensusClass = (typeof TEMPLATE_CENSUS_CLASS)[keyof typeof TEMPLATE_CENSUS_CLASS];

/** Ordered list of `TEMPLATE_CENSUS_CLASS` values. */
export const TEMPLATE_CENSUS_CLASSES: readonly TemplateCensusClass[] = Object.freeze([
  TEMPLATE_CENSUS_CLASS.STRUCTURED_TEMPLATE_CANDIDATE,
  TEMPLATE_CENSUS_CLASS.TEMPLATE_PROSE_OR_GLUE,
]);

/** Type guard for `TemplateCensusClass`. */
export const isTemplateCensusClass = (value: string): value is TemplateCensusClass =>
  TEMPLATE_CENSUS_CLASSES.some((cls) => cls === value);
