import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { normalizeIngestPath, parseCoverageAdapterInput, parseLinterAdapterInput } from '../ingestSpecs.ts';

describe('ingestSpecs', () => {
  it('normalizes file URIs and parses <format>:<path> CLI adapter specs', () => {
    assert.equal(normalizeIngestPath('file:///repo/src/main.go', '/repo'), 'src/main.go');
    assert.equal(normalizeIngestPath('./src/app.py'), 'src/app.py');
    assert.equal(normalizeIngestPath(undefined), 'unknown');

    assert.deepEqual(parseCoverageAdapterInput('jacoco:target/site/jacoco/jacoco.xml'), {
      format: 'jacoco',
      filePath: 'target/site/jacoco/jacoco.xml',
    });
    assert.deepEqual(parseLinterAdapterInput('ruff:reports/ruff.json'), {
      linter: 'ruff',
      filePath: 'reports/ruff.json',
    });

    assert.throws(() => parseCoverageAdapterInput('lcov.info'), /Invalid coverage spec/);
    assert.throws(() => parseCoverageAdapterInput('unknown:cov.xml'), /Unsupported coverage format/);
    assert.throws(() => parseLinterAdapterInput('go-vet:'), /Missing file path/);
  });
});
