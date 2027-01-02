import { FIREBASE_SPARK_QUOTAS, HOSTING_PROVIDER_ID } from './constants.ts';
import type {
  HostingExecutionPlan,
  HostingPreviewCleanupSpec,
  HostingPreviewSpec,
  HostingProviderAdapter,
  HostingReleaseSpec,
  HostingRollbackSpec,
} from './types.ts';

const requireFirebaseTarget = (
  projectId: string | undefined,
  siteId: string | undefined,
): { readonly projectId: string; readonly siteId: string } => {
  const cleanProject = projectId?.trim();
  const cleanSite = siteId?.trim();
  if (!cleanProject || !cleanSite) {
    throw new Error('GCP Firebase Hosting adapter requires non-empty projectId and siteId.');
  }

  return { projectId: cleanProject, siteId: cleanSite };
};

/** Creates the GCP Firebase Hosting (Spark free-tier + Preview Channels + WIF) `HostingProviderAdapter`. */
export const createGcpFirebaseHostingAdapter = (): HostingProviderAdapter => {
  return {
    provider: HOSTING_PROVIDER_ID.GCP_FIREBASE_HOSTING,

    planRelease(spec: HostingReleaseSpec): HostingExecutionPlan {
      const { projectId, siteId } = requireFirebaseTarget(spec.projectId, spec.siteId);
      const releaseId = spec.releaseId.trim();
      if (!releaseId) throw new Error('Release mode requires a non-empty releaseId.');

      const cleanUrl = (spec.siteUrl?.trim() || `https://${siteId}.web.app`).replace(/\/+$/, '');
      return {
        provider: HOSTING_PROVIDER_ID.GCP_FIREBASE_HOSTING,
        operation: 'release',
        targetUrl: `${cleanUrl}/`,
        manifestUrl: `${cleanUrl}/version.json`,
        invalidationPaths: [],
        steps: [{
          description: `Deploy immutable SPA release (${releaseId}) to Firebase Hosting site ${siteId} (project ${projectId})`,
          command: 'npx',
          args: [
            '--yes',
            'firebase-tools',
            'deploy',
            '--only',
            `hosting:${siteId}`,
            '--project',
            projectId,
            '--message',
            `sha:${releaseId}`,
            '--non-interactive',
          ],
        }],
      };
    },

    planPreview(spec: HostingPreviewSpec): HostingExecutionPlan {
      if (!Number.isInteger(spec.prNumber) || spec.prNumber <= 0) {
        throw new Error('Preview mode requires a positive integer prNumber.');
      }

      const { projectId, siteId } = requireFirebaseTarget(spec.projectId, spec.siteId);
      const channelId = `pr-${spec.prNumber}`;
      const expires = spec.expires?.trim() || FIREBASE_SPARK_QUOTAS.defaultPreviewExpires;
      const previewBase = (spec.siteUrl?.trim() || `https://${siteId}--${channelId}.web.app`).replace(/\/+$/, '');

      return {
        provider: HOSTING_PROVIDER_ID.GCP_FIREBASE_HOSTING,
        operation: 'preview',
        targetUrl: `${previewBase}/`,
        manifestUrl: `${previewBase}/version.json`,
        invalidationPaths: [],
        steps: [{
          description: `Deploy PR #${spec.prNumber} to Firebase Hosting preview channel ${channelId} (expires ${expires})`,
          command: 'npx',
          args: [
            '--yes',
            'firebase-tools',
            'hosting:channel:deploy',
            channelId,
            '--only',
            siteId,
            '--project',
            projectId,
            '--expires',
            expires,
            '--non-interactive',
          ],
        }],
      };
    },

    planPreviewCleanup(spec: HostingPreviewCleanupSpec): HostingExecutionPlan {
      if (!Number.isInteger(spec.prNumber) || spec.prNumber <= 0) {
        throw new Error('Preview cleanup requires a positive integer prNumber.');
      }

      const { projectId, siteId } = requireFirebaseTarget(spec.projectId, spec.siteId);
      const channelId = `pr-${spec.prNumber}`;
      return {
        provider: HOSTING_PROVIDER_ID.GCP_FIREBASE_HOSTING,
        operation: 'preview-cleanup',
        invalidationPaths: [],
        steps: [{
          description: `Delete Firebase Hosting preview channel ${channelId} on site ${siteId}`,
          command: 'npx',
          args: [
            '--yes',
            'firebase-tools',
            'hosting:channel:delete',
            channelId,
            '--site',
            siteId,
            '--project',
            projectId,
            '--force',
            '--non-interactive',
          ],
        }],
      };
    },

    planRollback(spec: HostingRollbackSpec): HostingExecutionPlan {
      const { projectId, siteId } = requireFirebaseTarget(spec.projectId, spec.siteId);
      const targetId = spec.targetReleaseId.trim();
      if (!targetId) throw new Error('Rollback requires a non-empty targetReleaseId.');

      const cleanUrl = (spec.siteUrl?.trim() || `https://${siteId}.web.app`).replace(/\/+$/, '');
      return {
        provider: HOSTING_PROVIDER_ID.GCP_FIREBASE_HOSTING,
        operation: 'rollback',
        targetUrl: `${cleanUrl}/`,
        manifestUrl: `${cleanUrl}/version.json`,
        invalidationPaths: [],
        steps: [{
          description: `Clone verified Firebase Hosting release ${targetId} back to ${siteId}:live`,
          command: 'npx',
          args: [
            '--yes',
            'firebase-tools',
            'hosting:clone',
            `${siteId}:${targetId}`,
            `${siteId}:live`,
            '--project',
            projectId,
            '--non-interactive',
          ],
        }],
      };
    },
  };
};
