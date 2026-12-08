import { afterEach, beforeEach, expect, test } from 'bun:test';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, symlinkSync } from 'node:fs';
import { basename, join } from 'node:path';
import { commandChecksum, readCommandRecord } from '../.shared/lib/command-record.ts';
import { createSandbox, type Sandbox } from './helpers.ts';

const pack = join(import.meta.dir, '..');
const recorder = join(pack, '.shared/scripts/record-command.sh');
const round = 'artifacts/acceptance-commands/round-2';
let box: Sandbox;

beforeEach(() => { box = createSandbox(); });
afterEach(() => box.dispose());

function record(names: string[], input: string, cwd = box.dir, env = process.env) {
  return Bun.spawnSync(['/bin/sh', recorder, box.dir, box.path(round), ...names], { cwd, stdin: Buffer.from(input), env });
}

test.each([
  ["printf 'stdout\\n'; printf 'stderr\\n' >&2\n", 'stdout\nstderr\n', 0],
  ["printf 'refused\\n'\nexit 3\n", 'refused\n', 3],
  [`printf '%s\\n' "it's quoted" | cat\n`, "it's quoted\n", 0],
  ["printf '%s\\n' 'café'\n\n", 'café\n', 0],
])('INTEG-1 preserves the command, output, and status (%j)', (input, output, status) => {
  const args = [recorder, box.dir, box.path(round), 'sample'];
  const result = Bun.spawnSync(['/bin/sh', '-c', `/bin/sh "$@" <<'EOF'\n${input}EOF`, 'test', ...args]);
  expect(result.exitCode).toBe(status);
  expect(result.stdout).toEqual(Buffer.from(output));
  expect(readFileSync(box.path(`${round}/sample.txt`)).equals(result.stdout)).toBe(true);
  expect(readCommandRecord(box.path(`${round}/sample.record`))).toEqual({
    command: input, exitStatus: status, revision: box.head(), checksum: commandChecksum(result.stdout),
  });
});

test('INTEG-1 uses the caller directory and empty stdin in Bash or sh with no Bun', () => {
  const bins = box.path('bin');
  mkdirSync(bins);
  for (const name of ['sh', 'git', 'mkdir', 'rmdir', 'rm', 'mv', 'cat', 'tee']) {
    const path = Bun.which(name);
    if (!path) throw new Error(`Missing ${name}`);
    symlinkSync(path, join(bins, name));
  }
  const cwd = box.path('command cwd');
  mkdirSync(cwd);
  const input = 'pwd; if read -r line; then exit 4; fi; printf "%s\\n" "$0"';
  const env = { ...process.env, PATH: bins };
  for (const shell of ['sh', 'bash']) {
    if (shell === 'bash') symlinkSync('/bin/bash', join(bins, 'bash'));
    const run = record([shell], input, cwd, env);
    expect(run.exitCode).toBe(0);
    expect(run.stdout.toString()).toBe(`${cwd}\n${shell}\n`);
    expect(readCommandRecord(box.path(`${round}/${shell}.record`))?.command).toBe(input);
  }
});

test('INTEG-1 hashes raw CRLF and UTF-8 in a scratch repository and records the tested HEAD', () => {
  const scratch = box.path('scratch');
  box.git('init', '-q', '--object-format=sha256', scratch);
  box.git('-C', scratch, '-c', 'user.name=Tester', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', 'commit', '--allow-empty', '-qm', 'scratch');
  const config = box.path('global.gitconfig');
  box.write('global.gitconfig', '[core]\n\tautocrlf = true\n');
  const run = record(['raw'], "printf 'café\\r\\nmore\\r\\n'", scratch, { ...process.env, GIT_CONFIG_GLOBAL: config });
  const bytes = readFileSync(box.path(`${round}/raw.txt`));
  expect(run.exitCode).toBe(0);
  expect(bytes).toEqual(Buffer.from('café\r\nmore\r\n'));
  expect(readCommandRecord(box.path(`${round}/raw.record`))).toMatchObject({ revision: box.head(), checksum: commandChecksum(bytes) });
});

test('INTEG-1 refuses invalid and occupied names without executing or altering evidence', () => {
  expect(record(['Used_1.v-2'], "printf 'original\\n'").exitCode).toBe(0);
  box.write(`${round}/output-only.txt`, 'hand-written');
  box.write(`${round}/record-only.record`, 'orphaned');
  const snapshot = () => Object.fromEntries(readdirSync(box.path(round)).map(name => [name, box.read(`${round}/${name}`)]));
  const before = snapshot();
  for (const names of [[], ['name', 'extra'], [''], ['sub/name'], ['white space'], ['.dot'], ['-dash'], ['name.txt'], ['name.record'], ['Used_1.v-2'], ['output-only'], ['record-only']]) {
    expect(record(names, 'printf side-effect > ran').exitCode).not.toBe(0);
    expect(snapshot()).toEqual(before);
    expect(existsSync(box.path('ran'))).toBe(false);
  }
});

test('INTEG-3 both round starters issue a callable recorder from frozen workflow source', () => {
  const frozen = box.path("frozen 'source'");
  cpSync(pack, frozen, { recursive: true, filter: path => !['node_modules', '.git'].includes(basename(path)) });
  const cwd = box.path("tested 'worktree'");
  box.git('worktree', 'add', '--detach', cwd);
  box.gitIn(cwd, 'commit', '--allow-empty', '-qm', 'tested worktree revision');
  const testedHead = box.gitIn(cwd, 'rev-parse', 'HEAD');
  expect(testedHead).not.toBe(box.head());
  const artifacts = box.path("run's evidence");
  for (const [script, input, number] of [
    ['acceptance/scripts/reset-round-evidence.ts', { INPUTS_PREVIOUS_ROUND: '1', INPUTS_ROUNDS: '3' }, 2],
    ['feedback/scripts/prepare-retest.ts', { INPUTS_REVIEW_ROUND: '1' }, 3],
  ] as const) {
    const result = Bun.spawnSync([process.execPath, join(frozen, script)], { cwd, env: { ...process.env, ARTIFACTS_DIR: artifacts, ...input } });
    expect(result.exitCode).toBe(0);
    const setup = JSON.parse(result.stdout.toString());
    expect(setup.round).toBe(number);
    expect(setup.record_command).toContain('record-command.sh');
    const run = Bun.spawnSync(['/bin/sh', '-c', `set -- ${setup.record_command}; printf '%s\n' "$2" "$3"; "$@" proof`], {
      cwd: box.dir, stdin: Buffer.from("printf 'proof\\n'\n"),
    });
    expect(run.exitCode).toBe(0);
    expect(run.stdout.toString()).toBe(`${join(frozen, '.shared/scripts/record-command.sh')}\n${cwd}\nproof\n`);
    const evidence = join(artifacts, 'acceptance-commands', `round-${number}`);
    expect(readFileSync(join(evidence, 'proof.txt'), 'utf8')).toBe('proof\n');
    expect(readCommandRecord(join(evidence, 'proof.record'))?.revision).toBe(testedHead);
  }
});
