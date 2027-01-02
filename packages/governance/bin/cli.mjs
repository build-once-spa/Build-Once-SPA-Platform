#!/usr/bin/env node
let cliModule;
try {
  cliModule = await import('../dist/index.js');
} catch (distErr) {
  try {
    cliModule = await import('../src/index.ts');
  } catch (srcErr) {
    const distMsg = distErr instanceof Error ? distErr.message : String(distErr);
    const srcMsg = srcErr instanceof Error ? srcErr.message : String(srcErr);
    const distCode = distErr && typeof distErr === 'object' && 'code' in distErr && typeof distErr.code === 'string'
      ? ` [${distErr.code}]`
      : '';
    throw new Error(
      `Failed to load CLI entrypoint (dist${distCode}: ${distMsg}; src fallback: ${srcMsg})`,
      { cause: distErr },
    );
  }
}

const { dispatchGovernanceCli, DEFAULT_CLI_ERROR_MESSAGE } = cliModule;

async function main() {
  const response = await dispatchGovernanceCli(process.argv.slice(2), {
    cwd: process.cwd(),
  });

  if (typeof response.rawText === 'string') {
    console.log(response.rawText);
  } else if (response.ok && response.body?.data !== undefined) {
    console.log(JSON.stringify(response.body.data, null, 2));
  } else if (!response.ok) {
    if (response.body?.data !== undefined) {
      console.log(JSON.stringify(response.body.data, null, 2));
    } else {
      const causeSuffix = response.body?.cause ? ` (cause: ${response.body.cause})` : '';
      console.error(`${response.body?.message ?? DEFAULT_CLI_ERROR_MESSAGE}${causeSuffix}`);
    }
  }

  // Commands that declare an explicit exit-code contract (e.g. `context`: 0/1/2) win over the default.
  if (typeof response.exitCode === 'number') {
    process.exitCode = response.exitCode;
  } else if (!response.ok) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  const msg = err instanceof Error ? err.message : String(err);
  const cause = err instanceof Error && err.cause !== undefined
    ? ` (cause: ${err.cause instanceof Error ? err.cause.message : String(err.cause)})`
    : '';
  console.error(`${msg}${cause}`);
  process.exit(1);
});
