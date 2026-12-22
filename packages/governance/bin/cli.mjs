#!/usr/bin/env node
let cliModule;
try {
  cliModule = await import('../dist/index.js');
} catch {
  cliModule = await import('../src/index.ts');
}

const { dispatchGovernanceCli } = cliModule;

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
      console.error(response.body?.message ?? 'Command failed.');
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
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
