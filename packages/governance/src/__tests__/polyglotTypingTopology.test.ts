import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  DEFAULT_TARGET_RUNTIME_BY_LANGUAGE,
  SUPPORTED_RUNTIMES_BY_LANGUAGE,
  dispatchGovernanceCli,
  evaluatePolyglotTyping,
  loadExternalSarifFiles,
  normalizeTypingLevel,
  parseExternalSarif,
  parseTypingStrictnessFlag,
  resolveFileTypingStrictness,
  resolveTargetSpec,
  runRfcScore,
  type TypingTopologySpec,
} from '../index.ts';

function makeTempDir(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'polyglot-gov-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }
  return dir;
}

describe('polyglot target matrix and [0, 1] typing topology', () => {
  it('should resolve default runtimes for all 5 languages and reject mismatched language/runtime pairs', () => {
    assert.equal(resolveTargetSpec().language, 'typescript');
    assert.equal(resolveTargetSpec().runtime, 'browser-modern');
    assert.equal(resolveTargetSpec({ language: 'python' }).runtime, DEFAULT_TARGET_RUNTIME_BY_LANGUAGE.python);
    assert.equal(resolveTargetSpec({ language: 'csharp-aspnet', runtime: 'nservicebus-worker' }).runtime, 'nservicebus-worker');
    assert.equal(resolveTargetSpec({ language: 'cpp', runtime: 'game-recomp' }).runtime, 'game-recomp');
    assert.ok(SUPPORTED_RUNTIMES_BY_LANGUAGE.typescript.includes('multi-framework-migration'));
    assert.ok(SUPPORTED_RUNTIMES_BY_LANGUAGE.python.includes('uv-ruff-strict'));

    assert.throws(
      () => resolveTargetSpec({ language: 'python', runtime: 'browser-es2017-tv' }),
      /Unsupported runtime "browser-es2017-tv" for language "python"/,
    );
  });

  it('should normalize scalar, alias, and topology strictness inputs into [0, 1]', () => {
    assert.equal(normalizeTypingLevel('permissive'), 0);
    assert.equal(normalizeTypingLevel('gradual'), 0.5);
    assert.equal(normalizeTypingLevel('strict'), 1);
    assert.equal(normalizeTypingLevel(-0.5), 0);
    assert.equal(normalizeTypingLevel(1.8), 1);
    assert.equal(normalizeTypingLevel({ default: 0.42 }), 0.42);
    assert.equal(parseTypingStrictnessFlag('gradual'), 'gradual');
    assert.equal(parseTypingStrictnessFlag('0.75'), 0.75);
    assert.throws(() => parseTypingStrictnessFlag('1.5'), /Invalid --typing-strictness/);
  });

  it('should select the most-specific matching zone and apply newCodeFloor only to changed files', () => {
    const topology: TypingTopologySpec = {
      default: 0.4,
      zones: [
        { match: 'src/**', level: 0.5 },
        { match: 'src/legacy/**', level: 0.2 },
        { match: 'src/legacy/payments/**', level: 0.9 },
      ],
      newCodeFloor: 0.8,
      previewHorizon: 0.2,
    };

    const legacyUnchanged = resolveFileTypingStrictness('src/legacy/old.ts', topology, false);
    assert.equal(legacyUnchanged.effectiveLevel, 0.2);
    assert.equal(legacyUnchanged.matchedZone, 'src/legacy/**');
    assert.equal(legacyUnchanged.previewHorizon, 0.2);

    const legacyChanged = resolveFileTypingStrictness('src/legacy/old.ts', topology, true);
    assert.equal(legacyChanged.effectiveLevel, 0.8);

    const paymentsZone = resolveFileTypingStrictness('src/legacy/payments/charge.ts', topology, false);
    assert.equal(paymentsZone.effectiveLevel, 0.9);
    assert.equal(paymentsZone.matchedZone, 'src/legacy/payments/**');
  });

  it('should emit blocking findings for tau <= level and non-blocking lookahead warnings inside previewHorizon', () => {
    const tsFile = {
      relPath: 'src/legacy/adapter.ts',
      content: [
        'export function parseUser(raw: string) {',
        '  const x: any = JSON.parse(raw);',
        '  return x as unknown as { id: string };',
        '}',
      ].join('\n'),
      isChangedFile: false,
    };

    const topology: TypingTopologySpec = {
      default: 0.6,
      previewHorizon: 0.15,
    };

    const res = evaluatePolyglotTyping([tsFile], { language: 'typescript', runtime: 'react' }, topology);
    assert.equal(res.blockingFindings.length, 1);
    assert.equal(res.blockingFindings[0]?.ruleId, 'POLY-TS-EXPORT-RETURN-TYPE');
    assert.equal(res.blockingFindings[0]?.blocking, true);

    assert.equal(res.lookaheadWarnings.length, 1);
    assert.equal(res.lookaheadWarnings[0]?.ruleId, 'POLY-TS-NO-EXPLICIT-ANY');
    assert.equal(res.lookaheadWarnings[0]?.blocking, false);
    assert.equal(res.lookaheadWarnings[0]?.penalty, 0);
  });

  it('should evaluate Python, C#/ASP.NET, and C++ monotone rules accurately', () => {
    const pyRes = evaluatePolyglotTyping(
      [{ relPath: 'app/worker.py', content: 'def run(payload):\n    try:\n        return eval(payload)\n    except:\n        return None  # type: ignore\n' }],
      { language: 'python', runtime: 'fastapi' },
      0.95,
    );
    const pyIds = pyRes.blockingFindings.map((f) => f.ruleId);
    assert.ok(pyIds.includes('POLY-PY-NO-UNSAFE-EXEC'));
    assert.ok(pyIds.includes('POLY-PY-NO-BARE-EXCEPT'));
    assert.ok(pyIds.includes('POLY-PY-UNTYPED-PUBLIC-DEF'));
    assert.ok(pyIds.includes('POLY-PY-NO-TYPE-IGNORE'));

    const csRes = evaluatePolyglotTyping(
      [
        {
          relPath: 'Services/OrderHandler.cs',
          content: [
            'public async void Handle(string id) {',
            '  var sql = "SELECT * FROM Orders WHERE Id=" + id;',
            '  var x = FetchAsync().Result;',
            '  try { DoWork(); } catch (Exception) {}',
            '}',
            'public dynamic Load() => null;',
          ].join('\n'),
        },
      ],
      { language: 'csharp-aspnet', runtime: 'nservicebus-worker' },
      0.9,
    );
    const csIds = csRes.blockingFindings.map((f) => f.ruleId);
    assert.ok(csIds.includes('POLY-CS-NO-EMPTY-CATCH'));
    assert.ok(csIds.includes('POLY-CS-NO-RAW-SQL-CONCAT'));
    assert.ok(csIds.includes('POLY-CS-NO-SYNC-OVER-ASYNC'));
    assert.ok(csIds.includes('POLY-CS-NO-ASYNC-VOID'));
    assert.ok(csIds.includes('POLY-CS-NO-PUBLIC-DYNAMIC'));

    const cppRes = evaluatePolyglotTyping(
      [
        {
          relPath: 'src/engine.cpp',
          content: [
            '#pragma warning(disable: 4996)',
            'void copy(char* dst, const char* src) { strcpy(dst, src); }',
            'void safe() { try { work(); } catch (...) {} }',
            '// STUB finish physics',
          ].join('\n'),
        },
      ],
      { language: 'cpp', runtime: 'game-recomp' },
      0.85,
    );
    const cppIds = cppRes.blockingFindings.map((f) => f.ruleId);
    assert.ok(cppIds.includes('POLY-CPP-NO-UNSAFE-CSTR'));
    assert.ok(cppIds.includes('POLY-CPP-NO-SILENT-CATCH-ALL'));
    assert.ok(cppIds.includes('POLY-CPP-NO-WARNING-DISABLE'));
    assert.ok(cppIds.includes('POLY-CPP-NO-STUB-TODO'));
  });
});

