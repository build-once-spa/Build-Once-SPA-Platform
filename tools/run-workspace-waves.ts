import { spawn, type ChildProcess } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { planWorkspaceWaves, type WaveTask, type WorkspaceWaveMode } from './workspace-wave-planner.ts';

const runWaveTask = (task: WaveTask, active: Set<ChildProcess>): Promise<{ ok: boolean; output: string }> => {
  return new Promise((resolve) => {
    const child = spawn(task.command, [...task.args], {
      cwd: task.cwd,
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    active.add(child);
    let output = '';

    child.stdout?.on('data', (chunk: Buffer) => { output += chunk.toString('utf8'); });
    child.stderr?.on('data', (chunk: Buffer) => { output += chunk.toString('utf8'); });
    child.once('error', (err) => {
      active.delete(child);
      resolve({ ok: false, output: err.message });
    });
    child.once('close', (code, signal) => {
      active.delete(child);
      resolve({ ok: code === 0 && signal === null, output });
    });
  });
};

const runWaveConcurrent = async (
  wave: readonly WaveTask[],
  waveIndex: number,
  concurrency: number,
): Promise<void> => {
  const active = new Set<ChildProcess>();
  let nextIdx = 0;
  let firstFailure: { label: string; output: string } | undefined;

  const worker = async (): Promise<void> => {
    while (nextIdx < wave.length && !firstFailure) {
      const task = wave[nextIdx];
      nextIdx += 1;
      if (!task) return;

      const res = await runWaveTask(task, active);
      if (!res.ok && !firstFailure) {
        firstFailure = { label: task.label, output: res.output };
        for (const child of active) child.kill('SIGTERM');
      }
    }
  };

  await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(1, wave.length)) }, () => worker()));
  if (firstFailure) throw new Error(`Wave ${waveIndex + 1} failed in ${firstFailure.label}:\n${firstFailure.output}`);
};

/** Executes planned waves sequentially while running tasks inside each wave concurrently. */
export const executeWorkspaceWaves = async (
  waves: readonly (readonly WaveTask[])[],
  concurrency = os.availableParallelism(),
): Promise<void> => {
  const limit = Math.max(1, concurrency);

  for (let w = 0; w < waves.length; w += 1) {
    const wave = waves[w] ?? [];
    const startedAt = Date.now();
    await runWaveConcurrent(wave, w, limit);
    console.log(`wave ${w + 1}/${waves.length}: ${wave.length} tasks passed in ${Date.now() - startedAt}ms`);
  }
};

const isWorkspaceWaveMode = (value: string | undefined): value is WorkspaceWaveMode => {
  return value === 'build:packages' || value === 'build' || value === 'typecheck:only';
};

const main = async (): Promise<void> => {
  const mode = process.argv[2];
  if (!isWorkspaceWaveMode(mode)) {
    throw new Error('Usage: node tools/run-workspace-waves.ts <build:packages|build|typecheck:only>');
  }

  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  await executeWorkspaceWaves(planWorkspaceWaves(rootDir, mode));
};

if (path.resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
