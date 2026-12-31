import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseGoVetOutput } from '../goVetParser.ts';

describe('goVetParser', () => {
  it('parses go vet JSON and text diagnostics and fails closed on malformed output', () => {
    const jsonRaw = JSON.stringify({
      'example.com/svc': {
        printf: [{ posn: '/repo/cmd/server.go:42:12', message: 'fmt.Sprintf format %d has arg of wrong type string' }],
      },
    });
    const fromJson = parseGoVetOutput(jsonRaw, '/repo');
    assert.equal(fromJson.length, 1);
    assert.equal(fromJson[0]?.ruleId, 'printf');
    assert.equal(fromJson[0]?.file, 'cmd/server.go');
    assert.equal(fromJson[0]?.line, 42);
    assert.equal(fromJson[0]?.column, 12);

    const textRaw = '# example.com/svc\n./pkg/worker.go:19:5: unreachable code\n';
    const fromText = parseGoVetOutput(textRaw);
    assert.equal(fromText.length, 1);
    assert.equal(fromText[0]?.file, 'pkg/worker.go');

    assert.throws(() => parseGoVetOutput(''), /empty/);
    assert.throws(() => parseGoVetOutput('{bad-json'), /Malformed go vet JSON/);
    assert.throws(() => parseGoVetOutput('random unparseable text'), /Malformed go vet text line/);
  });
});
