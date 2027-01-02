import fs from 'node:fs';
import path from 'node:path';
import type { ResolvedGovernanceConfig } from '../config/types/resolved.ts';
import { renderBuildOnceDeliveryWorkflow } from './buildOnceDeliveryWorkflow.ts';
import { renderPrFastGatesWorkflow } from './prFastGatesWorkflow.ts';
import { renderPrPolicyWorkflow } from './prPolicyWorkflow.ts';
import { renderPrePushHook } from './prePushHook.ts';
import { renderPrTemplate } from './prTemplate.ts';
import { renderPreviewCleanupWorkflow } from './previewCleanupWorkflow.ts';
import { renderNpmPublishWorkflow, renderRfcComplianceWorkflow } from './rfcAndPublishWorkflows.ts';
import type { RepoPrPolicyScaffoldConfig } from './types/delivery.ts';
import type {
  PlannedScaffoldFile,
  RepoScaffoldCheckReport,
  RepoScaffoldSyncReport,
  RepoWorkflowsScaffoldConfig,
  ScaffoldDriftItem,
} from './types/scaffold.ts';
import { renderVerifyWorkflow } from './verifyWorkflow.ts';
import { renderMergeGateWorkflow, renderTicketSyncWorkflow } from './workflows.ts';

const resolvePrPolicyConfig = (wf: RepoWorkflowsScaffoldConfig | undefined): RepoPrPolicyScaffoldConfig => {
  const source = wf?.buildOnceDelivery?.enabled !== false ? wf?.buildOnceDelivery : wf?.mergeGate;
  const reusableRef = wf?.prPolicy?.reusableRef ?? wf?.buildOnceDelivery?.mergeGateRef ?? wf?.mergeGate?.reusableRef;
  const configPath = wf?.prPolicy?.configPath ?? source?.configPath;
  const nodeVersionFile = wf?.prPolicy?.nodeVersionFile ?? source?.nodeVersionFile;
  const nodeVersion = wf?.prPolicy?.nodeVersion ?? source?.nodeVersion;

  const runInstall = wf?.prPolicy?.runInstall ?? source?.runInstall;
  const requireTicket = wf?.prPolicy?.requireTicket ?? source?.requireTicket;
  const govCli = wf?.prPolicy?.govCli ?? source?.govCli;
  return {
    ...(reusableRef !== undefined ? { reusableRef } : {}), ...(configPath !== undefined ? { configPath } : {}),
    ...(nodeVersionFile !== undefined ? { nodeVersionFile } : {}), ...(nodeVersion !== undefined ? { nodeVersion } : {}),
    ...(runInstall !== undefined ? { runInstall } : {}), ...(requireTicket !== undefined ? { requireTicket } : {}),
    ...(govCli !== undefined ? { govCli } : {}),
  };
};

