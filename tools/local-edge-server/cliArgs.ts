/** Parsed CLI arguments controlling port, artifact root, preview token, and canary simulation. */
export interface LocalEdgeCliArgs {
  port: number;
  dist?: string;
  previewToken?: string;
  canaryPct?: number;
  canaryRelease: string;
}

export const parseCliArgs = (argv: readonly string[]): LocalEdgeCliArgs => {
  const args: LocalEdgeCliArgs = {
    port: 4173,
    canaryRelease: '/releases/v2.5.0-rc1',
  };

  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    const next = argv[i + 1];
    if (flag === '--port' && next) {
      args.port = Number(next);
      i += 1;
    } else if (flag === '--dist' && next) {
      args.dist = next;
      i += 1;
    } else if (flag === '--preview-token' && next) {
      args.previewToken = next;
      i += 1;
    } else if (flag === '--canary-pct' && next) {
      args.canaryPct = Number(next);
      i += 1;
    } else if (flag === '--canary-release' && next) {
      args.canaryRelease = next;
      i += 1;
    }
  }
  return args;
};

export const printStartupBanner = (cli: LocalEdgeCliArgs): void => {
  console.log(`Build-Once Local CloudFront/S3 Simulator running on http://127.0.0.1:${cli.port}`);
  console.log(`  Root mount:       http://127.0.0.1:${cli.port}/`);
  console.log(`  Deep link test:   http://127.0.0.1:${cli.port}/items/99`);
  console.log(`  PR preview mount: http://127.0.0.1:${cli.port}/previews/pr-142/`);
  console.log(`  PR deep link:     http://127.0.0.1:${cli.port}/previews/pr-142/items/99`);
  console.log(`  Release mount:    http://127.0.0.1:${cli.port}/releases/v2.4.0/`);

  if (cli.previewToken) {
    console.log(`  Preview gating:   ENABLED (?preview_token=${cli.previewToken})`);
  }
  if (cli.canaryPct !== undefined) {
    console.log(
      `  Canary routing:   ENABLED (${cli.canaryPct}% -> ${cli.canaryRelease}, override via ?release=canary|stable)`,
    );
  }
};
