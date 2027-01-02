import { execFile } from 'node:child_process';
import { resolveHarnessToolsForTaskClass } from './toolMapping.ts';
import type { ResolvedSubagentSpec, SubagentHarnessId } from './types/config.ts';
import type {
  DelegationEnvelope,
  HeadlessExecutionResult,
  HeadlessLaunchCommand,
  HeadlessLauncherExecutor,
} from './types/delegation.ts';

/** Builds the deterministic prompt delivered to a headless child subagent. */
export const buildDelegationPrompt = (spec: ResolvedSubagentSpec, envelope: DelegationEnvelope): string => {
  const skillsLine = spec.skills.length > 0 ? spec.skills.join(', ') : '(none)';
  return [
    `CONTEXT_ECHO: ${envelope.contextEchoDigest}`,
    `Subagent: ${spec.id} | TaskClass: ${spec.taskClass} | Skills: ${skillsLine}`,
    '',
    spec.systemPrompt.trim(),
    '',
    'Handoff Envelope (JSON):',
    JSON.stringify(envelope),
    '',
    `Return ONLY valid JSON matching ${envelope.reportSchema} with fields: status ("pass"|"fail"|"blocked"), summary, evidence (string[]), filesTouched (string[]), zone1Requested (false), followUps (string[]), provenance ({ subagentId, harness, modelId, taskClass, contextEchoDigest }).`,
  ].join('\n');
};

/** Constructs the deterministic headless CLI command for a target harness. */
export const buildHeadlessLaunchCommand = (input: {
  readonly harness: SubagentHarnessId;
  readonly spec: ResolvedSubagentSpec;
  readonly envelope: DelegationEnvelope;
  readonly cwd: string;
  readonly modelId?: string;
}): HeadlessLaunchCommand => {
  const prompt = buildDelegationPrompt(input.spec, input.envelope);
  const modelArgs = input.modelId ? ['--model', input.modelId] : [];
  const tools = input.spec.explicitTools ?? resolveHarnessToolsForTaskClass(input.harness, input.spec.taskClass);

  if (input.harness === 'opencode') {
    return {
      harness: 'opencode',
      bin: 'opencode',
      args: ['run', '--agent', input.spec.id, ...modelArgs, prompt],
      prompt,
      cwd: input.cwd,
    };
  }

  if (input.harness === 'claude') {
    return {
      harness: 'claude',
      bin: 'claude',
      args: [
        '-p',
        prompt,
        '--agent',
        input.spec.id,
        '--allowedTools',
        tools.join(','),
      ],
      prompt,
      cwd: input.cwd,
    };
  }

  if (input.harness === 'codex') {
    return {
      harness: 'codex',
      bin: 'codex',
      args: ['exec', '--cd', input.cwd, ...modelArgs, prompt],
      prompt,
      cwd: input.cwd,
    };
  }

  if (input.harness === 'copilot') {
    return {
      harness: 'copilot',
      bin: 'copilot',
      args: ['-p', prompt, '--agent', input.spec.id],
      prompt,
      cwd: input.cwd,
    };
  }

  return {
    harness: 'agy',
    bin: 'agy',
    args: ['--headless', '--agent', input.spec.id, '--prompt', prompt],
    prompt,
    cwd: input.cwd,
  };
};

/** Creates the default OS process executor for headless subagent invocations. */
export const createDefaultHeadlessExecutor = (): HeadlessLauncherExecutor => {
  return (command) =>
    new Promise((resolve) => {
      execFile(command.bin, [...command.args], { cwd: command.cwd, maxBuffer: 4 * 1024 * 1024 }, (err, stdout, stderr) => {
        if (!err) {
          resolve({ exitCode: 0, stdout, stderr });
          return;
        }
        const rawCode = typeof err === 'object' && err !== null && 'code' in err ? err.code : undefined;
        const code = typeof rawCode === 'number' ? rawCode : 1;
        resolve({ exitCode: code, stdout, stderr: stderr || err.message });
      });
    });
};

/** Executes a headless launch command through the provided (or default) executor. */
export const runHeadlessDelegation = async (
  command: HeadlessLaunchCommand,
  executor: HeadlessLauncherExecutor = createDefaultHeadlessExecutor(),
): Promise<HeadlessExecutionResult> => {
  return executor(command);
};
