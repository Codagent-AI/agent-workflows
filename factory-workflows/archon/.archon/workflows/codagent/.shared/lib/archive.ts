import { rewriteLinks } from './archive-links.ts';
import { suspendSpecs, restoreSpecs, restoredSpecPaths, localSpecProblems, pendingSpecRestore } from './archive-local.ts';
// Archive transition, isolated commit and independent verification of the owned delta.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { createHash } from 'node:crypto';
import { type Exec, output } from './exec.ts';
import { type CheckResult, fail, pass } from './check.ts';
import { readJson, readText, recordStep, writeJson, writeText } from './run-files.ts';
interface ArchiveState {
  start: string; archive_dir: string; owned_delta: string[];
  before: string; transition: CheckResult; commit_error?: string; link_problem?: string; retry_specs?: Record<string, string>;
}
export interface ArchiveInput { exec: Exec; dir: string; name: string; round?: number; }
const active = (name: string): string => `openspec/changes/${name}`;
export function archiveFolders(name: string, root = 'openspec/changes/archive'): string[] {
  return existsSync(root) ? readdirSync(root).filter(folder => /^\d{4}-\d{2}-\d{2}-/.test(folder) && folder.slice(11) === name && statSync(join(root, folder)).isDirectory()).map(folder => join(root, folder)) : [];
}
function command(exec: Exec, program: string, args: string[]): string {
  const result = exec(program, args);
  if (result.status !== 0) throw new Error(`${program} ${args.join(' ')} failed:\n${result.stdout}\n${result.stderr}`);
  return result.stdout.trim();
}
function names(text: string): string[] { return text.split('\0').filter(Boolean); }
function fingerprint(exec: Exec, owned: string[]): string {
  const paths = owned;
  const staged = command(exec, 'git', ['diff', '--cached', '--binary', '--no-renames', '--', ...paths]);
  const unstaged = command(exec, 'git', ['diff', '--binary', '--no-renames', '--', ...paths]);
  return createHash('sha256').update(`${staged}\n${unstaged}`).digest('hex');
}
export function archiveMessage(name: string): string {
  const ticket = /^([a-z][a-z0-9]*)-(\d+)-.+$/.exec(name);
  return ticket ? `${ticket[1].toUpperCase()}-${ticket[2]}: Archive change` : `[archive] chore: archive openspec documents for ${name}`;
}
function initialState(input: ArchiveInput): ArchiveState {
  const start = command(input.exec, 'git', ['rev-parse', 'HEAD']);
  return { start, archive_dir: '', owned_delta: [active(input.name)], before: '', transition: fail('archive not attempted') };
}
function transition(input: ArchiveInput, state: ArchiveState): boolean {
  const folders = archiveFolders(input.name);
  if (!existsSync(active(input.name)) && folders.length === 1) {
    state.archive_dir = folders[0]; return false;
  }
  command(input.exec, 'openspec', ['validate', '--type', 'change', input.name]);
  command(input.exec, 'openspec', ['archive', input.name, '--yes']);
  const after = archiveFolders(input.name);
  if (after.length !== 1) throw new Error(`expected exactly one archive folder; found ${after.length}: ${after.join(', ')}`);
  state.archive_dir = after[0];
  return true;
}
function specFiles(root: string): Record<string, string> {
  if (!existsSync(root)) return {};
  return Object.assign({}, ...readdirSync(root).map(name => {
    const file = join(root, name);
    return statSync(file).isDirectory() ? specFiles(file) : { [file]: createHash('sha256').update(readFileSync(file)).digest('hex') };
  }));
}
function archivePaths(input: ArchiveInput, state: ArchiveState): string[] {
  const baseline = readJson<Record<string, string>>(join(input.dir, 'archive/specs-before.json'), {});
  const current = specFiles('openspec/specs');
  const specs = [...new Set([...Object.keys(baseline), ...Object.keys(current)])].filter(path => baseline[path] !== current[path]);
  return [...new Set([...state.owned_delta, active(input.name), ...archiveFolders(input.name), ...specs])];
}
function commitArchive(input: ArchiveInput, state: ArchiveState): void {
    if (!command(input.exec, 'git', ['status', '--porcelain', '--', ...state.owned_delta])) return;
    const stage = state.owned_delta.filter(path => existsSync(path) || command(input.exec, 'git', ['ls-files', '--', path]));
    if (stage.length > 0) command(input.exec, 'git', ['add', '-A', '--', ...stage]);
    const changed = output(input.exec, 'git', ['diff', '--cached', '--name-only', '--', ...state.owned_delta]);
    if (changed) command(input.exec, 'git', ['commit', '--only', '-m', archiveMessage(input.name), '--', ...state.owned_delta]);

}
function retryArchive(input: ArchiveInput): void {
  if (!input.round || input.round < 2) return;
  const root = join(input.dir, 'archive');
  const prior = join(root, `attempt-${input.round - 1}`);
  const marker = join(prior, 'saved.json');
  if (existsSync(marker)) return;
  mkdirSync(prior, { recursive: true });
  for (const file of ['state.json', 'before.json', 'specs-before.json', 'local-specs.json']) {
    const source = join(root, file);
    if (existsSync(source) && !existsSync(join(prior, file))) copyFileSync(source, join(prior, file));
    if (file !== 'local-specs.json' || !pendingSpecRestore(input)) rmSync(source, { force: true });
  }
  writeJson(marker, { round: input.round });
}

