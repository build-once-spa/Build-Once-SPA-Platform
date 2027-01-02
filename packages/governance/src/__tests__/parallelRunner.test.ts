import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { dispatchGovernanceCli, formatParallelReport, runParallelTasks } from '../index.ts';

function setupTempRepo(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-parallel-'));
  fs.writeFileSync(
    path.join(dir, 'package.json'),
    JSON.stringify({
      name: 'parallel-fixture',
      private: true,
      scripts: {
        'fast-ok': `${JSON.stringify(process.execPath)} -e "setTimeout(() => console.log('npm-ok'), 120)"`,
        'fail-fast-target': `${JSON.stringify(process.execPath)} -e "console.error('boom'); process.exit(3)"`,
      },
    }),
    'utf8',
  );
  fs.writeFileSync(
    path.join(dir, 'typed.ts'),
    "const label: string = 'ts-ok';\nsetTimeout(() => console.log(label), 120);\n",
    'utf8',
  );
  fs.writeFileSync(
    path.join(dir, 'mod.mjs'),
    "setTimeout(() => console.log('mjs-ok'), 120);\n",
    'utf8',
  );
  fs.writeFileSync(
    path.join(dir, 'slow.mjs'),
    "setTimeout(() => console.log('slow-done'), 3000);\n",
    'utf8',
  );
  const execPath = path.join(dir, 'script.sh');
  fs.writeFileSync(execPath, '#!/usr/bin/env bash\nsleep 0.12\necho exec-ok\n', 'utf8');
  fs.chmodSync(execPath, 0o755);

  const nonExecPath = path.join(dir, 'plain.sh');
  fs.writeFileSync(nonExecPath, '#!/usr/bin/env bash\necho no\n', 'utf8');
  return dir;
}

test('runs npm scripts, TypeScript, ES modules, and executable files concurrently in platform-neutral mode', async () => {
  const dir = setupTempRepo();
  try {
    const res = await dispatchGovernanceCli(
      [
        'run-parallel',
        'npm:fast-ok',
        'typed.ts',
        'mod.mjs',
        './script.sh',
        '--concurrency',
        '4',
        '--compact',
      ],
      { cwd: dir },
    );
    assert.equal(res.ok, true);
    assert.equal(res.statusCode, 200);
    assert.match(res.rawText ?? '', /^PASS run-parallel: 4\/4 tasks/);
    const data = res.body.data as { passed: number; failed: number; totalDurationMs: number; results: { status: string }[] };
    assert.equal(data.passed, 4);
    assert.equal(data.failed, 0);
    assert.equal(data.results.every((r) => r.status === 'pass'), true);
    assert.ok(data.totalDurationMs < 2500, `Expected concurrent execution, took ${data.totalDurationMs}ms`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('fails fast with exit code 2 before spawning when targets or flags are invalid', async () => {
  const dir = setupTempRepo();
  try {
    const missing = await dispatchGovernanceCli(['run-parallel', 'missing-script', 'typed.ts'], { cwd: dir });
    assert.equal(missing.ok, false);
    assert.equal(missing.exitCode, 2);

    const empty = await dispatchGovernanceCli(['run-parallel'], { cwd: dir });
    assert.equal(empty.ok, false);
    assert.equal(empty.exitCode, 2);

    const badConcurrency = await dispatchGovernanceCli([
      'run-parallel',
      'typed.ts',
      '--concurrency',
      '0',
    ], { cwd: dir });
    assert.equal(badConcurrency.ok, false);
    assert.equal(badConcurrency.exitCode, 2);

    if (process.platform !== 'win32') {
      const nonExec = await dispatchGovernanceCli(['run-parallel', './plain.sh'], { cwd: dir });
      assert.equal(nonExec.ok, false);
      assert.equal(nonExec.exitCode, 2);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('supports --settle to collect all failures and --fail-fast to abort slower siblings', async () => {
  const dir = setupTempRepo();
  try {
    const settleRes = await dispatchGovernanceCli(
      ['run-parallel', 'npm:fail-fast-target', 'typed.ts', '--settle', '--json'],
      { cwd: dir },
    );
    assert.equal(settleRes.ok, false);
    assert.equal(settleRes.exitCode, 1);
    assert.equal(settleRes.rawText, undefined);
    const settleData = settleRes.body.data as { failed: number; passed: number; cancelled: number };
    assert.equal(settleData.failed, 1);
    assert.equal(settleData.passed, 1);
    assert.equal(settleData.cancelled, 0);

    const streamed: string[] = [];
    const fastFail = await runParallelTasks(['npm:fail-fast-target', 'slow.mjs'], {
      cwd: dir,
      concurrency: 2,
      failFast: true,
      stream: true,
      onStreamLine: (label, _stream, line) => streamed.push(`${label}:${line}`),
    });
    assert.ok(fastFail.report);
    assert.equal(fastFail.report.ok, false);
    assert.equal(fastFail.report.failed, 1);
    assert.equal(fastFail.report.cancelled, 1);
    assert.ok(fastFail.report.totalDurationMs < 2000, 'Expected slow sibling cancellation on fail-fast');
    assert.ok(streamed.some((entry) => entry.includes('fail-fast-target:boom')));
    assert.match(formatParallelReport(fastFail.report, { verbose: true }), /FAIL run-parallel/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
