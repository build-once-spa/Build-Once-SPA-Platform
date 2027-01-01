import { SCAFFOLD_DEFAULTS } from './core/scaffoldDefaults.ts';
import type { RepoBuildOnceDeliveryScaffoldConfig } from './types/delivery.ts';

/** Renders the `changes` (`Detect Changes`) job for docs-only PR fast-path routing. */
export const buildDetectChangesJobLines = (): string[] => [
  '  changes:',
  '    name: Detect Changes',
  "    if: ${{ !(github.event_name == 'pull_request' && github.event.action == 'closed') }}",
  '    runs-on: ubuntu-latest',
  '    outputs:',
  '      code: ${{ steps.filter.outputs.code }}',
  '      docs_only: ${{ steps.filter.outputs.docs_only }}',
  '    steps:',
  '      - uses: actions/checkout@v4',
  "        if: ${{ github.event_name == 'pull_request' }}",
  '        with:',
  '          fetch-depth: 0',
  '      - name: Classify changed paths',
  '        id: filter',
  '        run: |',
  '          if [ "${{ github.event_name }}" != "pull_request" ]; then',
  '            echo "code=true" >> "$GITHUB_OUTPUT"',
  '            echo "docs_only=false" >> "$GITHUB_OUTPUT"',
  '            exit 0',
  '          fi',
  '          CHANGED=$(git diff --name-only "${{ github.event.pull_request.base.sha }}" "${{ github.event.pull_request.head.sha }}")',
  "          if [ -n \"$CHANGED\" ] && ! echo \"$CHANGED\" | grep -qvE '^(docs/|.*\\.md$)'; then",
  '            echo "code=false" >> "$GITHUB_OUTPUT"',
  '            echo "docs_only=true" >> "$GITHUB_OUTPUT"',
  '          else',
  '            echo "code=true" >> "$GITHUB_OUTPUT"',
  '            echo "docs_only=false" >> "$GITHUB_OUTPUT"',
  '          fi',
];

/** Renders the lightweight `docs-fast-path` job when a PR only touches Markdown or `docs/`. */
export const buildDocsFastPathJobLines = (cfg: RepoBuildOnceDeliveryScaffoldConfig, govCli: string): string[] => {
  const cfgFlag = cfg.configPath ? ` --config ${cfg.configPath}` : '';
  return [
    '  docs-fast-path:',
    '    name: Docs Fast Path',
    '    needs: [changes]',
    "    if: ${{ github.event_name == 'pull_request' && github.event.action != 'closed' && needs.changes.outputs.docs_only == 'true' }}",
    '    runs-on: ubuntu-latest',
    '    steps:',
    '      - uses: actions/checkout@v4',
    '      - uses: actions/setup-node@v4',
    '        with:',
    `          node-version-file: ${cfg.nodeVersionFile ?? SCAFFOLD_DEFAULTS.nodeVersionFile}`,
    ...(cfg.runInstall !== false ? ['          cache: npm', '      - name: Install dependencies', '        run: npm ci'] : []),
    '      - name: Verify doc budget and publish safety',
    `        run: ${govCli} check-doc-budget --root .${cfgFlag}`,
  ];
};
