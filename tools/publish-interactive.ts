#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPublishPlan } from '@build-once-spa/npm-publisher';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const isVersionPublished = (name: string, version: string): boolean => {
  const check = spawnSync('npm', ['view', `${name}@${version}`, 'version', '--prefer-online'], {
    encoding: 'utf8',
  });
  return check.status === 0 && check.stdout.trim() === version;
};

const main = async (): Promise<void> => {
  const dryRun = process.argv.includes('--dry-run');
  const plan = await buildPublishPlan({
    packagesDir: path.join(ROOT, 'packages'),
    scope: '@build-once-spa',
    skipRegistryCheck: true,
  });

  if (!plan.ok) {
    throw new Error(`Invalid publish plan: ${JSON.stringify(plan.entries, null, 2)}`);
  }

  let published = 0;
  let skipped = 0;
  let warnings = 0;

  for (const entry of plan.entries) {
    if (!dryRun && isVersionPublished(entry.name, entry.version)) {
      console.log(`[skip] ${entry.name}@${entry.version} already live`);
      skipped += 1;
      continue;
    }

    const args = dryRun
      ? ['publish', '--access', 'public', '--dry-run']
      : ['publish', '--access', 'public'];
    console.log(`\n==> ${dryRun ? 'Dry-run' : 'Publishing'} ${entry.name}@${entry.version}`);

    const res = spawnSync('npm', args, { cwd: entry.dir, stdio: 'inherit' });
    if (res.status === 0) published += 1;
    else {
      console.log(`[warn] ${entry.name} exited ${res.status ?? 1} (continuing)`);
      warnings += 1;
    }
  }

  console.log(`\nSummary: ok=${published}, skipped=${skipped}, warnings=${warnings}`);
};

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
