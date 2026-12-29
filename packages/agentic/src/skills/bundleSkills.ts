import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { BundledSkillEntry, BundledSkillsManifest } from './types.ts';

/** Absolute path to the bundled universal skills directory (`skills/`). */
export const AGENTIC_SKILLS_DIR = fileURLToPath(new URL('../../skills', import.meta.url));

/** Resolves the bundled skills root directory and fails fast if packaging omitted it. */
export const resolveBundledSkillsDir = (): string => {
  if (!existsSync(AGENTIC_SKILLS_DIR)) {
    throw new Error(`Bundled skills directory missing at ${AGENTIC_SKILLS_DIR}.`);
  }

  return AGENTIC_SKILLS_DIR;
};

/** Reads and validates the bundled `skills/manifest.json` catalog. */
export const loadBundledSkillsManifest = (skillsDir = resolveBundledSkillsDir()): BundledSkillsManifest => {
  const manifestPath = join(skillsDir, 'manifest.json');
  if (!existsSync(manifestPath)) {
    throw new Error(`Bundled skills manifest missing at ${manifestPath}.`);
  }

  const parsed: unknown = JSON.parse(readFileSync(manifestPath, 'utf8'));
  if (!isManifestObject(parsed)) {
    throw new Error(`Invalid bundled skills manifest at ${manifestPath}: missing schemaVersion, version, name, or skills[] array.`);
  }

  return parsed;
};

const isManifestObject = (value: unknown): value is BundledSkillsManifest => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  return (
    'schemaVersion' in value && typeof value.schemaVersion === 'string' &&
    'version' in value && typeof value.version === 'string' &&
    'name' in value && typeof value.name === 'string' &&
    'skills' in value && Array.isArray(value.skills)
  );
};

/** Returns all bundled skill entries ordered by manifest declaration. */
export const listBundledSkills = (skillsDir = resolveBundledSkillsDir()): readonly BundledSkillEntry[] => {
  return loadBundledSkillsManifest(skillsDir).skills;
};
