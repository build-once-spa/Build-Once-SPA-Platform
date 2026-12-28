import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DEFAULT_AI_CONTEXT_CONFIG } from '../config/defaults/governanceDefaults.ts';
import type { AiContextSettings } from '../context/types.ts';

/** Creates a temp repo root with a fixture RFC manifest and a minimal `.ai/` pack. */
export function makeContextRepo(options: { core?: string; manifestVersion?: string; env?: string } = {}): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ctx-'));
  const manifest = {
    schemaVersion: '1.0',
    version: options.manifestVersion ?? 'v9.9',
    name: 'fixture',
    rules: [
      { id: 'A', rfc: 'RFC-003' },
      { id: 'B', rfc: 'RFC-001' },
      { id: 'C', rfc: 'RFC-001' },
    ],
  };

  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest));
  fs.mkdirSync(path.join(dir, '.ai', 'modules'), { recursive: true });
  fs.writeFileSync(path.join(dir, '.ai', 'core.md'), options.core ?? '# Core\n\nBe careful.\n');
  fs.writeFileSync(
    path.join(dir, '.ai', 'modules', 'release.md'),
    '---\ndescription: How to cut a release\n---\nSteps.\n',
  );
  if (options.env !== undefined) fs.writeFileSync(path.join(dir, '.ai', 'modules', 'environment.md'), options.env);

  return dir;
}

/** Settings pointing the RFC pin at the fixture manifest; overrides merge shallowly. */
export function fixtureSettings(overrides: Partial<AiContextSettings> = {}): AiContextSettings {
  return { ...DEFAULT_AI_CONTEXT_CONFIG, rfc: { manifestPath: 'manifest.json' }, ...overrides };
}

/** Removes a temp repo created by `makeContextRepo`. */
export function cleanup(dir: string): void {
  fs.rmSync(dir, { recursive: true, force: true });
}
