import fs from 'node:fs';
import path from 'node:path';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { collectTsFiles } from '#lint/lintPathUtils.ts';
import { formatTypeScriptSource } from '#lint/readability/codeFormatEngine.ts';
import { getOptionalFlag } from '../core/flagUtils.ts';
import { GOV_CLI_FLAG } from '../core/govCliFlagEnums.ts';
import { createGovFailure, createGovSuccess } from '../core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '../core/types.ts';

const resolveFormatTargets = (
  rootDir: string,
  args: readonly string[],
  skipDirs: ReadonlySet<string>,
): string[] => {
  if (args.length === 0) return collectTsFiles(rootDir, skipDirs);

  const files: string[] = [];
  for (const arg of args) {
    const resolved = path.resolve(rootDir, arg);
    if (!fs.existsSync(resolved)) continue;

    const stat = fs.statSync(resolved);
    if (stat.isDirectory()) {
      files.push(...collectTsFiles(resolved, skipDirs));
    } else if (stat.isFile() && /\.(?:ts|tsx|mts)$/.test(resolved)) {
      files.push(resolved);
    }
  }

  return [...new Set(files)].sort();
};

/** Handles `build-once-gov format [--check | --write] [paths...]`. */
export const handleFormat = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const rootDir = getOptionalFlag(event.flags, GOV_CLI_FLAG.ROOT) ?? event.cwd;
  const writeMode = Boolean(event.flags['write']);
  const checkMode = Boolean(event.flags['check']) || !writeMode;

  const loaded = await event.services.loadGovernanceConfig(
    rootDir,
    getOptionalFlag(event.flags, GOV_CLI_FLAG.CONFIG),
  );
  const skipDirs = new Set(loaded.config.lint.skipDirs);
  const targetFiles = resolveFormatTargets(rootDir, event.args ?? [], skipDirs);
  const tsMod = (await import('typescript')).default;
  const changedFiles: string[] = [];

  for (const filePath of targetFiles) {
    const original = fs.readFileSync(filePath, 'utf8');
    const formatted = formatTypeScriptSource(tsMod, filePath, original);
    if (formatted === original) continue;

    const rel = path.relative(rootDir, filePath).replace(/\\/g, '/');
    changedFiles.push(rel);
    if (writeMode) {
      fs.writeFileSync(filePath, formatted, 'utf8');
    }
  }

  const data = {
    checked: targetFiles.length,
    changed: changedFiles.length,
    write: writeMode,
    files: changedFiles,
  };

  if (checkMode && changedFiles.length > 0) {
    return createGovFailure(
      'Format Check Failed',
      `${changedFiles.length} file(s) require formatting. Run \`build-once-gov format --write\` to fix.`,
      HTTP_STATUS.UNPROCESSABLE_ENTITY,
      data,
    );
  }

  const message = writeMode
    ? `Formatted ${changedFiles.length} of ${targetFiles.length} file(s).`
    : `All ${targetFiles.length} file(s) are properly formatted.`;
  return createGovSuccess(message, data, HTTP_STATUS.OK);
};
