import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  checkWorkflowHygiene,
  checkWorkflowHygieneWarnings,
  checkWorkflowStageDag,
  DEFAULT_STRUCTURE_CONFIG,
} from '../index.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '../../../..');
const WORKFLOWS_DIR = path.join(REPO_ROOT, '.github/workflows');

function readWorkflow(fileName: string): string {
  return fs.readFileSync(path.join(WORKFLOWS_DIR, fileName), 'utf8');
}

function assertAllCliInvocationsGuarded(content: string, workflowName: string): void {
  const cliLines = content
    .split('\n')
    .filter((line) => /\$\{\{\s*inputs\.(deploy-cli|gov-cli)\s*\}\}/.test(line));

  assert.ok(cliLines.length >= 2, `Expected guarded and fallback CLI invocations in ${workflowName}`);
  const guardedLines = cliLines.filter((line) =>
    line.includes('(cd "${RUNNER_TEMP:-/tmp}" && npm_config_workspaces=false ${{ inputs.'),
  );
  const unguardedLines = cliLines.filter(
    (line) => !line.includes('(cd "${RUNNER_TEMP:-/tmp}" && npm_config_workspaces=false ${{ inputs.'),
  );
  assert.equal(
    guardedLines.length,
    unguardedLines.length,
    `Every artifact-only deploy-cli/gov-cli call in ${workflowName} must pair a guarded RUNNER_TEMP/npm_config_workspaces=false branch with its non-artifact branch`,
  );
}

