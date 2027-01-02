import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Single skill entry inside `skills/manifest.json`. */
export interface DocsToolingSkillEntry { readonly name: string; readonly description: string; readonly entry: string; }

/** Co-located `skills/manifest.json` contract (`schemaVersion: "1.0"`). */
export interface DocsToolingSkillsManifest { readonly schemaVersion: '1.0'; readonly version: string; readonly name: string; readonly skills: readonly DocsToolingSkillEntry[]; }

/** Absolute path to the co-located `skills/` directory inside `@build-once-spa/docs-tooling`. */
export const DOCS_TOOLING_SKILLS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'skills');
const isRecord = (val: unknown): val is Record<string, unknown> => typeof val === 'object' && val !== null && !Array.isArray(val);

/** Reads and validates the co-located `skills/manifest.json` (`schemaVersion: "1.0"`). */
export const readDocsToolingSkillsManifest = (skillsDir: string = DOCS_TOOLING_SKILLS_DIR): DocsToolingSkillsManifest => {
  const parsed: unknown = JSON.parse(fs.readFileSync(path.join(skillsDir, 'manifest.json'), 'utf8'));
  if (!isRecord(parsed) || parsed['schemaVersion'] !== '1.0' || !Array.isArray(parsed['skills'])) throw new Error(`Invalid skills manifest at ${path.join(skillsDir, 'manifest.json')}`);

  const skills: DocsToolingSkillEntry[] = parsed['skills'].map((item) => {
    if (!isRecord(item) || typeof item['name'] !== 'string' || typeof item['description'] !== 'string' || typeof item['entry'] !== 'string') throw new Error('Invalid skill entry in manifest.json.');
    return { name: item['name'], description: item['description'], entry: item['entry'] };
  });

  return {
    schemaVersion: '1.0',
    version: typeof parsed['version'] === 'string' ? parsed['version'] : '1',
    name: typeof parsed['name'] === 'string' ? parsed['name'] : '@build-once-spa/docs-tooling/skills',
    skills,
  };
};

/** Resolves the absolute `SKILL.md` path for a named skill in `@build-once-spa/docs-tooling`. */
export const resolveDocsToolingSkillPath = (skillName: string, skillsDir: string = DOCS_TOOLING_SKILLS_DIR): string => {
  const entry = readDocsToolingSkillsManifest(skillsDir).skills.find((s) => s.name === skillName);
  if (!entry) throw new Error(`Unknown docs-tooling skill "${skillName}".`);
  return path.resolve(skillsDir, entry.entry);
};
