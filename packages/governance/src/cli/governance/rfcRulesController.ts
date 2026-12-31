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
import { createGovFailure, createGovSuccess } from '../core/responses.ts';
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
  const loadedCfg = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, 'config'));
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
  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  try {
    if (subcommand === 'list') {
      const { manifest } = await loadSingle(event, rootDir);
      return createGovSuccess('RFC rule lifecycle listing', listPayload(manifest), 200);
    }

    if (subcommand === 'resolve') {
      const id = getOptionalFlag(event.flags, 'id');
      if (!id) return createGovFailure('Missing Required Flag', 'Missing required flag "--id <rule-id>".', 400);

      const { manifest } = await loadSingle(event, rootDir);
      const resolution = resolveRfcRuleId(manifest, id);

      if (!resolution) return createGovFailure('Rule Not Found', `RFC rule "${id}" was not found in manifest ${manifest.version}.`, 404);
      if (resolution.warning) event.services.warn?.(resolution.warning);

      const rule = manifest.rules.find((candidate) => candidate.id === resolution.canonicalId);
      return createGovSuccess(`Resolved RFC rule "${id}"`, { ...resolution, rule }, 200);
    }

    if (subcommand === 'diff') {
      const from = getOptionalFlag(event.flags, 'from');
      const to = getOptionalFlag(event.flags, 'to');
      if (!from || !to) return createGovFailure('Missing Required Flag', 'rfc-rules diff requires --from <ref|path> and --to <ref|path>.', 400);

      const loadedCfg = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, 'config'));
      const cfg = loadedCfg.config.rfcScore;
      const loadRevision = async (revision: string) =>
        (await event.services.loadRfcManifest(manifestOptions(event, rootDir, cfg, revision))).manifest;

      const diff = diffRfcManifests(await loadRevision(from), await loadRevision(to));
      return createGovSuccess(`Computed RFC manifest diff ${diff.fromVersion} -> ${diff.toVersion}`, diff, 200);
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
        return createGovFailure('RFC Rule Lifecycle Validation Failed', msg, 422, data);
      }

      return createGovSuccess('RFC rule lifecycle validation passed', data, 200);
    }

    if (subcommand === 'migration-map') {
      const { manifest } = await loadSingle(event, rootDir);
      const entries = buildRfcRuleMigrationMap(manifest);

      const data = { manifestVersion: manifest.version, retiredRules: entries };
      const rawText = getOptionalFlag(event.flags, 'format') === 'markdown'
        ? `${formatRfcRuleMigrationMarkdown(manifest.version, entries)}\n`
        : undefined;

      return createGovSuccess('RFC rule migration map', data, 200, rawText);
    }

    return createGovFailure('Unknown rfc-rules Subcommand', `Unknown rfc-rules subcommand "${subcommand}".`, 400);
  } catch (err) {
    return createGovFailure(
      'RFC Rules Command Error',
      err instanceof Error ? err.message : String(err),
      400,
      undefined,
      undefined,
      err instanceof Error ? err.cause : undefined,
    );
  }
};
