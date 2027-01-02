import { CHECK_STATUS } from '@build-once-spa/contracts/governance';
import { PARALLEL_TASK_STATUS } from './parallelStatusEnums.ts';
import type { ParallelRunReport, ParallelTaskResult } from './types.ts';

const formatOutputBlock = (result: ParallelTaskResult): string => {
  const chunks: string[] = [];
  if (result.stdout.trim()) chunks.push(result.stdout.trimEnd());
  if (result.stderr.trim()) chunks.push(result.stderr.trimEnd());
  if (chunks.length === 0) return '';
  return `--- output (${result.label}) ---\n${chunks.join('\n')}`;
};

/** Formats a deterministic human-readable or compact CI summary for `run-parallel`. */
export const formatParallelReport = (
  report: ParallelRunReport,
  options: { readonly compact?: boolean; readonly verbose?: boolean } = {},
): string => {
  const failedTasks = report.results.filter((r) => r.status === PARALLEL_TASK_STATUS.FAIL);

  if (options.compact) {
    if (report.ok) {
      return `PASS run-parallel: ${report.passed}/${report.results.length} tasks (${report.totalDurationMs}ms, concurrency=${report.concurrency})`;
    }
    const names = failedTasks.map((r) => r.label).join(', ');
    const logs = failedTasks.map(formatOutputBlock).filter(Boolean).join('\n');
    const summary = `FAIL run-parallel: ${report.failed} failed, ${report.passed} passed, ${report.cancelled} cancelled (${names})`;
    return logs ? `${summary}\n${logs}` : summary;
  }

  const lines = report.results.map((r) => {
    const tag = r.status === PARALLEL_TASK_STATUS.PASS ? CHECK_STATUS.PASS : r.status === PARALLEL_TASK_STATUS.FAIL ? CHECK_STATUS.FAIL : 'CANCELLED';
    const exit = r.exitCode === null ? (r.signal ? `signal=${r.signal}` : 'aborted') : `exit=${r.exitCode}`;
    return `${tag} [${r.kind}] ${r.label} (${r.durationMs}ms, ${exit})`;
  });
  const totalLine = `${report.ok ? CHECK_STATUS.PASS : CHECK_STATUS.FAIL} run-parallel: ${report.passed} passed, ${report.failed} failed, ${report.cancelled} cancelled in ${report.totalDurationMs}ms`;
  const detailResults = options.verbose ? report.results : failedTasks;
  const details = detailResults.map(formatOutputBlock).filter(Boolean);

  return [totalLine, ...lines, ...details].join('\n');
};
