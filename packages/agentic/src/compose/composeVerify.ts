import { createHash } from 'node:crypto';
import { CHECK_STATUS } from '@build-once-spa/contracts/governance';
import { scanAbsolutePaths, scanSecrets } from '@build-once-spa/governance/context';
import type {
  ComposeContextResult,
  ComposeManifest,
  ComposeResolvedRuleEntry,
  ComposeVerifyResult,
} from './types.ts';

/** Parsed verbatim source block extracted from composed Markdown output. */
export interface ParsedVerbatimBlock {
  readonly path: string;
  readonly bytes: number;
  readonly sha256: string;
  readonly body: string;
}

const BEGIN_RE = /^<!-- BEGIN VERBATIM SOURCE path="([^"]+)" bytes=(\d+) sha256=([a-f0-9]{64}) -->\r?\n/;

/** Extracts all `BEGIN/END VERBATIM SOURCE` blocks from rendered Markdown. */
export const parseVerbatimBlocks = (markdown: string): ReadonlyMap<string, ParsedVerbatimBlock> => {
  const blocks = new Map<string, ParsedVerbatimBlock>();
  let cursor = 0;

  while (cursor < markdown.length) {
    const startIdx = markdown.indexOf('<!-- BEGIN VERBATIM SOURCE ', cursor);
    if (startIdx < 0) break;

    const slice = markdown.slice(startIdx);
    const match = BEGIN_RE.exec(slice);
    if (!match?.[1] || !match[2] || !match[3]) {
      cursor = startIdx + 27;
      continue;
    }

    const sourcePath = match[1];
    const endMarker = `\n<!-- END VERBATIM SOURCE path="${sourcePath}" -->`;
    const bodyStart = startIdx + match[0].length;
    const endIdx = markdown.indexOf(endMarker, bodyStart);
    if (endIdx < 0) {
      cursor = bodyStart;
      continue;
    }

    const body = markdown.slice(bodyStart, endIdx);
    blocks.set(sourcePath, {
      path: sourcePath,
      bytes: Number(match[2]),
      sha256: match[3],
      body,
    });
    cursor = endIdx + endMarker.length;
  }

  return blocks;
};

/** Verifies verbatim completeness, SHA-256 hashes, resolution counts, and privacy/secret safety. */
export const verifyComposedOutput = (input: {
  readonly markdown: string;
  readonly manifest: ComposeManifest;
  readonly manifestJson: string;
  readonly expectedCounts: {
    readonly registryRules: number;
    readonly rfcActiveRules: number;
    readonly rfcAliases: number;
  };
  readonly resolvedEntries: readonly ComposeResolvedRuleEntry[];
}): ComposeVerifyResult => {
  const blocks = parseVerbatimBlocks(input.markdown);
  const missingSources: string[] = [];
  const hashMismatches: string[] = [];
  const shortResolutions: string[] = [];

  for (const src of input.manifest.sources) {
    const block = blocks.get(src.path);
    if (!block) {
      missingSources.push(src.path);
      continue;
    }
    const actualBytes = Buffer.byteLength(block.body, 'utf8');
    const actualHash = createHash('sha256').update(block.body, 'utf8').digest('hex');
    if (actualBytes !== src.bytes || actualHash !== src.sha256 || block.bytes !== src.bytes || block.sha256 !== src.sha256) {
      hashMismatches.push(src.path);
    }
  }

  const { counts } = input.manifest;
  if (counts.registryRules < input.expectedCounts.registryRules) shortResolutions.push(`registryRules:${counts.registryRules}<${input.expectedCounts.registryRules}`);
  if (counts.rfcActiveRules < input.expectedCounts.rfcActiveRules) shortResolutions.push(`rfcActiveRules:${counts.rfcActiveRules}<${input.expectedCounts.rfcActiveRules}`);
  if (counts.rfcAliases < input.expectedCounts.rfcAliases) shortResolutions.push(`rfcAliases:${counts.rfcAliases}<${input.expectedCounts.rfcAliases}`);
  if (input.resolvedEntries.length !== counts.resolvedTotal) shortResolutions.push(`resolvedTotal:${input.resolvedEntries.length}!=${counts.resolvedTotal}`);

  for (const entry of input.resolvedEntries) {
    if (!input.markdown.includes(entry.id) || !input.markdown.includes(entry.text)) {
      shortResolutions.push(`missing-rendered:${entry.id}`);
    }
  }

  const safetyFindings = [
    ...scanAbsolutePaths('compose.markdown', input.markdown),
    ...scanSecrets('compose.markdown', input.markdown),
    ...scanAbsolutePaths('compose.manifest', input.manifestJson),
    ...scanSecrets('compose.manifest', input.manifestJson),
  ].map((f) => `${f.code}: ${f.message}`);

  const ok = missingSources.length === 0
    && hashMismatches.length === 0
    && shortResolutions.length === 0
    && safetyFindings.length === 0;

  return {
    ok,
    exitCode: ok ? 0 : 1,
    missingSources,
    hashMismatches,
    shortResolutions,
    unsafeFindings: safetyFindings,
    summary: ok
      ? `self-check passed (${input.manifest.sources.length} verbatim sources, ${counts.resolvedTotal} resolved rules)`
      : `self-check failed (missing=${missingSources.length}, hash=${hashMismatches.length}, short=${shortResolutions.length}, unsafe=${safetyFindings.length})`,
  };
};

/** Formats CLI output for `context compose` in standard or `--compact` mode. */
export const formatComposeSummary = (result: ComposeContextResult, compact: boolean): string => {
  const status = result.ok ? CHECK_STATUS.PASS : CHECK_STATUS.FAIL;
  const prefix = result.dryRun ? '[dry-run] ' : '';
  const { counts } = result.manifest;

  if (compact) {
    return `${prefix}COMPOSE ${status} out=${result.outputPath} sources=${counts.sources} resolved=${counts.resolvedTotal}`;
  }
  return [
    `${prefix}context compose ${status}: ${result.message}`,
    `output=${result.outputPath} (${result.manifest.outputBytes} B)`,
    `manifest=${result.manifestPath}`,
    `sources=${counts.sources}, registry=${counts.registryRules}, rfcActive=${counts.rfcActiveRules}, rfcAliases=${counts.rfcAliases}`,
    `gate=${result.verification.summary}`,
  ].join('\n');
};
