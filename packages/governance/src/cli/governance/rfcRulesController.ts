import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import type { loadGovernanceConfig } from '#config/loader.ts';
import { auditRfcRuleReferences, formatRfcRuleMigrationMarkdown } from '#rfc/rfcReferenceAudit.ts';
import {
  buildRfcRuleMigrationMap,
  diffRfcManifests,
  resolveRfcRuleId,
  validateRfcRuleLifecycle,
} from '#rfc/rfcRuleLifecycle.ts';
import type { RfcManifest, RfcScoreOptions } from '#rfc/types/score.ts';
import { getOptionalFlag } from '../core/flagUtils.ts';
import { GOV_CLI_FLAG } from '../core/govCliFlagEnums.ts';
import { CLI_ERROR_TYPE, createGovFailure, createGovSuccess } from '../core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '../core/types.ts';

const isLocalOrUrlRevision = (revision: string): boolean => {
  return /^https?:\/\//i.test(revision) || revision.startsWith('.') || revision.startsWith('/') || revision.endsWith('.json');
};

type ResolvedGovernance = Awaited<ReturnType<typeof loadGovernanceConfig>>;
type RfcScoreCliConfig = ResolvedGovernance['config']['rfcScore'];

const manifestOptions = (
  event: GovernanceCliEvent,
  rootDir: string,
  cfg: RfcScoreCliConfig,
  revision?: string,
): RfcScoreOptions => {
  const flags = event.flags;
  const rfcRef = revision === undefined ? getOptionalFlag(flags, 'ref') : (isLocalOrUrlRevision(revision) ? undefined : revision);
  const rfcSource = revision === undefined ? getOptionalFlag(flags, 'rfc-source') : (isLocalOrUrlRevision(revision) ? revision : undefined);

  return {
    rootDir,
    rfcRepo: getOptionalFlag(flags, 'rfc-repo') ?? cfg.rfcRepo,
    rawBaseUrl: getOptionalFlag(flags, 'raw-base-url') ?? cfg.rawBaseUrl,
    manifestPath: getOptionalFlag(flags, 'manifest-path') ?? cfg.manifestPath,
    floatingRefs: cfg.floatingRefs,
    fetchTimeoutMs: cfg.fetchTimeoutMs,
    allowFloatingRef: Boolean(flags['allow-floating-ref']),
    warnOnly: Boolean(flags['warn-only']),
    ...(rfcRef === undefined ? {} : { rfcRef }),
    ...(rfcSource === undefined ? {} : { rfcSource }),
  };
};

const loadSingle = async (event: GovernanceCliEvent, rootDir: string): Promise<{ manifest: RfcManifest; cfg: RfcScoreCliConfig }> => {
  const loadedCfg = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, GOV_CLI_FLAG.CONFIG));
  const loaded = await event.services.loadRfcManifest(manifestOptions(event, rootDir, loadedCfg.config.rfcScore));
  return { manifest: loaded.manifest, cfg: loadedCfg.config.rfcScore };
};

const listPayload = (manifest: RfcManifest) => {
  const deprecated = manifest.rules.filter((r) => r.lifecycle === 'deprecated').map((r) => r.id).sort();
  const active = manifest.rules.filter((r) => r.lifecycle !== 'deprecated').map((r) => r.id).sort();
  return {
    manifestVersion: manifest.version,
    schemaVersion: manifest.schemaVersion,
    ruleCount: manifest.rules.length,
    activeRuleIds: active,
    deprecatedRuleIds: deprecated,
    ruleAliases: [...(manifest.ruleAliases ?? [])].sort((a, b) => a.id.localeCompare(b.id)),
  };
};

