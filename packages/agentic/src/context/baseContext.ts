import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Absolute path to the bundled base context pack (`core.md` + `modules/` + `rules/` + `manifest.json`). */
export const AGENTIC_BASE_CONTEXT_DIR = fileURLToPath(new URL('../../base-context', import.meta.url));

/** Absolute path to the bundled generic baseline rule-symbol registry (`base-context/rules/registry.json`). */
export const AGENTIC_BASE_RULES_REGISTRY_PATH = fileURLToPath(
  new URL('../../base-context/rules/registry.json', import.meta.url),
);

/** Returns the bundled base context pack directory and verifies the asset ships with the package. */
export const resolveAgenticBaseContextDir = (): string => {
  if (!existsSync(AGENTIC_BASE_CONTEXT_DIR)) {
    throw new Error(`Bundled base context pack missing at ${AGENTIC_BASE_CONTEXT_DIR}.`);
  }

  return AGENTIC_BASE_CONTEXT_DIR;
};

/** Returns the bundled base rule-symbol registry file path and fails fast if packaging omitted it. */
export const resolveAgenticBaseRulesRegistryPath = (): string => {
  if (!existsSync(AGENTIC_BASE_RULES_REGISTRY_PATH)) {
    throw new Error(`Bundled base rule registry missing at ${AGENTIC_BASE_RULES_REGISTRY_PATH}.`);
  }

  return AGENTIC_BASE_RULES_REGISTRY_PATH;
};
