import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import type { ResolvedLintStructureConfig } from '../config/structurePolicyTypes.ts';

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

/** Validates `tsconfig.json` strict compiler flags against `policy.requiredTsCompilerFlags`. */
export function checkStrictTsConfig(
  ts: typeof TsModule,
  rootDir: string,
  policy: ResolvedLintStructureConfig,
): string[] {
  if (!policy.strictTsConfig) return [];

  const tsconfigPath = path.join(rootDir, 'tsconfig.json');
  if (!fs.existsSync(tsconfigPath)) return [];

  const rawText = fs.readFileSync(tsconfigPath, 'utf8');
  const parsed = ts.parseConfigFileTextToJson(tsconfigPath, rawText);
  if (parsed.error || !isPlainRecord(parsed.config)) {
    return ['tsconfig.json: invalid JSON/JSONC configuration (RFC-001-STRICT-TSCONFIG)'];
  }

  const compilerOptions = parsed.config['compilerOptions'];
  if (!isPlainRecord(compilerOptions)) {
    return ['tsconfig.json: missing compilerOptions block (RFC-001-STRICT-TSCONFIG)'];
  }

  const hits: string[] = [];
  for (const flag of policy.requiredTsCompilerFlags) {
    if (compilerOptions[flag] !== true) {
      hits.push(`tsconfig.json: missing strict compilerOptions.${flag}: true (RFC-001-STRICT-TSCONFIG)`);
    }
  }

  return hits;
}
