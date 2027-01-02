import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { DEFAULT_SKILL_PACK } from '../defaults.ts';
import { createSkillRegistry, discoverSkills, resolveSkillStoreDir } from '../skillRegistry.ts';

const writeSkill = (base: string, name: string, desc: string): void => {
  fs.mkdirSync(path.join(base, name), { recursive: true });
  fs.writeFileSync(path.join(base, name, 'SKILL.md'), `---\nname: ${name}\ndescription: ${desc}\n---\n# ${name}\n`);
};

describe('skills/skillRegistry (#481)', () => {
  it('honors sideEffects=false on import and discovers 4 layers in precedence order', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-sreg-'));
    const prev = process.env['AGENTIC_SKILL_STORE_DIR'];
    const root = path.join(tmp, 'repo');
    const fromDir = path.join(tmp, 'from');
    const store = path.join(tmp, 'store');
    process.env['AGENTIC_SKILL_STORE_DIR'] = store;
    try {
      await import('../index.ts');
      assert.equal(!fs.existsSync(store) && DEFAULT_SKILL_PACK.length === 3, true);
      assert.equal(resolveSkillStoreDir({ homeDir: tmp, env: {} }), path.join(tmp, '.cache/build-once-agentic/skill-store'));
      assert.equal(resolveSkillStoreDir({ env: { AGENTIC_SKILL_STORE_DIR: store } }), store);
      for (const d of [path.join(root, 'packages/pkg-a/skills'), path.join(root, 'node_modules/@scope/pkg-b/skills'), path.join(store, 'node_modules/pkg-c/skills')]) fs.mkdirSync(d, { recursive: true });
      fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ name: 'root', workspaces: ['packages/*'] }));
      fs.writeFileSync(path.join(root, 'packages/pkg-a/package.json'), JSON.stringify({ name: '@ws/pkg-a', agentskills: './skills' }));
      fs.writeFileSync(path.join(root, 'node_modules/@scope/pkg-b/package.json'), JSON.stringify({ name: '@scope/pkg-b', exports: { './skills': './skills' } }));
      fs.writeFileSync(path.join(store, 'node_modules/pkg-c/package.json'), JSON.stringify({ name: 'pkg-c', agentskills: './skills' }));
      writeSkill(fromDir, 'shared', 'from');
      writeSkill(path.join(root, 'packages/pkg-a/skills'), 'shared', 'ws');
      writeSkill(path.join(root, 'packages/pkg-a/skills'), 'ws-only', 'ws');
      writeSkill(path.join(root, 'node_modules/@scope/pkg-b/skills'), 'nm-only', 'nm');
      writeSkill(path.join(store, 'node_modules/pkg-c/skills'), 'store-only', 'store');
      const reg = createSkillRegistry({ rootDir: root, storeDir: store, fromDirs: [fromDir] });
      assert.equal(reg.discover().length === 4 && reg.get('shared')?.sourceKind === 'from' && reg.get('ws-only')?.packageName === '@ws/pkg-a' && reg.get('nm-only')?.sourceKind === 'node_modules' && reg.get('store-only')?.sourceKind === 'store', true);
    } finally {
      if (prev === undefined) delete process.env['AGENTIC_SKILL_STORE_DIR']; else process.env['AGENTIC_SKILL_STORE_DIR'] = prev;
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('discovers workspace skills across docs-tooling, governance, and npm-publisher via agentskills.skills without side effects', () => {
    const repoRoot = fileURLToPath(new URL('../../../../..', import.meta.url));
    const missingStore = path.join(os.tmpdir(), `bosp-sreg-empty-${process.pid}-${Date.now()}`);
    const discovered = discoverSkills({ rootDir: repoRoot, storeDir: missingStore });
    assert.equal(fs.existsSync(missingStore), false);

    const byName = new Map(discovered.map((s) => [s.name, s]));
    const expected: ReadonlyArray<readonly [string, string]> = [
      ['markdown-to-pdf-docs', '@build-once-spa/docs-tooling'],
      ['oss-docs-and-demos', '@build-once-spa/docs-tooling'],
      ['rfc-001-audit', '@build-once-spa/governance'],
      ['strict-ts-migration', '@build-once-spa/governance'],
      ['npm-package-publish', '@build-once-spa/npm-publisher'],
    ];
    for (const [skillName, packageName] of expected) {
      const hit = byName.get(skillName);
      assert.ok(hit, `Expected discoverSkills() to find "${skillName}" from ${packageName}`);
      assert.equal(hit.sourceKind, 'workspace');
      assert.equal(hit.packageName, packageName);
      assert.equal(fs.existsSync(hit.entryPath), true);
    }
  });
});
