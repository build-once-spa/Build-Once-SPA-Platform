const VIEW_HOST_RULE_RE = /(?:^|[\s,}])(?:\.sbc-main\b|\.view-host\b|\[\s*data-view-host\s*\])\s*(?:,[^\n{]*)*\{/m;
const MIN_HEIGHT_FLOOR_RE = /\b(min-height|min-block-size)\s*:/i;
const OVERLAY_RULE_RE = /(?:sbc-[a-z-]*(?:tour|overlay|banner|modal|dialog|drawer)|(?:\.sbc-|\.)(?:tour|overlay|banner|modal)-slot)[^\n{]*\{/i;
const NOT_DEFINED_RE = /:not\s*\(\s*:defined\s*\)/i;

/** Checks app-shell CSS/stylesheet modules for view-host height floors and `:not(:defined)` overlay hiding rules. */
export const checkCssHydrationStability = (content: string, relPath: string): readonly string[] => {
  const hits: string[] = [];

  if (VIEW_HOST_RULE_RE.test(content) && !MIN_HEIGHT_FLOOR_RE.test(content)) {
    hits.push(
      `${relPath}:1: view-host slot (\`.sbc-main\` / \`.view-host\`) is missing a \`min-height\` or \`min-block-size\` floor to prevent footer teleport`,
    );
  }

  if (OVERLAY_RULE_RE.test(content) && !NOT_DEFINED_RE.test(content)) {
    hits.push(
      `${relPath}:1: dynamic shell overlay/tour slot is missing a \`:not(:defined)\` hiding rule to prevent unhydrated FOUC`,
    );
  }

  return hits;
};
