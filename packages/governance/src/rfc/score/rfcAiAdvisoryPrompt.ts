import fs from 'node:fs';
import path from 'node:path';
import type { RfcRuleSpec } from '../types/score.ts';

/** Normalized advisory item parsed from model output. */
export interface RawAdvisoryItem {
  readonly ruleId?: string;
  readonly file?: string;
  readonly line?: number;
  readonly message?: string;
  readonly fixSuggestion?: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

/** Builds a compact prompt with semantic rubrics, optional example grounding, and bounded file snippets. */
export const buildCompactAdvisoryPrompt = (
  rules: readonly RfcRuleSpec[],
  rootDir: string,
  files: readonly string[],
  examplesByRuleId?: ReadonlyMap<string, string>,
): string => {
  const ruleLines = rules.map((r) => {
    const base = `- ${r.id} (${r.rfc} ${r.section}): ${r.rubric ?? r.title}`;
    const grounding = examplesByRuleId?.get(r.id);
    if (!grounding) return base;
    const indented = grounding.split('\n').map((line) => `  ${line}`).join('\n');
    return `${base}\n${indented}`;
  });
  const snippets = files.slice(0, 8).map((rel) => {
    const text = fs.readFileSync(path.join(rootDir, rel), 'utf8').slice(0, 1200);
    return `FILE: ${rel}\n${text}`;
  });

  return [
    'Review the changed files strictly against these RFC advisory rubrics.',
    'Return ONLY valid JSON: {"findings":[{"ruleId":"","file":"","line":1,"message":"","fixSuggestion":""}]}.',
    'Return {"findings":[]} if compliant.',
    '',
    'RUBRICS:',
    ...ruleLines,
    '',
    'FILES:',
    ...snippets,
  ].join('\n');
};

/** Extracts validated advisory finding items from a chat-completion JSON payload. */
export const extractAdvisoryItems = (rawResponse: string): readonly RawAdvisoryItem[] => {
  const outer: unknown = JSON.parse(rawResponse);
  if (!isRecord(outer) || !Array.isArray(outer['choices'])) return [];

  const firstChoice: unknown = outer['choices'][0];
  const message = isRecord(firstChoice) && isRecord(firstChoice['message']) ? firstChoice['message'] : undefined;
  const content = message && typeof message['content'] === 'string' ? message['content'] : '{"findings":[]}';

  const jsonStart = content.indexOf('{');
  const jsonEnd = content.lastIndexOf('}');
  if (jsonStart < 0 || jsonEnd <= jsonStart) return [];

  const inner: unknown = JSON.parse(content.slice(jsonStart, jsonEnd + 1));
  if (!isRecord(inner) || !Array.isArray(inner['findings'])) return [];

  return inner['findings'].filter(isRecord).map((item) => {
    const ruleId = typeof item['ruleId'] === 'string' ? item['ruleId'] : undefined;
    const file = typeof item['file'] === 'string' ? item['file'] : undefined;
    const line = typeof item['line'] === 'number' ? item['line'] : undefined;

    const message = typeof item['message'] === 'string' ? item['message'] : undefined;
    const fixSuggestion = typeof item['fixSuggestion'] === 'string' ? item['fixSuggestion'] : undefined;

    return {
      ...(ruleId === undefined ? {} : { ruleId }),
      ...(file === undefined ? {} : { file }),
      ...(line === undefined ? {} : { line }),
      ...(message === undefined ? {} : { message }),
      ...(fixSuggestion === undefined ? {} : { fixSuggestion }),
    };
  });
};
