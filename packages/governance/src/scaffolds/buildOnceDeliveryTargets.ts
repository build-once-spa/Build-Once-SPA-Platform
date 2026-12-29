import { DEFAULT_SCAFFOLD_CLI, DEFAULT_SCAFFOLD_REFS } from './defaults.ts';
import type { RepoBuildOnceFirebaseTarget, RepoBuildOncePagesTarget } from './types/delivery.ts';

const q = (value: string): string => `'${value.replace(/'/g, "''")}'`;

/** Renders the Firebase Hosting deployment job consuming the shared build-once artifact. */
export const buildFirebaseDeployJobLines = (
  fb: RepoBuildOnceFirebaseTarget,
  artifactName: string,
  defaultDistDir: string,
): string[] => {
  const withEntries: string[] = [
    `      gcp-project-id: ${fb.gcpProjectId}`,
    `      firebase-site-id: ${fb.firebaseSiteId}`,
    `      artifact-name: ${artifactName}`,
    `      dist-dir: ${fb.distDir ?? defaultDistDir}`,
    "      channel-id: ${{ github.event_name == 'pull_request' && format('pr-{0}', github.event.pull_request.number) || 'live' }}",
  ];

  if (fb.basePath !== undefined) withEntries.push(`      base-path: ${fb.basePath}`);
  if (fb.verifyExpectSelector !== undefined) {
    withEntries.push(`      verify-expect-selector: ${q(fb.verifyExpectSelector)}`);
  }
  if (fb.verifySubpaths !== undefined) withEntries.push(`      verify-subpaths: ${q(fb.verifySubpaths)}`);
  if (fb.verifyIgnoreUrlPattern !== undefined) {
    withEntries.push(`      verify-ignore-url-pattern: ${q(fb.verifyIgnoreUrlPattern)}`);
  }
  withEntries.push(`      deploy-cli: ${fb.deployCli ?? DEFAULT_SCAFFOLD_CLI.deployCli}`);
  withEntries.push(`      gov-cli: ${fb.govCli ?? DEFAULT_SCAFFOLD_CLI.govCli}`);

  return [
    '  deploy-firebase:',
    '    name: Firebase',
    '    needs: build-and-verify',
    "    if: ${{ (github.event_name != 'pull_request' || github.event.pull_request.head.repo.full_name == github.repository) && !(github.event_name == 'pull_request' && (github.event.action == 'edited' || github.event.action == 'labeled' || github.event.action == 'unlabeled')) && (always() && (needs.build-and-verify.result == 'success' || (github.event_name == 'pull_request' && github.event.action == 'closed'))) }}",
    `    uses: ${fb.reusableRef ?? DEFAULT_SCAFFOLD_REFS.firebaseDeploy}`,
    '    with:',
    ...withEntries,
    '    secrets:',
    '      GCP_WORKLOAD_IDENTITY_PROVIDER: ${{ secrets.GCP_WORKLOAD_IDENTITY_PROVIDER }}',
    '      GCP_SERVICE_ACCOUNT: ${{ secrets.GCP_SERVICE_ACCOUNT }}',
    '      GOV_APP_ID: ${{ secrets.GOV_APP_ID }}',
    '      GOV_APP_PRIVATE_KEY: ${{ secrets.GOV_APP_PRIVATE_KEY }}',
    '      SYNC_TOKEN: ${{ secrets.SYNC_TOKEN }}',
  ];
};

/** Renders the static host (GitHub Pages) deploy job and optional post-deploy domain sync job. */
export const buildPagesDeployJobsLines = (
  pages: RepoBuildOncePagesTarget,
  artifactName: string,
  defaultDistDir: string,
): string[] => {
  const withEntries: string[] = [
    '      platform: github-pages',
    `      artifact-name: ${artifactName}`,
    `      dist-dir: ${pages.distDir ?? defaultDistDir}`,
    `      base-path: ${pages.basePath ?? '/'}`,
  ];

  if (pages.verifyLiveUrl !== undefined) withEntries.push(`      verify-live-url: ${pages.verifyLiveUrl}`);
  if (pages.verifyExpectSelector !== undefined) {
    withEntries.push(`      verify-expect-selector: ${q(pages.verifyExpectSelector)}`);
  }
  if (pages.verifyDeepLink !== undefined) withEntries.push(`      verify-deep-link: ${pages.verifyDeepLink}`);
  if (pages.verifyIgnoreUrlPattern !== undefined) {
    withEntries.push(`      verify-ignore-url-pattern: ${q(pages.verifyIgnoreUrlPattern)}`);
  }
  withEntries.push(`      deploy-cli: ${pages.deployCli ?? DEFAULT_SCAFFOLD_CLI.deployCli}`);
  withEntries.push(`      gov-cli: ${pages.govCli ?? DEFAULT_SCAFFOLD_CLI.govCli}`);

  const lines: string[] = [
    '  deploy-pages:',
    '    name: GitHub Pages',
    '    needs: build-and-verify',
    "    if: github.event_name == 'push' || github.event_name == 'workflow_dispatch'",
    `    uses: ${pages.reusableRef ?? DEFAULT_SCAFFOLD_REFS.staticDeploy}`,
    '    with:',
    ...withEntries,
    '    secrets:',
    '      GOV_APP_ID: ${{ secrets.GOV_APP_ID }}',
    '      GOV_APP_PRIVATE_KEY: ${{ secrets.GOV_APP_PRIVATE_KEY }}',
    '      SYNC_TOKEN: ${{ secrets.SYNC_TOKEN }}',
  ];

  if (pages.postDeployCommand) {
    lines.push(
      '',
      `  ${pages.postDeployJobName ?? 'post-pages-sync'}:`,
      '    name: Domain Sync',
      '    needs: deploy-pages',
      "    if: github.ref == 'refs/heads/main' || github.event_name == 'workflow_dispatch'",
      '    runs-on: ubuntu-latest',
      '    steps:',
      '      - uses: actions/checkout@v4',
      '      - uses: actions/setup-node@v4',
      '        with:',
      '          node-version-file: .nvmrc',
      '      - name: Dispatch downstream domain sync',
      '        id: post-deploy',
      '        env:',
      '          GOV_APP_ID: ${{ secrets.GOV_APP_ID }}',
      '          GOV_APP_PRIVATE_KEY: ${{ secrets.GOV_APP_PRIVATE_KEY }}',
      '          SYNC_TOKEN: ${{ secrets.SYNC_TOKEN }}',
      `        run: ${pages.postDeployCommand}`,
    );
    if (pages.postDeployVerifyCommand) {
      lines.push(
        '      - name: Verify downstream live domain',
        "        if: steps.post-deploy.outputs.dispatched == 'true'",
        `        run: ${pages.postDeployVerifyCommand}`,
      );
    }
  }

  return lines;
};
