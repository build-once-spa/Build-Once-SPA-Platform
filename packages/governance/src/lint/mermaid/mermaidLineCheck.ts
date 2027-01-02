import { MERMAID_DIAGRAM_KIND, MERMAID_VIOLATION_CODE } from './enums.ts';
import { checkSequenceDiagramLine, type MermaidDiagramKind } from './sequenceDiagramCheck.ts';
import type { MermaidViolation } from './types.ts';

const HTML_TAG_RE = /<\/?(?:br|b|i|u|s|p|strong|em|span|div|sub|sup|code|pre|small|big|font|hr|ul|ol|li|table|tr|td|th)\b[^>]*>/i;
const RAW_NEWLINE_RE = /\\n/;
const EDGE_LABEL_RE = /(?:-->|-.->|==>|---|-\.-)\s*\|([^|\n]+)\|/g;
const EDGE_PUNCTUATION_RE = /[()[\]{}:;/&<>]/;
const INNER_DIRECTION_RE = /^\s*direction\s+(?:TB|TD|BT|RL|LR)\b/i;
const NON_ASCII_OPERATOR_RE = /[→←—≤≥]/;

/** Validates one line inside a Mermaid code fence for mobile-unsafe syntax. */
export const checkMermaidLine = (
  file: string,
  lineNum: number,
  raw: string,
  subgraphDepth: number,
  diagramKind: MermaidDiagramKind,
): MermaidViolation[] => {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('%%')) return [];
  const hits: MermaidViolation[] = [];

  if (HTML_TAG_RE.test(trimmed)) {
    hits.push({
      file,
      line: lineNum,
      code: MERMAID_VIOLATION_CODE.HTML_TAG,
      message: `${file}:${lineNum}: HTML tag inside Mermaid block breaks Android rendering`,
    });
  }
  if (RAW_NEWLINE_RE.test(trimmed)) {
    hits.push({
      file,
      line: lineNum,
      code: MERMAID_VIOLATION_CODE.RAW_NEWLINE_ESCAPE,
      message: `${file}:${lineNum}: raw \\n escape inside Mermaid label breaks mobile rendering`,
    });
  }

  if (diagramKind !== MERMAID_DIAGRAM_KIND.SEQUENCE) {
    for (const match of trimmed.matchAll(EDGE_LABEL_RE)) {
      const label = (match[1] ?? '').trim();
      if (!label) continue;
      const isQuoted = label.startsWith('"') && label.endsWith('"') && label.length >= 2;
      const inner = isQuoted ? label.slice(1, -1) : label;

      if (isQuoted && EDGE_PUNCTUATION_RE.test(inner)) {
        hits.push({
          file,
          line: lineNum,
          code: MERMAID_VIOLATION_CODE.QUOTED_EDGE_PUNCTUATION,
          message: `${file}:${lineNum}: quoted edge label |${label}| contains / or special punctuation unsafe on mobile Mermaid`,
        });
      } else if (!isQuoted && EDGE_PUNCTUATION_RE.test(label)) {
        hits.push({
          file,
          line: lineNum,
          code: MERMAID_VIOLATION_CODE.UNQUOTED_EDGE_PUNCTUATION,
          message: `${file}:${lineNum}: unquoted special punctuation in Mermaid edge label |${label}|`,
        });
      }
    }
  } else {
    hits.push(...checkSequenceDiagramLine(file, lineNum, trimmed));
  }

  if (subgraphDepth > 0 && INNER_DIRECTION_RE.test(trimmed)) {
    hits.push({
      file,
      line: lineNum,
      code: MERMAID_VIOLATION_CODE.INNER_SUBGRAPH_DIRECTION,
      message: `${file}:${lineNum}: inner direction directive inside subgraph is unsafe on mobile Mermaid`,
    });
  }
  if (NON_ASCII_OPERATOR_RE.test(trimmed)) {
    hits.push({
      file,
      line: lineNum,
      code: MERMAID_VIOLATION_CODE.NON_ASCII_OPERATOR,
      message: `${file}:${lineNum}: non-ASCII Mermaid operator (use ASCII ->, --, <=, >=)`,
    });
  }

  return hits;
};
