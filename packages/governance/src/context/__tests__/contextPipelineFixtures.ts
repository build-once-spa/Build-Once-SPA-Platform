import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_AI_CONTEXT_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { FALLBACK_RFC_MANIFEST } from '#rfc/rfcFallbackManifest.ts';
import type { RfcManifest } from '#rfc/types/score.ts';
import type { AiContextSettings, ContextRuleRecord } from '../types.ts';

export const CONTRACT_PIN_VERSION = 'v2.49';

export const CONTRACT_RULES: readonly ContextRuleRecord[] = [
  {
    id: 'CORE-STRICT-01',
    scope: 'global',
    tier: 'MUST',
    title: 'Zero explicit any or unsafe casts',
    cues: ['ALWAYS', 'PRE-EDIT'],
    module: 'style-rules',
    anchor: 'CORE-STRICT-01',
    aliases: ['LEGACY-NO-ANY'],
  },
  {
    id: 'CORE-VERBATIM-00',
    scope: 'global',
    tier: 'MUST',
    title: 'Always ask approval before irreversible mutations',
    cues: ['ALWAYS', 'PRE-EDIT'],
    module: 'gate-rules',
    anchor: 'CORE-VERBATIM-00',
  },
  {
    id: 'CORE-DOCS-02',
    scope: 'global',
    tier: 'SHOULD',
    title: 'Keep README links relative and verified',
    cues: ['DOCS'],
    module: 'docs-rules',
    anchor: 'CORE-DOCS-02',
  },
  {
    id: 'WS-BUILD-01',
    scope: 'workspace',
    tier: 'MUST',
    title: 'Build platform dependencies before consumer checks',
    cues: ['ALWAYS', 'PRE-VERIFY'],
    module: 'workspace-rules',
    anchor: 'WS-BUILD-01',
    aliases: ['OLD-WS-BUILD'],
  },
  {
    id: 'WS-TESTS-02',
    scope: 'workspace',
    tier: 'SHOULD',
    title: 'Run mirrored workspace unit tests after edits',
    cues: ['PRE-VERIFY'],
    module: 'workspace-rules',
    anchor: 'WS-TESTS-02',
  },
];

export const CONTRACT_MANIFEST: RfcManifest = {
  ...FALLBACK_RFC_MANIFEST,
  version: CONTRACT_PIN_VERSION,
};

export const createContractSettings = (
  scope: 'global' | 'workspace',
  budgetBytes: number,
  overrides: Partial<AiContextSettings['rules']> = {},
): AiContextSettings => ({
  ...DEFAULT_AI_CONTEXT_CONFIG,
  budgets: { alwaysLoadedBytes: budgetBytes },
  rfc: { ref: CONTRACT_PIN_VERSION, manifestPath: 'manifest.json' },
  targets:
    scope === 'global'
      ? [
          { kind: 'agents-md', path: 'dist/AGENTS.global.md' },
          { kind: 'claude-md', path: 'dist/CLAUDE.global.md' },
          { kind: 'gemini-md', path: 'dist/GEMINI.global.md' },
        ]
      : [
          { kind: 'agents-md', path: 'AGENTS.md' },
          { kind: 'cursor-rules', path: '.cursor/rules/core.mdc' },
          { kind: 'copilot-instructions', path: '.github/copilot-instructions.md' },
        ],
  rules: {
    registryPath: 'rules/registry.json',
    scope,
    digest: { enabled: true, verbatimIds: ['CORE-VERBATIM-00'] },
    ...overrides,
  },
});

export const writeContractWorkspace = (
  rootDir: string,
  rules: readonly ContextRuleRecord[] = CONTRACT_RULES,
): void => {
  fs.mkdirSync(path.join(rootDir, '.ai', 'modules'), { recursive: true });
  fs.mkdirSync(path.join(rootDir, 'rules'), { recursive: true });

  fs.writeFileSync(
    path.join(rootDir, '.ai', 'core.md'),
    [
      '# Contract Baseline',
      '',
      '- **Approval Gate (`CORE-VERBATIM-00`, `MUST`):** Always ask approval before irreversible mutations.',
      '',
    ].join('\n'),
    'utf8',
  );

  fs.writeFileSync(
    path.join(rootDir, '.ai', 'modules', 'style-rules.md'),
    '---\ndescription: Strict typing rules\n---\n<!-- rule:CORE-STRICT-01 -->\nNever use explicit `any` or unsafe type assertions.\n',
    'utf8',
  );
  fs.writeFileSync(
    path.join(rootDir, '.ai', 'modules', 'gate-rules.md'),
    '---\ndescription: Approval gate rules\n---\n<!-- rule:CORE-VERBATIM-00 -->\nAlways obtain explicit human consent before irreversible Zone 1 actions.\n',
    'utf8',
  );
  fs.writeFileSync(
    path.join(rootDir, '.ai', 'modules', 'docs-rules.md'),
    '---\ndescription: Documentation rules\n---\n<!-- rule:CORE-DOCS-02 -->\nKeep Markdown links relative inside the repository.\n',
    'utf8',
  );
  fs.writeFileSync(
    path.join(rootDir, '.ai', 'modules', 'workspace-rules.md'),
    [
      '---',
      'description: Workspace build and test rules',
      '---',
      '<!-- rule:WS-BUILD-01 -->',
      'Build upstream packages before running downstream workspace checks.',
      '',
      '<!-- rule:WS-TESTS-02 -->',
      'Execute mirrored unit tests after every behavioral edit.',
      '',
    ].join('\n'),
    'utf8',
  );

  fs.writeFileSync(
    path.join(rootDir, 'rules', 'registry.json'),
    JSON.stringify({ schemaVersion: '1.0', version: '1.0.0', rules }, null, 2),
    'utf8',
  );
  fs.writeFileSync(path.join(rootDir, 'manifest.json'), JSON.stringify(CONTRACT_MANIFEST), 'utf8');
};
