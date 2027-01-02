import fs from 'node:fs';
import path from 'node:path';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import {
  buildHandoff,
  formatContextReport,
  initContext,
  loadContextSources,
  resolveRfcPin,
  writeHandoff,
} from '@build-once-spa/governance/context';
import type { EvaluatedContextProfile } from '#agentic/profiles/types';
import { AGENTIC_CLI_FLAGS } from '../constants/cliFlags.ts';
import {
  buildContextReportForCli,
  createErr,
  createOk,
  getOptionalFlag,
} from '../contextControllerHelpers.ts';
import { measureL0Bytes, resolveProfileReports } from '../contextProfileHelper.ts';
import { handleHandoffArtifactAction } from '../handoffArtifactAction.ts';
import type { AgenticCliEvent, AgenticCliResponse } from '../types.ts';
import {
  findUnmanagedAdapter,
  handleContextCheckAction,
  handleContextSyncAction,
} from './contextCheck/lifecycleHelpers.ts';
import { handleHandoffCompactAction } from './contextHandoffCompactAction.ts';

type LoadedGovernance = Awaited<ReturnType<AgenticCliEvent['services']['loadGovernanceConfig']>>;

export const handleContextLifecycleSubcommand = async (options: {
  readonly sub: 'init' | 'sync' | 'check' | 'handoff';
  readonly event: AgenticCliEvent;
  readonly rootDir: string;
  readonly loaded: LoadedGovernance;
  readonly dryRun: boolean;
  readonly text: (v: string) => string | undefined;
}): Promise<AgenticCliResponse> => {
  const { sub, event, rootDir, loaded, dryRun, text } = options;
  const settings = loaded.config.aiContext;
  const profileFlag = getOptionalFlag(event.flags, 'profile');

  const report = event.flags[AGENTIC_CLI_FLAGS.REPORT] || profileFlag
    ? await buildContextReportForCli(event, rootDir, loaded)
    : null;
  let profileReports: readonly EvaluatedContextProfile[] | null = null;
  let profileText = '';

  if (report && (event.flags[AGENTIC_CLI_FLAGS.REPORT] || profileFlag)) {
    const sources = loadContextSources(rootDir, settings);
    if (sources) {
      const pin = await resolveRfcPin(rootDir, settings, loaded.config.rfcScore.rfcRef, event.services.contextManifestLoader);
      const evaluated = resolveProfileReports(sources, measureL0Bytes(sources, pin, settings.rules), profileFlag);
      if (!evaluated.ok) return createErr(evaluated.error, HTTP_STATUS.BAD_REQUEST, 2);

      profileReports = evaluated.profiles;
      profileText = `\n${evaluated.text}`;
    }
  }

  const reportText = report ? `\n${formatContextReport(report)}${profileText}` : '';
  const scaffold = Boolean(event.flags['scaffold']);

  if (sub === 'init') {
    const unmanaged = scaffold ? null : findUnmanagedAdapter(rootDir, settings.targets);
    if (unmanaged) {
      return createErr(`Existing ${unmanaged} detected; refusing silent overwrite unless --scaffold is passed.`, HTTP_STATUS.UNPROCESSABLE_ENTITY, 1, { path: unmanaged });
    }

    const actions = initContext({
      rootDir,
      settings,
      force: Boolean(event.flags[AGENTIC_CLI_FLAGS.FORCE]),
      dryRun,
    });
    return createOk('Context scaffold', { actions, dryRun }, text(actions.map((a) => `${a.status} ${a.path}`).join('\n')));
  }

  if (sub === 'sync') {
    return handleContextSyncAction({
      event,
      rootDir,
      settings,
      rfcScoreRef: loaded.config.rfcScore.rfcRef,
      dryRun,
      scaffold,
      report,
      profileReports,
      reportText,
      text,
    });
  }

  if (sub === 'check') {
    return handleContextCheckAction({
      event,
      rootDir,
      loaded,
      report,
      profileReports,
      profileFlag,
      reportText,
      text,
    });
  }

  const artifactAction = handleHandoffArtifactAction(event, rootDir, text, loaded.config.workLog);
  if (artifactAction !== null) return artifactAction;
  if (Boolean(event.flags[AGENTIC_CLI_FLAGS.COMPACT])) {
    return handleHandoffCompactAction(event, rootDir, settings, dryRun, text);
  }

  const notesFlag = getOptionalFlag(event.flags, 'notes');
  const notesPath = notesFlag ? path.resolve(rootDir, notesFlag) : undefined;
  if (notesPath && !fs.existsSync(notesPath)) return createErr(`Notes file not found: ${notesFlag}`, HTTP_STATUS.BAD_REQUEST, 2);

  const now = event.services.now?.();
  const markdown = await buildHandoff({
    rootDir,
    settings,
    sources: loadContextSources(rootDir, settings),
    ...(notesPath ? { notes: fs.readFileSync(notesPath, 'utf8') } : {}),
    ...(now !== undefined ? { now } : {}),
    ...(event.services.handoffProbe !== undefined ? { probe: event.services.handoffProbe } : {}),
  });
  const written = dryRun ? null : writeHandoff(rootDir, settings, markdown);

  return createOk('Handoff ledger', {
    dryRun,
    written: written ? settings.handoff.path : null,
    markdown,
  }, text(dryRun ? markdown : `wrote ${settings.handoff.path}`));
};
