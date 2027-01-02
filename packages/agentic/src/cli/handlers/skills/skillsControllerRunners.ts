import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { createSkillRegistry } from '#agentic/skills/skillRegistry';
import {
  bootstrapSkillStore,
  exposeSkills,
  runSkillsDoctor,
  syncSkills,
} from '#agentic/skills/skillSyncEngine';
import type { SkillExposeScope } from '#agentic/skills/types';
import { CLI_RESPONSE_TYPES } from '#agentic/cli/contextControllerHelpers';
import type { AgenticCliResponse } from '#agentic/cli/types';
import { buildSkillsReply, formatExposeReport } from './skillsControllerHelpers.ts';

/** Executes `skills list` or `skills doctor`. */
export const runSkillsListOrDoctor = (params: {
  readonly sub: 'list' | 'doctor';
  readonly json: boolean;
  readonly compact: boolean;
  readonly strict: boolean;
  readonly skills?: readonly string[];
  readonly regOpts: {
    readonly rootDir: string;
    readonly homeDir?: string;
    readonly storeDir?: string;
    readonly fromDirs?: readonly string[];
  };
}): AgenticCliResponse => {
  if (params.sub === 'list') {
    const found = createSkillRegistry(params.regOpts).list(params.skills);
    return buildSkillsReply(
      params.json,
      true,
      HTTP_STATUS.OK,
      0,
      CLI_RESPONSE_TYPES.OK,
      'Listed discovered skills',
      { skills: found },
      found.map((s) => `${s.name} [${s.sourceKind}]: ${s.description}`).join(params.compact ? ' | ' : '\n'),
    );
  }

  const r = runSkillsDoctor({ ...params.regOpts, strict: params.strict });
  return buildSkillsReply(
    params.json,
    r.ok,
    r.ok ? HTTP_STATUS.OK : HTTP_STATUS.UNPROCESSABLE_ENTITY,
    r.ok ? 0 : 1,
    r.ok ? CLI_RESPONSE_TYPES.OK : 'SKILLS_DOCTOR_FAILED',
    r.ok ? 'Skills doctor passed' : 'Skills doctor reported issues',
    r,
    `skills doctor: ok=${r.ok} discovered=${r.discoveredCount} compatible=${r.compatibleCount} issues=${r.issues.length}`,
  );
};

/** Executes `skills bootstrap` and optional immediate exposure. */
export const runSkillsBootstrapSubcommand = (params: {
  readonly json: boolean;
  readonly dryRun: boolean;
  readonly storeDir?: string;
  readonly homeDir?: string;
  readonly registry?: string;
  readonly packages?: readonly string[];
  readonly harnessRaw?: string;
  readonly harnesses: readonly string[] | 'all';
  readonly scope: SkillExposeScope;
  readonly mode: 'copy' | 'symlink';
  readonly regOpts: {
    readonly rootDir: string;
    readonly homeDir?: string;
    readonly storeDir?: string;
    readonly fromDirs?: readonly string[];
  };
}): AgenticCliResponse => {
  const boot = bootstrapSkillStore({
    ...(params.storeDir ? { storeDir: params.storeDir } : {}),
    ...(params.homeDir ? { homeDir: params.homeDir } : {}),
    ...(params.registry ? { registry: params.registry } : {}),
    ...(params.packages ? { packages: params.packages } : {}),
    dryRun: params.dryRun,
  });

  const expose = boot.ok && params.harnessRaw !== undefined
    ? exposeSkills({
      ...params.regOpts,
      harnesses: params.harnesses,
      scope: params.scope,
      mode: params.mode,
      dryRun: params.dryRun,
    })
    : undefined;
  const ok = boot.ok && (expose?.ok ?? true);

  return buildSkillsReply(
    params.json,
    ok,
    ok ? HTTP_STATUS.OK : HTTP_STATUS.UNPROCESSABLE_ENTITY,
    ok ? 0 : 1,
    ok ? CLI_RESPONSE_TYPES.OK : 'SKILLS_BOOTSTRAP_FAILED',
    ok ? 'Skill store bootstrapped' : 'Skill store bootstrap failed',
    { bootstrap: boot, ...(expose ? { expose } : {}) },
    `skills bootstrap: ok=${ok} store=${boot.storeDir} packages=${boot.packages.join(',')}`,
  );
};

/** Executes `skills sync`, `skills expose`, or `skills check`. */
export const runSkillsSyncOrExpose = (params: {
  readonly sub: string;
  readonly json: boolean;
  readonly compact: boolean;
  readonly check: boolean;
  readonly installDefaults: boolean;
  readonly registry?: string;
  readonly packages?: readonly string[];
  readonly common: Parameters<typeof exposeSkills>[0];
}): AgenticCliResponse => {
  if (params.sub === 'sync') {
    const res = syncSkills({
      ...params.common,
      installDefaults: params.installDefaults,
      ...(params.registry ? { registryUrl: params.registry } : {}),
      ...(params.packages ? { packages: params.packages } : {}),
    });
    return buildSkillsReply(
      params.json,
      res.ok,
      res.ok ? HTTP_STATUS.OK : HTTP_STATUS.UNPROCESSABLE_ENTITY,
      res.ok ? 0 : 1,
      res.ok ? CLI_RESPONSE_TYPES.OK : 'SKILLS_DRIFT',
      res.ok ? 'Skills synced' : 'Skills sync failed or drifted',
      res,
      formatExposeReport(res.expose, params.compact),
    );
  }

  const report = exposeSkills(params.common);
  return buildSkillsReply(
    params.json,
    report.ok,
    report.ok ? HTTP_STATUS.OK : HTTP_STATUS.UNPROCESSABLE_ENTITY,
    report.ok ? 0 : 1,
    report.ok ? CLI_RESPONSE_TYPES.OK : 'SKILLS_DRIFT',
    params.check ? (report.ok ? 'Skills up to date' : 'Skills drift detected') : 'Skills exposed',
    report,
    formatExposeReport(report, params.compact),
  );
};
