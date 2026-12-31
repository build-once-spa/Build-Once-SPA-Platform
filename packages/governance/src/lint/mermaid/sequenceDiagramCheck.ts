import { MERMAID_DIAGRAM_KIND, MERMAID_VIOLATION_CODE } from './enums.ts';
import type { MermaidViolation } from './types.ts';

/** Closed-world Mermaid diagram kind tracked per fenced block. */
export type MermaidDiagramKind = (typeof MERMAID_DIAGRAM_KIND)[keyof typeof MERMAID_DIAGRAM_KIND];

const SEQUENCE_HEADER_RE = /^sequenceDiagram\b/i;
const FLOWCHART_HEADER_RE = /^(?:flowchart|graph)\b/i;
const SEQUENCE_QUOTED_ALIAS_RE = /^\s*(?:participant|actor)\s+\S+\s+as\s+["'`]/i;
const SEQUENCE_ALIAS_TEXT_RE = /^\s*(?:participant|actor)\s+\S+\s+as\s+(.+)$/i;
const SEQUENCE_NOTE_TEXT_RE = /^\s*Note\s+(?:left\s+of|right\s+of|over)\s+[^:]+:\s*(.*)$/i;
const SEQUENCE_MESSAGE_TEXT_RE = /^\s*[^:\n]+?(?:->>|-->>|->|-->|-x|--x|-\)|--\))\s*[+-]?[^:\n]*:\s*(.*)$/;
const SEQUENCE_RAW_OP_RE = /(?:->|<=|>=)/;

/** Detects whether a fenced Mermaid block header starts a `sequenceDiagram` or `flowchart`/`graph`. */
export const detectDiagramKind = (trimmed: string, current: MermaidDiagramKind): MermaidDiagramKind => {
  if (current !== MERMAID_DIAGRAM_KIND.UNKNOWN) return current;
  if (SEQUENCE_HEADER_RE.test(trimmed)) return MERMAID_DIAGRAM_KIND.SEQUENCE;
  if (FLOWCHART_HEADER_RE.test(trimmed)) return MERMAID_DIAGRAM_KIND.FLOWCHART;
  return MERMAID_DIAGRAM_KIND.UNKNOWN;
};

/** Checks a single non-comment line inside a Mermaid `sequenceDiagram` block for mobile-unsafe syntax. */
export const checkSequenceDiagramLine = (file: string, lineNum: number, trimmed: string): MermaidViolation[] => {
  const hits: MermaidViolation[] = [];

  if (SEQUENCE_QUOTED_ALIAS_RE.test(trimmed)) {
    hits.push({
      file,
      line: lineNum,
      code: MERMAID_VIOLATION_CODE.SEQUENCE_QUOTED_ALIAS,
      message: `${file}:${lineNum}: quoted participant/actor alias in sequenceDiagram breaks mobile Mermaid`,
    });
  }

  const aliasText = SEQUENCE_ALIAS_TEXT_RE.exec(trimmed)?.[1];
  const noteText = SEQUENCE_NOTE_TEXT_RE.exec(trimmed)?.[1];
  const messageText = SEQUENCE_MESSAGE_TEXT_RE.exec(trimmed)?.[1];
  const candidateTexts = [aliasText, noteText, messageText].filter((t): t is string => t !== undefined);

  if (candidateTexts.some((t) => t.includes(';')) || trimmed.endsWith(';')) {
    hits.push({
      file,
      line: lineNum,
      code: MERMAID_VIOLATION_CODE.SEQUENCE_SEMICOLON,
      message: `${file}:${lineNum}: semicolon (;) inside sequenceDiagram Note/message/alias breaks mobile Mermaid`,
    });
  }

  if (candidateTexts.some((t) => t.includes('#'))) {
    hits.push({
      file,
      line: lineNum,
      code: MERMAID_VIOLATION_CODE.SEQUENCE_HASH_COLLISION,
      message: `${file}:${lineNum}: hash (#) inside sequenceDiagram alias/Note/message collides with entity lexer`,
    });
  }

  const noteOrAliasTexts = [aliasText, noteText].filter((t): t is string => t !== undefined);
  if (noteOrAliasTexts.some((t) => SEQUENCE_RAW_OP_RE.test(t))) {
    hits.push({
      file,
      line: lineNum,
      code: MERMAID_VIOLATION_CODE.SEQUENCE_RAW_OPERATOR,
      message: `${file}:${lineNum}: raw ->, <=, or >= inside sequenceDiagram Note/alias text breaks mobile Mermaid`,
    });
  }

  return hits;
};
