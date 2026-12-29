import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { listBundledSkills, resolveBundledSkillsDir } from './bundleSkills.ts';
import type { BundledSkillEntry, InstallBundledSkillsOptions, InstallBundledSkillsReport } from './types.ts';

const isSameFile = (a: string, b: string): boolean => {
  if (!existsSync(a) || !existsSync(b)) return false;
  return readFileSync(a).equals(readFileSync(b));
};

const resolveSelectedFiles = (
  skill: BundledSkillEntry,
  skillsDir: string,
  targetDir: string,
): Array<{ readonly src: string; readonly dest: string }> => {
  const files = [
    {
      src: join(skillsDir, skill.entry),
      dest: join(targetDir, skill.name, 'SKILL.md'),
    },
  ];

  for (const script of skill.scripts ?? []) {
    files.push({
      src: join(skillsDir, skill.name, script),
      dest: join(targetDir, skill.name, script),
    });
  }

  return files;
};

/** Installs or drift-checks bundled universal `SKILL.md` files into `options.targetDir`. */
export const installBundledSkills = (
  options: InstallBundledSkillsOptions,
  skillsDir = resolveBundledSkillsDir(),
): InstallBundledSkillsReport => {
  const catalog = listBundledSkills(skillsDir);
  const selected = options.skills
    ? catalog.filter((item) => options.skills?.includes(item.name))
    : catalog;

  const installed: string[] = [];
  const upToDate: string[] = [];
  const drifted: string[] = [];

  for (const skill of selected) {
    const pairs = resolveSelectedFiles(skill, skillsDir, options.targetDir);
    const matches = pairs.every((pair) => isSameFile(pair.src, pair.dest));

    if (matches) {
      upToDate.push(skill.name);
      continue;
    }

    if (options.check) {
      drifted.push(skill.name);
      continue;
    }

    if (!options.dryRun) {
      for (const pair of pairs) {
        mkdirSync(dirname(pair.dest), { recursive: true });
        copyFileSync(pair.src, pair.dest);
      }
    }
    installed.push(skill.name);
  }

  return {
    ok: drifted.length === 0,
    targetDir: options.targetDir,
    installed,
    upToDate,
    drifted,
  };
};