function readAttempt(input: ArchiveInput, file: string): ArchiveState {
  const state = readJson<ArchiveState>(file, initialState(input));
  if (!input.round || input.round < 2) return state;
  const prior = join(input.dir, 'archive', `attempt-${input.round - 1}`, 'state.json');
  const previous = readJson<ArchiveState | null>(prior, null);
  const inherited = (previous?.owned_delta ?? []).filter(path =>
    !path.startsWith('openspec/specs/') || Object.hasOwn(previous?.retry_specs ?? {}, path));
  state.owned_delta = [...new Set([...state.owned_delta, ...inherited])];
  state.link_problem ??= previous?.link_problem;
  return state;
}
function retryProblem(input: ArchiveInput, statePath: string): string | undefined {
  const restoreError = pendingSpecRestore(input)?.error;
  if (restoreError) return restoreError;
  const activeState = readJson<ArchiveState | null>(statePath, null);
  const saved = join(input.dir, 'archive', `attempt-${(input.round ?? 1) - 1}`, 'state.json');
  const previous = activeState ?? readJson<ArchiveState | null>(saved, null);
  const changed = Object.entries(dirtySpecs(input.exec, previous)).find(([path, value]) => previous?.retry_specs?.[path] !== value)?.[0];
  return changed ? `Cannot separate later staged or unstaged changes from the failed archive's changes in ${changed}. Preserve or separate them before retrying.` : undefined;
}

function ownedSpecs(state: ArchiveState | null): string[] {
  return (state?.owned_delta ?? []).filter(path => path.startsWith('openspec/specs/'));
}

function dirtySpecs(exec: Exec, state: ArchiveState | null): Record<string, string> {
  return Object.fromEntries(ownedSpecs(state).flatMap(path => {
    const literal = `:(literal)${path}`;
    if (!command(exec, 'git', ['status', '--porcelain', '--untracked-files=all', '--', literal])) return [];
    const bytes = existsSync(path) ? createHash('sha256').update(readFileSync(path)).digest('hex') : '';
    return [[path, `${fingerprint(exec, [literal])}:${bytes}`]];
  }));
}

function noSpecDelta(name: string): boolean {
  try {
    const config = Bun.YAML.parse(readText(join(active(name), '.openspec.yaml'))) as { skip_specs?: boolean } | null;
    return config?.skip_specs === true;
  } catch {
    // Let OpenSpec report invalid configuration.
    return false;
  }
}

// The recorder reads the current attempt, independently of its round binding.
const noDeltaFailure = (input: ArchiveInput) => join(input.dir, 'archive/no-delta-failure.txt');

/** The archive graph handles a no-delta failure in its report without asking for a delta repair. */
export function archiveStep(input: ArchiveInput): CheckResult {
  rmSync(noDeltaFailure(input), { force: true });
  if (!noSpecDelta(input.name)) return archiveChange(input);
  let result: CheckResult;
  try { result = archiveChange(input); }
  catch (error) { result = fail(String(error)); }
  if (result.ok) return result;
  writeText(noDeltaFailure(input), result.problems);
  return fail('ARCHIVE_WITHOUT_DELTA_FAILED');
}