describe('reusable build-once artifact and npm publish workflows', () => {
  it('reusable-pr-merge-gate runs parallel static-checks, unit-tests, and build at t=0, and exposes artifact upload and run-parallel inputs', () => {
    const content = readWorkflow('reusable-pr-merge-gate.yml');

    assert.match(content, /^\s+upload-artifact-name:/m);
    assert.match(content, /^\s+upload-artifact-path:/m);
    assert.match(content, /^\s+upload-artifact-retention-days:/m);
    assert.match(content, /^\s+parallel-check-scripts:/m);
    assert.match(content, /^\s+parallel-test-scripts:/m);
    assert.match(content, /^\s+post-build-command:/m);
    assert.match(content, /^  static-checks:/m);
    assert.match(content, /^  unit-tests:/m);
    assert.match(content, /^  build:\n    name: Build & Verify\n    if:/m);
    assert.doesNotMatch(content, /needs:\s*\[static-checks,\s*unit-tests\]/);
    assert.doesNotMatch(content, /needs\.(static-checks|unit-tests)\.result/);
    assert.match(content, /^  pr-policy:/m);
    assert.ok(content.includes('uses: actions/upload-artifact@v4'));
    assert.ok(content.includes("inputs.upload-artifact-name != ''"));
    assert.ok(content.includes('run-parallel ${{ inputs.parallel-check-scripts }} --compact'));
    assert.ok(content.includes('run-parallel ${{ inputs.parallel-test-scripts }} --compact'));
  });

  it('reusable-firebase-hosting-deploy supports pre-built artifact download and skips redundant build', () => {
    const content = readWorkflow('reusable-firebase-hosting-deploy.yml');

    assert.match(content, /^\s+artifact-name:\s*\{/m);
    assert.ok(content.includes('uses: actions/download-artifact@v4'));
    assert.ok(content.includes("inputs.artifact-name == ''"));
    assert.ok(content.includes("inputs.artifact-name != ''"));
    assert.ok(content.includes('@build-once-spa/deploy-cli@0.5.10'));
    assert.ok(content.includes('@build-once-spa/governance@0.34.0'));
    assert.ok(
      content.includes('GOV_ROOT_ARGS=(--root "${RUNNER_TEMP:-/tmp}")'),
    );
    assert.ok(content.includes('SYNC_OK=0'));
    assert.match(
      content,
      /action == 'closed' \|\| github\.event\.action == 'edited' \|\| github\.event\.action == 'labeled' \|\| github\.event\.action == 'unlabeled'/,
    );
    const [deployBlock, syncBlock] = content.split(/\n  sync-delivery-tickets:\n/);
    assert.ok(deployBlock, 'Expected firebase-deploy job block');
    assert.ok(syncBlock, 'Expected sync-delivery-tickets job in reusable-firebase-hosting-deploy.yml');
    assert.match(deployBlock, /live-url:\s*\$\{\{\s*steps\.fb-deploy\.outputs\.url\s*\}\}/);
    assert.match(deployBlock, /live-verify-outcome:\s*\$\{\{\s*steps\.live-verify\.outcome\s*\}\}/);
    assert.doesNotMatch(deployBlock, /Transition linked delivery tickets on live verification outcome/);
    assert.match(syncBlock, /^\s+name:\s*Ticket Delivery Sync/m);
    assert.match(syncBlock, /^\s+needs:\s*\[firebase-deploy\]/m);
    assert.ok(syncBlock.includes('Transition linked delivery tickets on live verification outcome'));
  });

  it('reusable-static-deploy supports pre-built artifact download, subpaths, stamp-version, and exposes page-url output', () => {
    const content = readWorkflow('reusable-static-deploy.yml');

    assert.match(content, /^\s+artifact-name:/m);
    assert.match(content, /^\s+verify-subpaths:/m);
    assert.match(content, /^\s+stamp-version:/m);
    assert.match(content, /^\s+page-url:/m);
    assert.ok(content.includes('uses: actions/download-artifact@v4'));
    assert.ok(content.includes("inputs.artifact-name == ''"));
    assert.ok(content.includes('steps.deployment.outputs.page_url'));
    assert.ok(content.includes('GOV_ROOT_ARGS=(--root "${RUNNER_TEMP:-/tmp}")'));
  });

  it('reusable-static-deploy splits non-environment verify-live job so commit checks remain visible (#518)', () => {
    const content = readWorkflow('reusable-static-deploy.yml');
    const [buildAndDeployBlock, verifyLiveBlock] = content.split(/\n  verify-live:\n/);

    assert.ok(buildAndDeployBlock, 'Expected build-and-deploy job in reusable-static-deploy.yml');
    assert.ok(verifyLiveBlock, 'Expected verify-live job in reusable-static-deploy.yml');

    assert.match(buildAndDeployBlock, /environment:\n\s+name:\s*github-pages/);
    assert.match(buildAndDeployBlock, /outputs:\n\s+page-url:\s*\$\{\{\s*steps\.deployment\.outputs\.page_url\s*\}\}/);

    assert.match(verifyLiveBlock, /^\s+name:\s*Verify Live Deployment/m);
    assert.match(verifyLiveBlock, /^\s+needs:\s*build-and-deploy/m);
    assert.match(
      verifyLiveBlock,
      /^\s+if:\s*always\(\)\s*&&\s*needs\.build-and-deploy\.result\s*!=\s*'skipped'/m,
    );
    assert.doesNotMatch(verifyLiveBlock, /^\s+environment:/m);
    assert.ok(verifyLiveBlock.includes("needs.build-and-deploy.result != 'success'"));
    assert.ok(verifyLiveBlock.includes('needs.build-and-deploy.outputs.page-url'));
    assert.ok(verifyLiveBlock.includes('GITHUB_STEP_SUMMARY'));

    const [verifyOnlyBlock, syncBlock] = verifyLiveBlock.split(/\n  sync-delivery-tickets:\n/);
    assert.ok(verifyOnlyBlock, 'Expected verify-live job block');
    assert.ok(syncBlock, 'Expected sync-delivery-tickets job in reusable-static-deploy.yml');
    assert.match(verifyOnlyBlock, /live-verify-outcome:\s*\$\{\{\s*steps\.live-verify\.outcome\s*\}\}/);
    assert.doesNotMatch(verifyOnlyBlock, /Transition linked delivery tickets on live verification outcome/);
    assert.match(syncBlock, /^\s+name:\s*Ticket Delivery Sync/m);
    assert.match(syncBlock, /^\s+needs:\s*\[build-and-deploy,\s*verify-live\]/m);
    assert.ok(syncBlock.includes('Transition linked delivery tickets on live verification outcome'));
  });

  it('reusable-ticket-sync exposes resolve-closing-prs and delegates safely from ticket-sync.yml and pr-fast-gates.yml', () => {
    const reusable = readWorkflow('reusable-ticket-sync.yml');
    const caller = readWorkflow('ticket-sync.yml');
    const prCaller = readWorkflow('pr-fast-gates.yml');

    assert.match(reusable, /^\s+resolve-closing-prs:/m);
    assert.ok(reusable.includes('--resolve-closing-prs'));
    assert.ok(caller.includes('uses: ./.github/workflows/reusable-ticket-sync.yml'));
    assert.doesNotMatch(caller, /^\s*pull_request:/m);
    assert.match(prCaller, /^\s*pull_request:/m);
    assert.ok(prCaller.includes('pr-fast-gates:'));
    assert.ok(prCaller.includes('ticket-delivery'));

    // Non-blocking surfaced warnings for synchronous PR-time tracker mutations
    assert.match(
      prCaller,
      /id: pr_tickets\n\s+if:[\s\S]*github\.event\.action == 'edited'[\s\S]*continue-on-error: true/,
    );
    assert.match(prCaller, /PR Tickets — Surface non-blocking sync warning\n\s+if: \$\{\{ steps\.pr_tickets\.outcome == 'failure' \}\}/);
    assert.match(prCaller, /::warning title=PR ticket delivery sync failed \(non-blocking\)::/);
    assert.ok(prCaller.includes('GITHUB_STEP_SUMMARY'));

    assert.match(reusable, /id: parent_rollup\n\s+if: inputs\.mode == 'parent-rollup'\n\s+continue-on-error: true/);
    assert.match(reusable, /if: \$\{\{ steps\.parent_rollup\.outcome == 'failure' \}\}[\s\S]*::warning title=Parent Epic rollup failed \(non-blocking\)::/);
    assert.match(reusable, /id: ticket_delivery\n\s+if: inputs\.mode == 'ticket-delivery'\n\s+continue-on-error: true/);
    assert.match(reusable, /if: \$\{\{ steps\.ticket_delivery\.outcome == 'failure' \}\}[\s\S]*::warning title=Ticket delivery sync failed \(non-blocking\)::/);

    // Scheduled reconciliation modes remain fail-closed (no continue-on-error)
    for (const mode of [
      'drift-audit',
      'delivery-status-sync',
      'priority-score-sync',
      'board-upsert',
    ]) {
      const idx = reusable.indexOf(`if: inputs.mode == '${mode}'`);
      assert.ok(idx !== -1, `Expected mode ${mode} in reusable-ticket-sync.yml`);
      const nextStepIdx = reusable.indexOf('\n      - name:', idx);
      const stepBlock = reusable.slice(idx, nextStepIdx === -1 ? undefined : nextStepIdx);
      assert.equal(
        stepBlock.includes('continue-on-error: true'),
        false,
        `Scheduled reconciliation mode ${mode} must remain fail-closed`,
      );
    }
  });

  it('build-once-delivery consolidates parallel t=0 verification and fail-closed deployment while pr-fast-gates handles PR metadata, tickets, and RFC Gate (#459, #497, #618)', () => {
    const dag = readWorkflow('build-once-delivery.yml');
    const fastGates = readWorkflow('pr-fast-gates.yml');

    assert.match(dag, /types:\s*\[opened,\s*synchronize,\s*reopened,\s*ready_for_review,\s*closed\]/);
    assert.match(dag, /^name: CI & Deploy$/m);
    assert.ok(dag.includes('uses: ./.github/workflows/reusable-firebase-hosting-deploy.yml'));
    assert.ok(dag.includes('uses: ./.github/workflows/reusable-static-deploy.yml'));
    assert.ok(dag.includes('artifact-name: platform-demos-dist-${{ github.sha }}'));
    assert.doesNotMatch(dag, /needs: \[typecheck-and-lint\]/);
    assert.doesNotMatch(dag, /needs: \[typecheck-and-lint, coverage-and-integration-gate\]/);
    assert.match(dag, /^  shared-build:\n    name: Demos\n    if:/m);
    assert.match(dag, /needs: \[shared-build, build-packages, changes\]/);
    assert.ok(dag.includes('packages-dist-${{ github.sha }}'));
    assert.match(dag, /deploy-firebase-preview:/);
    assert.match(dag, /needs: \[shared-build, typecheck-and-lint, coverage-and-integration-gate, browser-e2e, cdk-synth\]/);
    assert.equal(dag.includes('pr-quality-and-security-gate:'), false);
    assert.match(fastGates, /^name: PR Fast Gates$/m);
    assert.match(fastGates, /types:\s*\[opened,\s*synchronize,\s*reopened,\s*ready_for_review,\s*edited,\s*labeled,\s*unlabeled,\s*closed\]/);
    assert.match(fastGates, /pr-fast-gates:\n\s+name: PR Fast Gates/);
  });

  it('reusable-npm-publish parameterizes topological publishing and parallel verification cleanly', () => {
    const reusable = readWorkflow('reusable-npm-publish.yml');
    const caller = readWorkflow('publish-packages.yml');

    for (const inputKey of [
      'scope:',
      'packages-dir:',
      'include-root:',
      'dry-run:',
      'build-command:',
      'parallel-verify-scripts:',
      'publisher-cli:',
      'provenance:',
      'provenance-mode:',
      'track-delivery-tickets:',
    ]) {
      assert.ok(reusable.includes(inputKey), `Expected ${inputKey} in reusable-npm-publish.yml`);
    }

    assert.ok(reusable.includes('run-parallel ${{ inputs.parallel-verify-scripts }} --compact'));
    assert.ok(caller.includes('uses: ./.github/workflows/reusable-npm-publish.yml'));
    assert.ok(caller.includes("scope: '@build-once-spa'"));
    assert.ok(caller.includes("provenance-mode: ${{ inputs.provenance_mode || 'auto' }}"));
    assert.ok(caller.includes("parallel-verify-scripts: 'typecheck:only lint quality:check test:unit'"));
  });

  it('artifact-only reusable deploy workflows guard deploy-cli and gov-cli against monorepo workspace interception (#360)', () => {
    const firebase = readWorkflow('reusable-firebase-hosting-deploy.yml');
    const staticDeploy = readWorkflow('reusable-static-deploy.yml');

    assertAllCliInvocationsGuarded(firebase, 'reusable-firebase-hosting-deploy.yml');
    assertAllCliInvocationsGuarded(staticDeploy, 'reusable-static-deploy.yml');
    assert.ok(firebase.includes('ABS_DIST_DIR="$(cd "$DIST_DIR" && pwd)"'));
    assert.ok(staticDeploy.includes('ABS_DIST_DIR="$(cd "$DIST_DIR" && pwd)"'));
    assert.ok(firebase.includes('run_gov_cli --help'));
    assert.ok(firebase.includes('run_gov_cli "${ARGS[@]}"'));
  });

  it('all repository workflows pass RFC-001-WORKFLOW-STAGE-DAG and RFC-001-WORKFLOW-HYGIENE with zero violations (#292, #433)', () => {
    const dagHits = checkWorkflowStageDag(REPO_ROOT, new Set(), DEFAULT_STRUCTURE_CONFIG);
    assert.deepEqual(dagHits, []);

    const hygieneHits = checkWorkflowHygiene(REPO_ROOT, new Set(), DEFAULT_STRUCTURE_CONFIG);
    assert.deepEqual(hygieneHits, []);

    const stutterWarnings = checkWorkflowHygieneWarnings(REPO_ROOT, new Set(), DEFAULT_STRUCTURE_CONFIG);
    assert.deepEqual(stutterWarnings, []);
  });

  it('no repository workflow uses secrets.* directly inside an if: expression (#537)', () => {
    const files = fs.readdirSync(WORKFLOWS_DIR).filter((f) => f.endsWith('.yml') || f.endsWith('.yaml'));
    assert.ok(files.length > 0, 'expected workflow YAML files');
    for (const file of files) {
      const lines = readWorkflow(file).split('\n');
      for (const [idx, line] of lines.entries()) {
        if (/^\s*(?:-\s+)?if:\s/.test(line)) {
          assert.equal(
            /\bsecrets\./.test(line),
            false,
            `${file}:${idx + 1} must not reference secrets.* in an if: expression (pass via env: step output instead)`,
          );
        }
      }
    }
  });
});
