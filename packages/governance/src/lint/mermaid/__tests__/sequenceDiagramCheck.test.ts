import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { MERMAID_DIAGRAM_KIND, MERMAID_VIOLATION_CODE } from '../enums.ts';
import { checkSequenceDiagramLine, detectDiagramKind } from '../sequenceDiagramCheck.ts';

describe('lint/mermaid/sequenceDiagramCheck', () => {
  it('detects sequenceDiagram and flowchart/graph headers', () => {
    assert.equal(detectDiagramKind('sequenceDiagram', MERMAID_DIAGRAM_KIND.UNKNOWN), MERMAID_DIAGRAM_KIND.SEQUENCE);
    assert.equal(detectDiagramKind('flowchart LR', MERMAID_DIAGRAM_KIND.UNKNOWN), MERMAID_DIAGRAM_KIND.FLOWCHART);
    assert.equal(detectDiagramKind('graph TD', MERMAID_DIAGRAM_KIND.UNKNOWN), MERMAID_DIAGRAM_KIND.FLOWCHART);
    assert.equal(detectDiagramKind('flowchart LR', MERMAID_DIAGRAM_KIND.SEQUENCE), MERMAID_DIAGRAM_KIND.SEQUENCE);
  });

  it('flags quoted aliases, semicolons, hashes, and raw operators in Note/alias text', () => {
    const aliasHits = checkSequenceDiagramLine('doc.md', 2, 'participant A as "Alice #1";');
    assert.deepEqual(
      aliasHits.map((h) => h.code),
      [
        MERMAID_VIOLATION_CODE.SEQUENCE_QUOTED_ALIAS,
        MERMAID_VIOLATION_CODE.SEQUENCE_SEMICOLON,
        MERMAID_VIOLATION_CODE.SEQUENCE_HASH_COLLISION,
      ],
    );

    const noteHits = checkSequenceDiagramLine('doc.md', 3, 'Note over A,B: x -> y <= 1');
    assert.deepEqual(noteHits.map((h) => h.code), [MERMAID_VIOLATION_CODE.SEQUENCE_RAW_OPERATOR]);

    assert.deepEqual(checkSequenceDiagramLine('doc.md', 4, 'A->>B: clean message'), []);
  });
});