export function archiveChange(input: ArchiveInput): CheckResult {
  const file = join(input.dir, 'archive/state.json');
  const problem = retryProblem(input, file);
  if (problem) return fail(problem);
  retryArchive(input);
  const state = readAttempt(input, file);
  // Capture the full pre-transition diffs and exclude only the final owned paths afterwards.
  const beforeFile = join(input.dir, 'archive/before.json');
  const before = readJson<Record<string, string> | null>(beforeFile, null);
  const baseline = before ?? capturePaths(input.exec);
  if (!noSpecDelta(input.name)) suspendSpecs(input, state.owned_delta);
  const specBaseline = join(input.dir, 'archive/specs-before.json');
  writeJson(specBaseline, readJson(specBaseline, specFiles('openspec/specs')));
  if (!before) writeJson(beforeFile, baseline);
  try {
    if (transition(input, state)) state.link_problem = rewriteLinks(active(input.name), state.archive_dir);
    state.owned_delta = archivePaths(input, state);
    const folders = archiveFolders(input.name);
    if (folders.length !== 1) throw new Error(`expected exactly one archive folder; found: ${folders.join(', ') || 'none'}`);
    state.archive_dir = folders[0];
    state.before = baselineFingerprint(baseline, state.owned_delta);
    state.transition = pass();
    state.retry_specs = dirtySpecs(input.exec, state);
    writeJson(file, state);
    commitArchive(input, state);
    restoreSpecs(input);
    return pass();
  } catch (error) {
    state.owned_delta = archivePaths(input, state);
    state.archive_dir = archiveFolders(input.name)[0] ?? '';
    state.before = baselineFingerprint(baseline, state.owned_delta);
    return saveArchiveFailure(input, state, file, String(error));
  }
}
function saveArchiveFailure(input: ArchiveInput, state: ArchiveState, file: string, problem: string): CheckResult {
  if (state.transition.ok) state.commit_error = problem;
  else state.transition = fail(problem);
  if (!pendingSpecRestore(input)?.error) state.retry_specs = dirtySpecs(input.exec, state);
  writeJson(file, state);
  return state.transition.ok ? pass() : state.transition;
}
function capturePaths(exec: Exec): Record<string, string> {
  const paths = [...new Set([...names(command(exec, 'git', ['diff', '--name-only', '-z'])), ...names(command(exec, 'git', ['diff', '--cached', '--name-only', '-z']))])];
  return Object.fromEntries(paths.map(path => [path, fingerprint(exec, [`:(literal)${path}`])]));
}
function baselineFingerprint(baseline: Record<string, string>, owned: string[]): string {
  return JSON.stringify(Object.entries(baseline).filter(([path]) => !owned.some(prefix => path === prefix || path.startsWith(`${prefix}/`))).sort());
}
function commitProblems(input: ArchiveInput, state: ArchiveState): string[] {
  const problems: string[] = [];
  const changed = names(command(input.exec, 'git', ['diff', '--name-only', '-z', '--no-renames', state.start, 'HEAD']));
  const owned = (path: string): boolean => state.owned_delta.some(prefix => path === prefix || path.startsWith(`${prefix}/`));
  const commits = command(input.exec, 'git', ['log', '--format=', '--name-only', '--no-renames', `${state.start}..HEAD`]).split('\n').filter(Boolean);
  const reused = command(input.exec, 'git', ['ls-tree', '--name-only', 'HEAD', '--', state.archive_dir]) !== '';
  if ((changed.length === 0 && !reused) || [...changed, ...commits].some(path => !owned(path))) problems.push('archive commits do not hold exactly the archive paths');
  const permitted = restoredSpecPaths(input).map(path => `:(exclude)${path}`);
  if (command(input.exec, 'git', ['status', '--porcelain', '--', ...state.owned_delta, ...permitted])) problems.push('archive paths remain uncommitted');
  if (baselineFingerprint(capturePaths(input.exec), state.owned_delta) !== state.before) problems.push('unrelated staged or unstaged changes were altered');
  if (problems.length > 0 && state.commit_error) problems.push(state.commit_error);
  return problems;
}
export function verifyArchive(input: ArchiveInput): CheckResult {
  const state = readJson<ArchiveState | null>(join(input.dir, 'archive/state.json'), null);
  if (!state?.transition.ok) return fail(state?.transition.problems ?? 'archive has no state');
  const problems: string[] = [];
  if (existsSync(active(input.name)) || command(input.exec, 'git', ['ls-files', '--', active(input.name)])) problems.push('active change folder remains in worktree or index');
  const folders = archiveFolders(input.name);
  if (folders.length !== 1 || !existsSync(state.archive_dir)) problems.push(`expected one archive folder: ${folders.join(', ') || 'none'}`);
  if (!command(input.exec, 'git', ['status', '--porcelain', '--', ...state.owned_delta])) restoreSpecs(input);
  problems.push(...commitProblems(input, state), ...localSpecProblems(input));
  return problems.length > 0 ? fail(problems) : pass();
}
export function retainedChangeFolder(folder: string): string {
  if (existsSync(folder)) return folder;
  const folders = archiveFolders(basename(folder), join(dirname(folder), 'archive'));
  return folders.length === 1 ? folders[0] : folder;
}
export function recordArchive(input: ArchiveInput): { change_folder: string } {
  const state = readJson<ArchiveState | null>(join(input.dir, 'archive/state.json'), null);
  let result: CheckResult;
  try {
    const failure = readText(noDeltaFailure(input));
    result = failure ? fail(failure) : verifyArchive(input);
    restoreSpecs(input);
  } catch (error) { result = fail(String(error)); }
  const folder = retainedChangeFolder(active(input.name));
  recordStep(input.dir, 'archive', { ...result, remaining: result.ok ? '' : `Repair archive; retained paths: ${state?.owned_delta.join(', ') ?? folder}` });
  return { change_folder: folder };
}