/** Plans all enabled generated workflows and PR templates from resolved governance config. */
export const planRepoScaffolds = (config: ResolvedGovernanceConfig): PlannedScaffoldFile[] => {
  const planned: PlannedScaffoldFile[] = [];
  const wf = config.repoScaffolds?.workflows;
  const add = (kind: PlannedScaffoldFile['kind'], filePath: string, content: string): void => {
    planned.push({ kind, path: filePath, content });
  };

  if (wf?.mergeGate && wf.mergeGate.enabled !== false) {
    add('merge-gate', wf.mergeGate.path ?? '.github/workflows/pr-merge-gate.yml', renderMergeGateWorkflow(wf.mergeGate));
  }

  const hasFastGates = Boolean(wf?.prFastGates && wf.prFastGates.enabled !== false);
  if (wf?.prFastGates && wf.prFastGates.enabled !== false) {
    add('pr-fast-gates', wf.prFastGates.path ?? '.github/workflows/pr-fast-gates.yml', renderPrFastGatesWorkflow(wf.prFastGates));
  }

  const shouldEmitPrPolicy =
    !hasFastGates
    && wf?.prPolicy?.enabled !== false
    && (Boolean(wf?.prPolicy)
      || (wf?.buildOnceDelivery !== undefined && wf.buildOnceDelivery.enabled !== false)
      || (wf?.mergeGate !== undefined && wf.mergeGate.enabled !== false && wf.mergeGate.runPrGate !== false));
  if (shouldEmitPrPolicy) {
    add('pr-policy', wf?.prPolicy?.path ?? '.github/workflows/pr-policy.yml', renderPrPolicyWorkflow(resolvePrPolicyConfig(wf)));
  }

  if (wf?.ticketSync && wf.ticketSync.enabled !== false) add('ticket-sync', wf.ticketSync.path ?? '.github/workflows/ticket-sync.yml', renderTicketSyncWorkflow(wf.ticketSync));
  if (wf?.verify && wf.verify.enabled !== false) add('verify', wf.verify.path ?? '.github/workflows/verify.yml', renderVerifyWorkflow(wf.verify));

  if (wf?.previewCleanup && wf.previewCleanup.enabled !== false) {
    const defaultPath = wf.previewCleanup.provider === 'firebase-hosting'
      ? '.github/workflows/firebase-hosting.yml'
      : '.github/workflows/spa-preview.yml';
    add('preview-cleanup', wf.previewCleanup.path ?? defaultPath, renderPreviewCleanupWorkflow(wf.previewCleanup));
  }
  if (!hasFastGates && wf?.rfcCompliance && wf.rfcCompliance.enabled !== false) {
    add('rfc-compliance', wf.rfcCompliance.path ?? '.github/workflows/rfc-compliance.yml', renderRfcComplianceWorkflow(wf.rfcCompliance));
  }
  if (wf?.npmPublish && wf.npmPublish.enabled !== false) add('npm-publish', wf.npmPublish.path ?? '.github/workflows/publish-packages.yml', renderNpmPublishWorkflow(wf.npmPublish));

  if (wf?.buildOnceDelivery && wf.buildOnceDelivery.enabled !== false) add('build-once-delivery', wf.buildOnceDelivery.path ?? '.github/workflows/build-once-delivery.yml', renderBuildOnceDeliveryWorkflow(wf.buildOnceDelivery));

  const prTpl = config.repoScaffolds?.prTemplate;
  if (prTpl && prTpl.enabled !== false) {
    add('pr-template', prTpl.path ?? '.github/PULL_REQUEST_TEMPLATE.md', renderPrTemplate(config.changesetPolicy, prTpl));
  }

  const prePushHook = config.repoScaffolds?.prePushHook;
  if (prePushHook && prePushHook.enabled === true) {
    add('pre-push-hook', prePushHook.path ?? '.githooks/pre-push', renderPrePushHook());
  }

  return planned;
};

/** Checks planned repository workflows and PR templates against disk without mutating files. */
export const checkRepoScaffolds = (
  rootDir: string,
  config: ResolvedGovernanceConfig,
): RepoScaffoldCheckReport => {
  const resolvedRoot = path.resolve(rootDir);
  const planned = planRepoScaffolds(config);
  const drift: ScaffoldDriftItem[] = [];

  for (const item of planned) {
    const fullPath = path.join(resolvedRoot, item.path);
    if (!fs.existsSync(fullPath)) {
      drift.push({ kind: item.kind, path: item.path, status: 'missing' });
      continue;
    }

    if (fs.readFileSync(fullPath, 'utf8') !== item.content) {
      drift.push({ kind: item.kind, path: item.path, status: 'drifted' });
    }
  }

  return { ok: drift.length === 0, checked: planned.length, drift };
};

/** Writes missing or out-of-date repository workflows and PR templates idempotently. */
export const syncRepoScaffolds = (
  rootDir: string,
  config: ResolvedGovernanceConfig,
  options: { readonly dryRun?: boolean } = {},
): RepoScaffoldSyncReport => {
  const resolvedRoot = path.resolve(rootDir);
  const dryRun = options.dryRun === true;
  const written: string[] = [];
  const unchanged: string[] = [];

  for (const item of planRepoScaffolds(config)) {
    const fullPath = path.join(resolvedRoot, item.path);
    const current = fs.existsSync(fullPath) ? fs.readFileSync(fullPath, 'utf8') : null;

    if (current === item.content) {
      unchanged.push(item.path);
      continue;
    }

    if (!dryRun) {
      fs.mkdirSync(path.dirname(fullPath), { recursive: true });
      fs.writeFileSync(fullPath, item.content, 'utf8');
      if (item.kind === 'pre-push-hook') fs.chmodSync(fullPath, 0o755);
    }
    written.push(item.path);
  }

  return {
    ok: true,
    dryRun,
    written,
    unchanged,
  };
};
