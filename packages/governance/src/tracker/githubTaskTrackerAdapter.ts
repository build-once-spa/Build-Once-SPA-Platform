import { DEFAULT_TICKET_SYNC_POLICY } from '../config/defaults.ts';
import { resolveCurrentDeliveryState } from './deliveryFsm.ts';
import { applyDeliveryTransitionToGithub } from './deliveryGithub.ts';
import { syncIssueProjectV2Status } from './deliveryProjectSync.ts';
import { createGitHubTrackerAdapter } from './githubAdapter.ts';
import type { GitHubTrackerAdapterOptions } from './githubAdapter.ts';
import type {
  DriftCandidateSet, RepoScopedWorkItemRef, TaskTrackerAdapter, WorkItemHierarchy,
  WorkItemNode, WorkItemRef, WorkItemTransitionContext, WorkItemTransitionResult,
} from './taskTrackerTypes.ts';
import type { SubIssueNode } from './types.ts';

function assertGitHubRef(ref: WorkItemRef): RepoScopedWorkItemRef {
  if (ref.provider !== 'github') throw new Error(`GitHub adapter expects provider "github", received "${ref.provider}".`);
  return ref;
}

function toGitHubNode(node: SubIssueNode, labels: readonly string[] = []): WorkItemNode {
  return {
    ref: { provider: 'github', owner: node.ref.owner, repo: node.ref.repo, number: node.ref.number },
    title: node.title, state: node.state, labels, deliveryState: resolveCurrentDeliveryState(labels), url: node.url,
  };
}

/** Creates a GitHub Issues + Projects v2 implementation of the 5-operation `TaskTrackerAdapter`. */
export function createGitHubTaskTrackerAdapter(options: GitHubTrackerAdapterOptions = {}): TaskTrackerAdapter {
  const legacy = createGitHubTrackerAdapter(options);
  const apiBaseUrl = (options.apiBaseUrl ?? DEFAULT_TICKET_SYNC_POLICY.apiBaseUrl).replace(/\/+$/, '');
  const graphqlUrl = options.graphqlUrl ?? DEFAULT_TICKET_SYNC_POLICY.graphqlUrl;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TICKET_SYNC_POLICY.timeoutMs;

  return {
    provider: 'github',
    capabilities: { hierarchy: true, boardSync: true, idempotentComments: true },

    async getWorkItemHierarchy(ref: WorkItemRef): Promise<WorkItemHierarchy> {
      const gh = assertGitHubRef(ref);
      const rec = await legacy.getIssueHierarchy({ owner: gh.owner, repo: gh.repo, number: gh.number });

      return {
        item: toGitHubNode(rec.issue, rec.issue.labels ?? []),
        parent: rec.parent
          ? { ...toGitHubNode(rec.parent, rec.parent.labels ?? []), children: rec.parent.subIssues.map((s) => toGitHubNode(s, s.labels ?? [])) }
          : null,
      };
    },

    async transitionDeliveryState(ref: WorkItemRef, event, ctx: WorkItemTransitionContext = {}): Promise<WorkItemTransitionResult> {
      const gh = assertGitHubRef(ref);
      const report = await applyDeliveryTransitionToGithub({
        owner: gh.owner, repo: gh.repo, event, issues: [gh.number], commitSha: ctx.commitSha,
        runUrl: ctx.runUrl, liveUrl: ctx.liveUrl, packageSpec: ctx.packageSpec, failureReason: ctx.failureReason,
        verificationTier: ctx.verificationTier, verificationStage: ctx.verificationStage,
        verifier: ctx.verifier, verificationFloor: ctx.verificationFloor, ledgerCommentMarker: ctx.ledgerCommentMarker,
        dryRun: ctx.dryRun, syncProjects: false, token: options.token, getToken: options.getToken,
        apiBaseUrl, graphqlUrl, timeoutMs, fetchImpl: options.fetchImpl,
      });

      const first = report.results[0];
      if (!first) throw new Error(`No transition result returned for ${gh.owner}/${gh.repo}#${gh.number}.`);

      return { ref: gh, plan: first.plan, mutated: first.mutated, syncedBoards: 0, ...(first.verification ? { verification: first.verification } : {}) };
    },

    async upsertIdempotentComment(ref: WorkItemRef, marker: string, body: string): Promise<void> {
      const gh = assertGitHubRef(ref);
      await legacy.upsertMarkedComment({ owner: gh.owner, repo: gh.repo, number: gh.number }, marker, body);
    },

    async syncBoardFields(ref: WorkItemRef, state): Promise<number> {
      const gh = assertGitHubRef(ref);
      const token = options.token ?? (options.getToken ? await options.getToken(`${gh.owner}/${gh.repo}`) : undefined);
      const synced = await syncIssueProjectV2Status({
        owner: gh.owner, repo: gh.repo, issueNumber: gh.number, nextState: state,
        token, apiBaseUrl, graphqlUrl, timeoutMs, fetchImpl: options.fetchImpl,
      });

      return synced.syncedProjects;
    },

    async listDriftCandidates(scope: string, sinceIso: string): Promise<DriftCandidateSet> {
      const [owner, repo] = scope.split('/');
      if (!owner || !repo) throw new Error(`GitHub listDriftCandidates expects scope "owner/repo", received "${scope}".`);

      const openIssues = await legacy.listOpenIssues(owner, repo);
      const openItems = openIssues.map((item) => ({
        ref: { provider: 'github' as const, owner: item.ref.owner, repo: item.ref.repo, number: item.ref.number },
        title: item.title, url: item.url, labels: item.labels,
        childCount: item.subIssueCount, closedChildCount: item.closedSubIssueCount, mergedChangesetAt: item.mergedLinkedPrAt,
      }));

      return { scope, sinceIso, openItems };
    },
  };
}
