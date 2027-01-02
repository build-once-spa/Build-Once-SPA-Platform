import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { dispatchGovernanceCli } from '../cli/core/router.ts';

const tempDirs: string[] = [];

const makeExternalRepo = (): string => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-ext-repo-'));
  tempDirs.push(dir);

  fs.writeFileSync(
    path.join(dir, 'package.json'),
    JSON.stringify({ name: 'acme-ts-app', private: true, workspaces: ['packages/*'] }, null, 2),
  );
  fs.writeFileSync(
    path.join(dir, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        strict: true,
        target: 'ES2022',
        module: 'NodeNext',
      }
    }, null, 2),
  );

  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.writeFileSync(
    path.join(dir, 'src', 'index.ts'),
    '/** Greets a caller by name. */\nexport const greet = (name: string): string => `hello ${name}`;\n',
  );

  fs.mkdirSync(path.join(dir, 'packages', 'core'), { recursive: true });
  fs.writeFileSync(
    path.join(dir, 'packages', 'core', 'package.json'),
    JSON.stringify({ name: '@acme/core', version: '1.0.0' }, null, 2),
  );
  fs.mkdirSync(path.join(dir, 'packages', 'app'), { recursive: true });
  fs.writeFileSync(
    path.join(dir, 'packages', 'app', 'package.json'),
    JSON.stringify({
      name: '@acme/app',
      version: '1.0.0',
      dependencies: { '@acme/core': '^1.0.0' },
    }, null, 2),
  );

  return dir;
};

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('standalone external TypeScript repo quickstart', () => {
  it('runs lint and check-deps with zero config on a fresh external repo', async () => {
    const repoDir = makeExternalRepo();

    const lintRes = await dispatchGovernanceCli([
      'lint',
      '--root',
      repoDir,
      '--compact',
    ], { cwd: repoDir });
    assert.equal(lintRes.ok, true);

    const depsRes = await dispatchGovernanceCli([
      'check-deps',
      '--root',
      repoDir,
      '--json',
    ], { cwd: repoDir });
    assert.equal(depsRes.ok, true);
  });

  it('initializes portable config via init, skips without --force, and passes lint/check-deps afterward', async () => {
    const repoDir = makeExternalRepo();

    const initRes = await dispatchGovernanceCli(['init', '--root', repoDir], { cwd: repoDir });
    assert.equal(initRes.ok, true);

    const configPath = path.join(repoDir, 'build-once-spa.config.ts');
    assert.equal(fs.existsSync(configPath), true);
    const written = fs.readFileSync(configPath, 'utf8');
    assert.match(written, /presets:\s*\['rfc-001'\]/);
    assert.doesNotMatch(written, /bbcawodu|openclient|build-once-spa-platform/);

    const skipRes = await dispatchGovernanceCli([
      'init',
      '--root',
      repoDir,
      '--json',
    ], { cwd: repoDir });
    assert.equal(skipRes.ok, true);
    assert.match(JSON.stringify(skipRes.body.data), /"skipped":true/);
    assert.match(JSON.stringify(skipRes.body.data), /"created":false/);

    const lintAfter = await dispatchGovernanceCli(['lint', '--root', repoDir], { cwd: repoDir });
    assert.equal(lintAfter.ok, true);

    const depsAfter = await dispatchGovernanceCli([
      'check-deps',
      '--root',
      repoDir,
      '--json',
    ], { cwd: repoDir });
    assert.equal(depsAfter.ok, true);
  });
});
