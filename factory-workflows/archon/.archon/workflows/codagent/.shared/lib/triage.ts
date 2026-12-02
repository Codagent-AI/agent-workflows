import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { archiveFolders } from './archive.ts';
import { ARTIFACTS } from './artifacts.ts';
import type { CheckoutStart } from './checkout.ts';
import { type Exec, output } from './exec.ts';
import { type Reply, problem } from './forge.ts';
import { changeDir, changeNameProblems, validationInstruction } from './params.ts';
import { writeJson } from './run-files.ts';
import { head } from './worktree.ts';

interface TriageStart extends CheckoutStart { changeFolders: string[] }
interface TriageResult { verdict: string; reason: string; changeName: string }
interface TriageOutput {
  verdict: string;
  change_name: string;
  change_dir: string;
  artifact_validation_instruction: string;
}

// The definition repair may fill empty documents later, but triage owns the folder shape.
const definitionFiles = ['.openspec.yaml', 'proposal.md', 'design.md', 'test-plan.md'];
const stat = (path: string) => lstatSync(path, { throwIfNoEntry: false });

/** Git omits empty directories, so record the change folders separately before triage. */
export function changeFolders(): string[] {
  const root = 'openspec/changes';
  if (!stat(root)?.isDirectory()) return [];
  return readdirSync(root, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name)
    .sort();
}

function definitionProblem(folder: string): string | undefined {
  if (!['openspec', 'openspec/changes', folder].every(path => stat(path)?.isDirectory())) {
    return `expected regular directories for ${folder}`;
  }
  const files = readdirSync(folder);
  const extra = files.find(file => !definitionFiles.includes(file));
  if (extra) return `unexpected file in triage definition: ${extra}`;
  const missing = definitionFiles.find(file => !stat(join(folder, file))?.isFile());
  if (missing) return `missing regular file in triage definition: ${missing}`;
  try {
    const config = Bun.YAML.parse(readFileSync(join(folder, '.openspec.yaml'), 'utf8')) as {
      schema?: string; skip_specs?: boolean;
    } | null;
    if (config?.schema === 'spec-driven' && config.skip_specs === true) return undefined;
  } catch {
    return 'invalid .openspec.yaml in triage definition';
  }
  return 'triage definition requires schema: spec-driven and skip_specs: true';
}

function proceedProblem(exec: Exec, name: string, folder: string, paths: string[]): string | undefined {
  const [invalidName] = changeNameProblems(name);
  if (invalidName) return invalidName;
  if (name === 'archive' || exec('git', ['cat-file', '-e', `HEAD:${folder}`]).status === 0 || archiveFolders(name).length > 0) {
    return `triage change name is already in use: ${name}`;
  }

  const outside = paths.find(path => !path.startsWith(`${folder}/`));
  return outside ? `triage changed a file outside its change folder: ${outside}` : definitionProblem(folder);
}

function checkoutProblem(exec: Exec, start: CheckoutStart): string | undefined {
  if (start.dirtyPaths.size > 0) return 'triage must start on a clean worktree';
  if (head(exec) !== start.commit) return 'HEAD moved during triage';
  return undefined;
}

function stopProblem(name: string, paths: string[], before: string[]): string | undefined {
  if (name || paths.length > 0) return 'triage stop must leave no change folder or changed file';
  if (changeFolders().join('\0') !== before.join('\0')) {
    return 'triage stop changed the directories under openspec/changes';
  }
  return undefined;
}

export function checkTriage(exec: Exec, dir: string, start: TriageStart, result: TriageResult): Reply<TriageOutput> {
  const { verdict, reason, changeName } = result;
  if (verdict !== 'proceed' && verdict !== 'stop') return problem('triage must return stop or proceed');
  if (!reason.trim()) return problem('triage must give a reason');
  const invalidCheckout = checkoutProblem(exec, start);
  if (invalidCheckout) return problem(invalidCheckout);
  const changes = output(exec, 'git', ['status', '--porcelain', '-z', '--untracked-files=all', '--no-renames']);
  if (changes === undefined) return problem('could not inspect triage changes');
  const paths = changes.split('\0').filter(Boolean).map(record => record.slice(3));
  const folder = verdict === 'proceed' ? changeDir(changeName) : '';
  const invalidResult = verdict === 'proceed'
    ? proceedProblem(exec, changeName, folder, paths)
    : stopProblem(changeName, paths, start.changeFolders);
  if (invalidResult) return problem(invalidResult);

  writeJson(join(dir, ARTIFACTS.triage), { verdict, reason });
  return {
    ok: true,
    value: {
      verdict,
      change_name: changeName,
      change_dir: folder,
      artifact_validation_instruction: folder ? validationInstruction(changeName) : '',
    },
  };
}
