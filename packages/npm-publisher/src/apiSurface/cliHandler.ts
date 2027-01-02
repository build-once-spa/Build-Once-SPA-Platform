import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import { API_SURFACE_ERROR_CODE } from '../config/apiSurfaceEnums.ts';
import { PUBLISH_CLI_COMMAND, PUBLISH_CLI_RESPONSE_TYPE } from '../config/cliEnums.ts';
import { diffApiSurface } from './diffApiSurface.ts';
import { ApiSurfaceError } from './errors.ts';
import { evaluateSemverCompliance } from './evaluateSemverCompliance.ts';
import { extractApiSurface } from './extractApiSurface.ts';
import type { ApiSurfaceCliResponse } from './types.ts';

const getStr = (flags: Record<string, string | boolean>, key: string): string | undefined => {
  const val = flags[key];
  return typeof val === 'string' ? val : undefined;
};

const readProposedVersionFromPkg = async (pkgDir: string): Promise<string> => {
  const raw = await readFile(path.join(pkgDir, PACKAGE_MANIFEST_FILENAME), 'utf8');
  const parsed: unknown = JSON.parse(raw);
  if (typeof parsed !== 'object' || parsed === null || !('version' in parsed) || typeof parsed.version !== 'string') {
    throw new ApiSurfaceError(API_SURFACE_ERROR_CODE.INVALID_SEMVER_VERSION, `Missing string "version" in ${path.join(pkgDir, PACKAGE_MANIFEST_FILENAME)}.`);
  }
  return parsed.version;
};

/** Handles `api-diff` and `check-semver` CLI subcommands with fail-closed validation. */
export const handleApiSurfaceCliCommand = async (
  command: 'api-diff' | 'check-semver',
  flags: Record<string, string | boolean>,
  cwd: string,
): Promise<ApiSurfaceCliResponse> => {
  const beforePath = getStr(flags, 'before');
  const afterPath = getStr(flags, 'after');
  if (!beforePath || !afterPath) {
    return {
      ok: false,
      body: {
        code: 400,
        type: PUBLISH_CLI_RESPONSE_TYPE.INVALID_CLI_ARGS,
        message: `${command} requires --before <dts> and --after <dts>.`,
      },
    };
  }

  try {
    const [beforeDts, afterDts] = await Promise.all([
      readFile(path.resolve(cwd, beforePath), 'utf8'),
      readFile(path.resolve(cwd, afterPath), 'utf8'),
    ]);
    const packageName = getStr(flags, 'package-name');

    const beforeSnap = extractApiSurface({
      dtsContent: beforeDts,
      entryFile: beforePath,
      ...(packageName ? { packageName } : {}),
    });
    const afterSnap = extractApiSurface({
      dtsContent: afterDts,
      entryFile: afterPath,
      ...(packageName ? { packageName } : {}),
    });

    const diff = diffApiSurface(beforeSnap, afterSnap);

    if (command === PUBLISH_CLI_COMMAND.API_DIFF) {
      const failOnBreaking = Boolean(flags['fail-on-breaking']) && diff.breaking;
      return {
        ok: !failOnBreaking,
        body: {
          code: failOnBreaking ? 422 : 200,
          type: failOnBreaking ? PUBLISH_CLI_RESPONSE_TYPE.API_SURFACE_BREAKING : PUBLISH_CLI_RESPONSE_TYPE.API_SURFACE_DIFF,
          message: failOnBreaking ? 'Breaking API surface changes detected' : `Recommended SemVer bump: ${diff.recommendedBump}`,
          data: diff,
        },
      };
    }

    const baseVersion = getStr(flags, 'base-version') ?? getStr(flags, 'from-version');
    if (!baseVersion) {
      return {
        ok: false,
        body: {
          code: 400,
          type: PUBLISH_CLI_RESPONSE_TYPE.INVALID_CLI_ARGS,
          message: 'check-semver requires --base-version <semver>.',
        },
      };
    }

    const pkgDir = path.resolve(cwd, getStr(flags, 'package-dir') ?? '.');
    const proposedVersion = getStr(flags, 'proposed-version') ?? (await readProposedVersionFromPkg(pkgDir));
    const waiverReason = getStr(flags, 'waiver');
    const result = evaluateSemverCompliance({
      baseVersion,
      proposedVersion,
      diff,
      ...(waiverReason !== undefined ? { waiverReason } : {}),
    });

    return {
      ok: result.ok,
      body: {
        code: result.ok ? 200 : 422,
        type: result.ok ? PUBLISH_CLI_RESPONSE_TYPE.SEMVER_COMPLIANCE_PASSED : PUBLISH_CLI_RESPONSE_TYPE.SEMVER_COMPLIANCE_FAILED,
        message: result.reason,
        data: { ...result, diff },
      },
    };
  } catch (err) {
    if (err instanceof ApiSurfaceError) {
      return {
        ok: false, body: {
          code: 422,
          type: err.code,
          message: err.message,
          data: err.details,
        }
      };
    }
    throw err;
  }
};
