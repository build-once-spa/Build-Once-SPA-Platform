import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { parseCiCliArgs, runCiCli } from '#k8s-paas/ci/cli';

describe('ci cli', () => {
  it('parses emit, validate, and diagnostics subcommands and rejects invalid flags', () => {
    const emitParsed = parseCiCliArgs([
      'emit',
      '--out',
      '/tmp/out',
      '--pr',
      '561',
      '--ttl',
      '300',
    ]);
    assert.equal(emitParsed.subcommand, 'emit');
    assert.equal(emitParsed.prNumber, 561);

    const validateParsed = parseCiCliArgs(['validate', '--manifest', '/tmp/combined.yaml']);
    assert.equal(validateParsed.subcommand, 'validate');

    const diagParsed = parseCiCliArgs(['diagnostics', '--namespace', 'pr-561-ci-e2e']);
    assert.equal(diagParsed.subcommand, 'diagnostics');

    assert.throws(() => parseCiCliArgs(['unknown']), /Unknown CI subcommand/);
    assert.throws(() => parseCiCliArgs(['emit']), /Missing required --out/);
  });

  it('executes emit, validate, and diagnostics subcommands cleanly', async () => {
    const lines: string[] = [];
    const tempDir = await mkdtemp(join(tmpdir(), 'k8s-paas-cli-'));

    try {
      const emitCode = await runCiCli([
        'emit',
        '--out',
        tempDir,
        '--pr',
        '561',
      ], undefined, (line) => {
        lines.push(line);
      });
      assert.equal(emitCode, 0);
      assert.ok(lines[0]?.includes('Emitted'));

      const validateCode = await runCiCli(
        ['validate', '--manifest', join(tempDir, 'combined.yaml')],
        async () => ({ exitCode: 0, stdout: 'valid', stderr: '' }),
        (line) => lines.push(line),
      );
      assert.equal(validateCode, 0);

      const diagCode = await runCiCli(
        ['diagnostics', '--namespace', 'pr-561-ci-e2e'],
        async () => ({ exitCode: 0, stdout: 'pod/web Running', stderr: '' }),
        (line) => lines.push(line),
      );
      assert.equal(diagCode, 0);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });
});
