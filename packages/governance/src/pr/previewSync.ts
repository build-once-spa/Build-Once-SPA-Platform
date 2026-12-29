import { CHANGESET_COMMENT_MARKER, renderChangesetPreviewComment } from './prContract.ts';
import {
  syncGitHubPreview,
  syncGitLabPreview,
  type SyncChangesetPreviewOptions,
  type SyncChangesetPreviewResult,
  type SyncPreviewTarget,
} from './preview/previewSyncProviders.ts';

export type {
  SyncChangesetPreviewOptions,
  SyncChangesetPreviewResult,
  SyncPreviewTarget,
};

/** Upserts the idempotent preview comment and backfills the deployed preview URL into `## Testing Instructions`. */
export const syncChangesetPreview = async (
  options: SyncChangesetPreviewOptions,
): Promise<SyncChangesetPreviewResult> => {
  const marker = options.commentMarker ?? CHANGESET_COMMENT_MARKER;
  const commentBody = renderChangesetPreviewComment({
    previewUrl: options.previewUrl,
    manifestUrl: options.manifestUrl,
    commitSha: options.commitSha,
    ...(options.subpaths === undefined ? {} : { subpaths: options.subpaths }),
    ...(options.retentionDays === undefined ? {} : { retentionDays: options.retentionDays }),
    ...(options.retentionMechanism === undefined ? {} : { retentionMechanism: options.retentionMechanism }),
    ...(options.verified === undefined ? {} : { verified: options.verified }),
    commentMarker: marker,
  });

  if (options.dryRun) {
    return { commentAction: 'dry-run', bodyUpdated: false, commentBody };
  }

  if (options.target.provider === 'gitlab-mr') {
    return syncGitLabPreview(options, options.target, commentBody, marker);
  }

  return syncGitHubPreview(options, options.target, commentBody, marker);
};
