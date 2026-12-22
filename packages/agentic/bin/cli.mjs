#!/usr/bin/env node
let cliModule;
try {
  cliModule = await import('../dist/index.js');
} catch {
  cliModule = await import('../src/index.ts');
}

const { runAgenticCli } = cliModule;

runAgenticCli(process.argv.slice(2), process.cwd()).catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
