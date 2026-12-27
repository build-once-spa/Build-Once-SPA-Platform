import path from 'node:path';
import {
  resolveHarnessInstallTarget,
  resolveRegistryInstallPath,
  type ContextInstallFileSpec,
  type ContextInstallPlan,
  type ContextInstallRoots,
  type ResolvedAiContextInstallConfig,
} from '#agentic/context/index';

function isProtectedSettingsPath(targetPath: string): boolean {
  const normalized = targetPath.replace(/\\/g, '/');
  return (
    normalized.endsWith('/.gemini/antigravity-cli/settings.json') ||
    normalized.endsWith('/.gemini/config/config.json')
  );
}

export function expandInstallTargetPath(rawPath: string, roots: ContextInstallRoots, defaultBase: string): string {
  if (rawPath === '~' || rawPath.startsWith('~/')) {
    return path.resolve(roots.homeDir, rawPath.slice(2));
  }
  return path.isAbsolute(rawPath) ? path.resolve(rawPath) : path.resolve(defaultBase, rawPath);
}

export function buildContextInstallPlan(
  rootDir: string,
  installCfg: ResolvedAiContextInstallConfig,
  roots: ContextInstallRoots,
): { readonly plan?: ContextInstallPlan; readonly error?: string } {
  const files: ContextInstallFileSpec[] = [];

  for (const spec of installCfg.files) {
    const from = path.resolve(rootDir, spec.from);

    if (spec.harness !== undefined) {
      const target = resolveHarnessInstallTarget(spec.harness, roots);
      const optionalDir = spec.optionalDir ? expandInstallTargetPath(spec.optionalDir, roots, rootDir) : target.optionalDir;
      files.push({ from, to: target.path, ...(optionalDir === undefined ? {} : { optionalDir }) });
      continue;
    }

    if (spec.registryTarget) {
      files.push({ from, to: resolveRegistryInstallPath(roots) });
      continue;
    }

    if (spec.to === undefined) {
      return { error: `aiContext.install.files entry for "${spec.from}" must set harness, registryTarget, or to.` };
    }

    const optionalDir = spec.optionalDir ? expandInstallTargetPath(spec.optionalDir, roots, rootDir) : undefined;
    files.push({
      from,
      to: expandInstallTargetPath(spec.to, roots, roots.workspaceDir),
      ...(optionalDir === undefined ? {} : { optionalDir }),
    });
  }

  const directories = installCfg.directories.map((dir) => ({
    from: path.resolve(rootDir, dir.from),
    to: expandInstallTargetPath(dir.to, roots, roots.workspaceDir),
  }));
  const pointers = installCfg.pointers.map((ptr) => ({
    path: expandInstallTargetPath(ptr.path, roots, roots.workspaceDir),
    content: ptr.content,
  }));

  const protectedTargets = [
    ...files.map((item) => item.to),
    ...pointers.map((item) => item.path),
    ...installCfg.cleanupPaths.map((item) => expandInstallTargetPath(item, roots, roots.workspaceDir)),
  ].filter(isProtectedSettingsPath);

  if (protectedTargets.length > 0) {
    return { error: `Refusing protected CLI settings target: ${protectedTargets[0]}` };
  }

  return { plan: { files, directories, pointers } };
}
