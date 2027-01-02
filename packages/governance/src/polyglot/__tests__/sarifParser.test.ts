import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseSarifRuns } from '../sarifParser.ts';

describe('parseSarifRuns', () => {
  it('parses valid SARIF 2.1.0 runs, driver rules, and result locations', () => {
    const runs = parseSarifRuns({
      runs: [{
        tool: {
          driver: {
            name: 'mypy',
            rules: [{
              id: 'arg-type',
              shortDescription: { text: 'Type mismatch' },
              helpUri: 'https://mypy.test',
            }, 'skip'],
          },
        },
        results: [{
          ruleId: 'arg-type',
          level: 'error',
          message: { text: 'Incompatible type' },
          locations: [{ physicalLocation: { artifactLocation: { uri: 'app.py' }, region: { startLine: 14 } } }],
        }],
      }],
    });

    assert.equal(runs.length, 1);
    assert.equal(runs[0]?.tool?.driver?.name, 'mypy');
    assert.equal(runs[0]?.tool?.driver?.rules?.length, 1);
    assert.equal(runs[0]?.results?.[0]?.locations?.[0]?.physicalLocation?.region?.startLine, 14);
  });

  it('throws on invalid SARIF payloads missing runs[]', () => {
    assert.throws(() => parseSarifRuns(null), /Invalid SARIF 2.1.0 payload/);
    assert.throws(() => parseSarifRuns({ runs: 'not-array' }), /Invalid SARIF 2.1.0 payload/);
  });
});
