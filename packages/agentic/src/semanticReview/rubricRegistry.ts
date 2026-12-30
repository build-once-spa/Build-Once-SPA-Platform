import { SemanticReviewError } from './errors.ts';
import { SEMANTIC_REVIEW_SCHEMA_VERSION } from './jsonSchema.ts';
import type {
  SemanticRubricDefinition,
  SemanticRubricRegistry,
} from './types.ts';

/** Default built-in rubric identifier used when no rubricId is specified. */
export const DEFAULT_SEMANTIC_RUBRIC_ID = 'architecture-risk';

/** Built-in versioned semantic review rubrics (`schemaVersion: '1.0.0'`). */
export const DEFAULT_SEMANTIC_RUBRICS: readonly SemanticRubricDefinition[] = [
  {
    schemaVersion: SEMANTIC_REVIEW_SCHEMA_VERSION,
    id: 'architecture-risk',
    version: '1.0.0',
    title: 'Architecture & Boundary Risk Rubric',
    description: 'Evaluates high-gravity modules for boundary leakage, fail-closed error handling, and complexity hotspots.',
    promptTemplate: [
      'Review only the provided DeterministicEvidencePacket.',
      'Cite exact evidenceId and criterionId values from the packet and rubric.',
      'Never override deterministic metrics; report structural and semantic risks only.',
    ].join(' '),
    criteria: [
      {
        id: 'boundary-leakage',
        title: 'Package & Layer Boundary Leakage',
        weight: 0.4,
        guidance: 'Flag cross-layer imports, sibling shims, or platform coupling in domain modules.',
      },
      {
        id: 'fail-closed-errors',
        title: 'Fail-Closed Error Handling',
        weight: 0.35,
        guidance: 'Flag silent catch blocks, implicit fallbacks, or unvalidated external inputs.',
      },
      {
        id: 'complexity-hotspot',
        title: 'Cohesion & Modularity Ceiling',
        weight: 0.25,
        guidance: 'Flag oversized modules or mixed responsibilities that warrant decomposition.',
      },
    ],
  },
  {
    schemaVersion: SEMANTIC_REVIEW_SCHEMA_VERSION,
    id: 'security-hygiene',
    version: '1.0.0',
    title: 'Security & Secret Hygiene Rubric',
    description: 'Evaluates high-gravity diffs for secret egress, unsafe path handling, and privilege escalation.',
    promptTemplate: [
      'Inspect the selected evidence diffs for credential exposure, unvalidated paths, and privilege expansion.',
      'Reference exact evidenceId and criterionId values.',
    ].join(' '),
    criteria: [
      {
        id: 'secret-egress',
        title: 'Secret & Token Egress',
        weight: 0.5,
        guidance: 'Flag hardcoded tokens, workstation paths, or unredacted sensitive payloads.',
      },
      {
        id: 'input-validation',
        title: 'Input & Schema Validation',
        weight: 0.3,
        guidance: 'Flag unparsed external payloads or missing boundary validation.',
      },
      {
        id: 'least-privilege',
        title: 'Least-Privilege Tooling',
        weight: 0.2,
        guidance: 'Flag overly broad permissions, wildcard grants, or unguarded shell execution.',
      },
    ],
  },
];

const validateRubricDefinition = (rubric: SemanticRubricDefinition): void => {
  if (rubric.schemaVersion !== SEMANTIC_REVIEW_SCHEMA_VERSION) {
    throw new SemanticReviewError(
      'INVALID_RUBRIC_DEFINITION',
      `Rubric "${rubric.id}" has unsupported schemaVersion "${String(rubric.schemaVersion)}".`,
    );
  }
  if (rubric.id.trim().length === 0 || rubric.version.trim().length === 0) {
    throw new SemanticReviewError('INVALID_RUBRIC_DEFINITION', 'Rubric id and version must be non-empty.');
  }
  if (rubric.promptTemplate.trim().length === 0 || rubric.criteria.length === 0) {
    throw new SemanticReviewError(
      'INVALID_RUBRIC_DEFINITION',
      `Rubric "${rubric.id}@${rubric.version}" must define promptTemplate and at least one criterion.`,
    );
  }
};

/** Creates an isolated, fail-closed versioned rubric registry. */
export const createRubricRegistry = (
  initial: readonly SemanticRubricDefinition[] = DEFAULT_SEMANTIC_RUBRICS,
): SemanticRubricRegistry => {
  const byKey = new Map<string, SemanticRubricDefinition>();

  const register = (rubric: SemanticRubricDefinition): void => {
    validateRubricDefinition(rubric);
    byKey.set(`${rubric.id}@${rubric.version}`, rubric);
  };

  for (const rubric of initial) {
    register(rubric);
  }

  const get = (id: string, version?: string): SemanticRubricDefinition => {
    if (version !== undefined) {
      const exact = byKey.get(`${id}@${version}`);
      if (!exact) {
        throw new SemanticReviewError('UNKNOWN_RUBRIC', `Rubric "${id}@${version}" is not registered.`);
      }
      return exact;
    }

    const matches = [...byKey.values()]
      .filter((r) => r.id === id)
      .sort((a, b) => (a.version > b.version ? -1 : a.version < b.version ? 1 : 0));

    const latest = matches[0];
    if (!latest) {
      throw new SemanticReviewError('UNKNOWN_RUBRIC', `Rubric "${id}" is not registered.`);
    }
    return latest;
  };

  const list = (): readonly SemanticRubricDefinition[] =>
    [...byKey.values()].sort((a, b) =>
      a.id !== b.id ? (a.id < b.id ? -1 : 1) : a.version < b.version ? -1 : a.version > b.version ? 1 : 0,
    );

  return { register, get, list };
};

/** Default shared rubric registry preloaded with built-in versioned rubrics. */
export const DEFAULT_RUBRIC_REGISTRY: SemanticRubricRegistry = createRubricRegistry();