describe('SARIF 2.1.0 external analyzer ingestion and rfc-score CLI integration', () => {
  it('should normalize SARIF 2.1.0 findings from mypy, roslyn, and clang-tidy into RfcScoreFinding[]', () => {
    const sampleSarif = {
      $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
      version: '2.1.0',
      runs: [
        {
          tool: {
            driver: {
              name: 'mypy',
              rules: [{
                id: 'arg-type',
                shortDescription: { text: 'Incompatible argument type' },
                helpUri: 'https://mypy.readthedocs.io/',
              }],
            },
          },
          results: [
            {
              ruleId: 'arg-type',
              level: 'error',
              message: { text: 'Argument 1 has incompatible type "str"; expected "int"' },
              locations: [{ physicalLocation: { artifactLocation: { uri: 'app/service.py' }, region: { startLine: 14 } } }],
            },
            {
              ruleId: 'unused-ignore',
              level: 'warning',
              message: { text: 'Unused type: ignore comment' },
              locations: [{ physicalLocation: { artifactLocation: { uri: 'app/service.py' }, region: { startLine: 22 } } }],
            },
          ],
        },
      ],
    };

    const findings = parseExternalSarif(JSON.stringify(sampleSarif));
    assert.equal(findings.length, 2);
    assert.equal(findings[0]?.ruleId, 'mypy:arg-type');
    assert.equal(findings[0]?.tier, 'MUST');
    assert.equal(findings[0]?.blocking, true);
    assert.equal(findings[0]?.file, 'app/service.py');
    assert.equal(findings[0]?.line, 14);
    assert.equal(findings[1]?.tier, 'SHOULD');
    assert.equal(findings[1]?.blocking, false);

    assert.throws(() => parseExternalSarif('{}'), /Invalid SARIF 2.1.0 payload/);
  });

  it('should integrate --language, --runtime, --typing-strictness, and --sarif-in inside runRfcScore and CLI', async () => {
    const dir = makeTempDir({
      'manifest.json': JSON.stringify({
        schemaVersion: '1.0',
        version: 'v2.17',
        name: 'Polyglot Test Manifest',
        defaultThresholds: { failUnder: 85, warnUnder: 95, failOnMust: true },
        rules: [],
      }),
      'app/pipeline.py': 'def process(items):\n    return items\n',
      'reports/mypy.sarif': JSON.stringify({
        version: '2.1.0',
        runs: [
          {
            tool: { driver: { name: 'pyright' } },
            results: [
              {
                ruleId: 'reportGeneralTypeIssues',
                level: 'error',
                message: { text: 'Return type mismatch' },
                locations: [{ physicalLocation: { artifactLocation: { uri: 'app/pipeline.py' }, region: { startLine: 2 } } }],
              },
            ],
          },
        ],
      }),
    });

    const loadedSarif = loadExternalSarifFiles(dir, ['reports/mypy.sarif']);
    assert.equal(loadedSarif.length, 1);

    const report = await runRfcScore({
      rootDir: dir,
      rfcSource: path.join(dir, 'manifest.json'),
      allFiles: true,
      target: { language: 'python', runtime: 'data-ml-pipeline' },
      typingStrictness: 0.7,
      sarifIn: ['reports/mypy.sarif'],
    });

    assert.equal(report.ok, false);
    assert.equal(report.target?.language, 'python');
    assert.equal(report.target?.runtime, 'data-ml-pipeline');
    assert.equal(report.sarifFindingsCount, 1);
    assert.ok(report.findings.some((f) => f.ruleId === 'POLY-PY-UNTYPED-PUBLIC-DEF'));
    assert.ok(report.findings.some((f) => f.ruleId === 'pyright:reportGeneralTypeIssues'));

    const cliRes = await dispatchGovernanceCli(
      [
        'rfc-score',
        '--root',
        dir,
        '--rfc-source',
        path.join(dir, 'manifest.json'),
        '--all',
        '--language',
        'python',
        '--runtime',
        'fastapi',
        '--typing-strictness',
        '0.3',
        '--warn-only',
      ],
      { cwd: dir },
    );
    assert.equal(cliRes.ok, true);
  });
});