/** Handles `build-once-gov rfc-rules <list|resolve|diff|validate|migration-map>`. */
export const handleRfcRules = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const subcommand = event.args?.[0] ?? 'list';
  const rootDir = getOptionalFlag(event.flags, GOV_CLI_FLAG.ROOT) ?? event.cwd;
  try {
    if (subcommand === 'list') {
      const { manifest } = await loadSingle(event, rootDir);
      return createGovSuccess('RFC rule lifecycle listing', listPayload(manifest), HTTP_STATUS.OK);
    }

    if (subcommand === 'resolve') {
      const id = getOptionalFlag(event.flags, 'id');
      if (!id) return createGovFailure(CLI_ERROR_TYPE.MISSING_REQUIRED_FLAG, 'Missing required flag "--id <rule-id>".', HTTP_STATUS.BAD_REQUEST);

      const { manifest } = await loadSingle(event, rootDir);
      const resolution = resolveRfcRuleId(manifest, id);

      if (!resolution) return createGovFailure('Rule Not Found', `RFC rule "${id}" was not found in manifest ${manifest.version}.`, HTTP_STATUS.NOT_FOUND);
      if (resolution.warning) event.services.warn?.(resolution.warning);

      const rule = manifest.rules.find((candidate) => candidate.id === resolution.canonicalId);
      return createGovSuccess(`Resolved RFC rule "${id}"`, { ...resolution, rule }, HTTP_STATUS.OK);
    }

    if (subcommand === 'diff') {
      const from = getOptionalFlag(event.flags, 'from');
      const to = getOptionalFlag(event.flags, 'to');
      if (!from || !to) return createGovFailure(CLI_ERROR_TYPE.MISSING_REQUIRED_FLAG, 'rfc-rules diff requires --from <ref|path> and --to <ref|path>.', HTTP_STATUS.BAD_REQUEST);

      const loadedCfg = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, GOV_CLI_FLAG.CONFIG));
      const cfg = loadedCfg.config.rfcScore;
      const loadRevision = async (revision: string) =>
        (await event.services.loadRfcManifest(manifestOptions(event, rootDir, cfg, revision))).manifest;

      const diff = diffRfcManifests(await loadRevision(from), await loadRevision(to));
      return createGovSuccess(`Computed RFC manifest diff ${diff.fromVersion} -> ${diff.toVersion}`, diff, HTTP_STATUS.OK);
    }

    if (subcommand === 'validate') {
      const { manifest } = await loadSingle(event, rootDir);
      const validation = validateRfcRuleLifecycle(manifest);
      const checkRefs = Boolean(event.flags['check-references']);
      const references = checkRefs ? auditRfcRuleReferences(rootDir, manifest) : undefined;

      const failRefs = Boolean(event.flags['fail-on-references']);
      const data = { manifestVersion: manifest.version, validation, references };

      if (!validation.ok || (references && failRefs && !references.ok)) {
        const msg = !validation.ok ? validation.errors.join('; ') : `${references?.findings.length ?? 0} stale retired rule reference(s) found.`;
        return createGovFailure('RFC Rule Lifecycle Validation Failed', msg, HTTP_STATUS.UNPROCESSABLE_ENTITY, data);
      }

      return createGovSuccess('RFC rule lifecycle validation passed', data, HTTP_STATUS.OK);
    }

    if (subcommand === 'migration-map') {
      const { manifest } = await loadSingle(event, rootDir);
      const entries = buildRfcRuleMigrationMap(manifest);

      const data = { manifestVersion: manifest.version, retiredRules: entries };
      const rawText = getOptionalFlag(event.flags, 'format') === 'markdown'
        ? `${formatRfcRuleMigrationMarkdown(manifest.version, entries)}\n`
        : undefined;

      return createGovSuccess('RFC rule migration map', data, HTTP_STATUS.OK, rawText);
    }

    return createGovFailure('Unknown rfc-rules Subcommand', `Unknown rfc-rules subcommand "${subcommand}".`, HTTP_STATUS.BAD_REQUEST);
  } catch (err) {
    return createGovFailure(
      'RFC Rules Command Error',
      err instanceof Error ? err.message : String(err),
      HTTP_STATUS.BAD_REQUEST,
      undefined,
      undefined,
      err instanceof Error ? err.cause : undefined,
    );
  }
};
