import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  checkMermaidMobileSafe,
  checkMermaidMobileSafeInMarkdown,
} from '../mermaidMobileSafeCheck.ts';
import {
  MERMAID_CHECK_MODE,
  MERMAID_VIOLATION_CODE,
  isMermaidCheckMode,
  isMermaidViolationCode,
} from '../enums.ts';

describe('lint/mermaid/mermaidMobileSafeCheck', () => {
  it('validates closed-world enum guards', () => {
    assert.equal(isMermaidCheckMode('error'), true);
    assert.equal(isMermaidCheckMode('unknown'), false);
    assert.equal(isMermaidViolationCode(MERMAID_VIOLATION_CODE.HTML_TAG), true);
    assert.equal(isMermaidViolationCode('BOGUS'), false);
  });

  it('flags HTML tags, raw \\n escapes, unquoted edge punctuation, inner direction, and non-ASCII operators', () => {
    const md = [
      '```mermaid',
      'flowchart LR',
      '  subgraph G["Sub"]',
      '    direction TB',
      '    A["Line1<br/>Line2"] -->|check (a/b)| B["bad\\nlabel"]',
      '    B --> C["x → y ≤ 10"]',
      '  end',
      '```',
    ].join('\n');

    const res = checkMermaidMobileSafeInMarkdown(md, 'docs/sample.md');
    const codes = res.violations.map((v) => v.code);
    assert.equal(res.blocksScanned, 1);
    assert.ok(codes.includes(MERMAID_VIOLATION_CODE.INNER_SUBGRAPH_DIRECTION));
    assert.ok(codes.includes(MERMAID_VIOLATION_CODE.HTML_TAG));
    assert.ok(codes.includes(MERMAID_VIOLATION_CODE.UNQUOTED_EDGE_PUNCTUATION));
    assert.ok(codes.includes(MERMAID_VIOLATION_CODE.RAW_NEWLINE_ESCAPE));
    assert.ok(codes.includes(MERMAID_VIOLATION_CODE.NON_ASCII_OPERATOR));
  });

  it('allows clean ASCII Mermaid diagrams and clean quoted edge labels', () => {
    const md = [
      '```mermaid',
      'flowchart LR',
      '  subgraph G["Sub"]',
      '    A["Line1, Line2"] -->|"check a b"| B["clean label"]',
      '    B --> C["x -> y <= 10"]',
      '  end',
      '```',
    ].join('\n');

    const res = checkMermaidMobileSafeInMarkdown(md, 'docs/clean.md');
    assert.equal(res.blocksScanned, 1);
    assert.equal(res.violations.length, 0);
  });

  it('flags quoted flowchart edge labels containing / or special punctuation', () => {
    const md = [
      '```mermaid',
      'flowchart LR',
      '  A -->|"a/b"| B',
      '  B -->|"check (a/b)"| C',
      '```',
    ].join('\n');

    const res = checkMermaidMobileSafeInMarkdown(md, 'docs/quoted-edge.md');
    assert.equal(res.violations.length, 2);
    assert.ok(res.violations.every((v) => v.code === MERMAID_VIOLATION_CODE.QUOTED_EDGE_PUNCTUATION));
  });

  it('flags sequenceDiagram semicolons, hashes, quoted aliases, and raw operators in Note/alias text', () => {
    const bad = [
      '```mermaid',
      'sequenceDiagram',
      '  participant U as "User #1"',
      '  participant S as Service; Worker',
      '  Note over U,S: check a -> b and x <= 1; #note',
      '  U->>S: call #2;',
      '```',
    ].join('\n');

    const res = checkMermaidMobileSafeInMarkdown(bad, 'docs/seq-bad.md');
    const codes = new Set(res.violations.map((v) => v.code));
    assert.ok(codes.has(MERMAID_VIOLATION_CODE.SEQUENCE_QUOTED_ALIAS));
    assert.ok(codes.has(MERMAID_VIOLATION_CODE.SEQUENCE_HASH_COLLISION));
    assert.ok(codes.has(MERMAID_VIOLATION_CODE.SEQUENCE_SEMICOLON));
    assert.ok(codes.has(MERMAID_VIOLATION_CODE.SEQUENCE_RAW_OPERATOR));

    const clean = [
      '```mermaid',
      'sequenceDiagram',
      '  participant U as User',
      '  participant S as Service Worker',
      '  Note over U,S: clean note text',
      '  U->>S: request token',
      '  S->U: ack',
      '```',
    ].join('\n');

    const cleanRes = checkMermaidMobileSafeInMarkdown(clean, 'docs/seq-clean.md');
    assert.equal(cleanRes.violations.length, 0);
  });

  it('supports directory scan and warn/off modes', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mermaid-safe-'));
    try {
      fs.writeFileSync(path.join(tmp, 'README.md'), '```mermaid\nflowchart TD\n  A["x<br>y"] --> B\n```\n');
      const errRes = checkMermaidMobileSafe(tmp);
      assert.equal(errRes.ok, false);
      assert.equal(errRes.violations.length, 1);

      const warnRes = checkMermaidMobileSafe(tmp, { mode: MERMAID_CHECK_MODE.WARN });
      assert.equal(warnRes.ok, true);
      assert.equal(warnRes.warnings.length, 1);

      const offRes = checkMermaidMobileSafe(tmp, { mode: MERMAID_CHECK_MODE.OFF });
      assert.equal(offRes.ok, true);
      assert.equal(offRes.filesScanned, 0);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
