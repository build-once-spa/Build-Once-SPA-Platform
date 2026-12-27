import type {
  RepoBuildOnceFirebaseTarget,
  RepoBuildOncePagesTarget,
} from './deliveryScaffoldTypes.ts';

const DEFAULT_FB_REF = 'build-once-spa/Build-Once-SPA-Platform/.github/workflows/reusable-firebase-hosting-deploy.yml@main';
const DEFAULT_STATIC_REF = 'build-once-spa/Build-Once-SPA-Platform/.github/workflows/reusable-static-deploy.yml@main';
const DEFAULT_DEPLOY_CLI = 'npx --yes @build-once-spa/deploy-cli@0.5.10';
const DEFAULT_GOV_CLI = 'npx --yes @build-once-spa/governance@0.18.0';

const q = (value: string): string => `'${value.replace(/'/g, "''")}'`;

/** Renders the Firebase Hosting deployment job consuming the shared build-once artifact. */
export function buildFirebaseDeployJobLines(
  fb: RepoBuildOnceFirebaseTarget,
  artifactName: string,
  defaultDistDir: string,
): string[] {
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
  withEntries.push(`      deploy-cli: ${fb.deployCli ?? DEFAULT_DEPLOY_CLI}`);
  withEntries.push(`      gov-cli: ${fb.govCli ?? DEFAULT_GOV_CLI}`);

  return [
    '  deploy-firebase:',
    '    needs: build-and-verify',
    "    if: ${{ (github.event_name != 'pull_request' || github.event.pull_request.head.repo.full_name == github.repository) && (always() && ((needs.build-and-verify.result == 'success' && !(github.event_name == 'pull_request' && (github.event.action == 'edited' || github.event.action == 'labeled' || github.event.action == 'unlabeled'))) || (github.event_name == 'pull_request' && github.event.action == 'closed'))) }}",
    `    uses: ${fb.reusableRef ?? DEFAULT_FB_REF}`,
    '    with:',
    ...withEntries,
    '    secrets:',
    '      GCP_WORKLOAD_IDENTITY_PROVIDER: ${{ secrets.GCP_WORKLOAD_IDENTITY_PROVIDER }}',
    '      GCP_SERVICE_ACCOUNT: ${{ secrets.GCP_SERVICE_ACCOUNT }}',
    '      GOV_APP_ID: ${{ secrets.GOV_APP_ID }}',
    '      GOV_APP_PRIVATE_KEY: ${{ secrets.GOV_APP_PRIVATE_KEY }}',
    '      SYNC_TOKEN: ${{ secrets.SYNC_TOKEN }}',
  ];
}

/** Renders the static host (GitHub Pages) deploy job and optional post-deploy domain sync job. */
export function buildPagesDeployJobsLines(
  pages: RepoBuildOncePagesTarget,
  artifactName: string,
  defaultDistDir: string,
): string[] {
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
  withEntries.push(`      deploy-cli: ${pages.deployCli ?? DEFAULT_DEPLOY_CLI}`);
  withEntries.push(`      gov-cli: ${pages.govCli ?? DEFAULT_GOV_CLI}`);

  const lines: string[] = [
    '  deploy-pages:',
    '    needs: build-and-verify',
    "    if: github.event_name == 'push' || github.event_name == 'workflow_dispatch'",
    `    uses: ${pages.reusableRef ?? DEFAULT_STATIC_REF}`,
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
}
