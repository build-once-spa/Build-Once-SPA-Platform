import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Absolute path to the bundled base context pack (`core.md` + `modules/` + `manifest.json`). */
export const AGENTIC_BASE_CONTEXT_DIR = fileURLToPath(new URL('../../base-context', import.meta.url));

/** Returns the bundled base context pack directory and verifies the asset ships with the package. */
export function resolveAgenticBaseContextDir(): string {
  if (!existsSync(AGENTIC_BASE_CONTEXT_DIR)) {
    throw new Error(`Bundled base context pack missing at ${AGENTIC_BASE_CONTEXT_DIR}.`);
  }

  return AGENTIC_BASE_CONTEXT_DIR;
}
