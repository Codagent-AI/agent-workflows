// Runs the workflows' dry-run fixtures. Archon reads .archon/ only at a git repository's root and
// runs exec-code fixtures in a scratch worktree of HEAD, so this commits a copy of the pack to a
// temporary repository and runs Archon there with a throwaway home. Set ARCHON to run an Archon
// other than the one on PATH, such as `bun <archon checkout>/packages/cli/src/cli.ts`.
import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';

const SKIPPED = new Set(['.git', 'node_modules']);

function run(command: string[], cwd: string, env: NodeJS.ProcessEnv = process.env): void {
  const [program = '', ...args] = command;
  const result = spawnSync(program, args, { cwd, env, stdio: 'inherit' });
  if (result.status !== 0) {
    throw new Error(`${command.join(' ')} failed`);
  }
}

function commitPack(pack: string, repo: string): void {
  cpSync(pack, repo, { recursive: true, filter: source => !SKIPPED.has(basename(source)) });
  run(['git', 'init', '-q'], repo);
  run(['git', 'add', '-A'], repo);
  run(['git', '-c', 'user.name=fixtures', '-c', 'user.email=fixtures@localhost', 'commit', '-qm', 'fixtures'], repo);
}

interface StopTrace {
  outcome: string;
  completedOutcome: string;
  trace: { nodeId: string; state: string; output?: string }[];
}

function checkTriageStop(archon: string[], repo: string, env: NodeJS.ProcessEnv): void {
  const fixture = join(repo, '.archon/workflows/codagent/implement-maintenance/fixtures/triage-stop.stubs.yaml');
  const { fixture: { inputs }, 'exec-code': execCode, ...stubs } = Bun.YAML.parse(readFileSync(fixture, 'utf8')) as {
    fixture: { inputs: Record<string, string> };
    'exec-code': boolean;
    'triage__triage-agent': { reason: string };
  };
  const stubFile = join(dirname(repo), 'triage-stop.json');
  writeFileSync(stubFile, JSON.stringify(stubs));
  const [program = '', ...prefix] = archon;
  const args = [...prefix, 'workflow', 'run', 'codagent-implement-maintenance', '--dry-run', '--stubs', stubFile, '--json'];
  if (execCode) args.push('--exec-code');
  for (const [name, value] of Object.entries(inputs)) args.push('--input', `${name}=${value}`);
  const result = spawnSync(program, args, { cwd: repo, env, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  const { outcome, completedOutcome, trace } = JSON.parse(result.stdout) as StopTrace;
  assert.equal(outcome, 'completed');
  assert.equal(completedOutcome, 'needs_attention');
  const end = trace.find(node => node.nodeId === 'end-run');
  assert.equal(end?.state, 'completed');
  assert.deepEqual(JSON.parse(end.output ?? ''), { outcome: 'needs_attention', succeeded: false, reason: `TRIAGE_STOPPED: ${stubs['triage__triage-agent'].reason}` });
  const stopIndex = trace.findIndex(node => node.nodeId === 'triage__check-triage');
  assert.notEqual(stopIndex, -1);
  const required = new Set(['triage__done', 'end-run']);
  const later = trace.slice(stopIndex + 1).filter(node => !required.has(node.nodeId));
  assert.ok(later.length > 0);
  for (const node of later) assert.equal(node.state, 'skipped', node.nodeId);
  console.log(`Triage stop trace: ${later.length} downstream nodes skipped; ${end.output}`);
}

const scratch = mkdtempSync(join(tmpdir(), 'archon-fixtures-'));
try {
  const home = join(scratch, 'home');
  const repo = join(scratch, 'pack');
  mkdirSync(home);
  writeFileSync(join(home, 'config.yaml'), 'defaultAssistant: claude\n');
  commitPack(dirname(import.meta.dir), repo);
  const archon = (process.env.ARCHON ?? 'archon').split(/\s+/).filter(Boolean);
  const env = { ...process.env, ARCHON_HOME: home, ARCHON_TELEMETRY_DISABLED: '1' };
  run([...archon, 'validate', 'workflows'], repo, env);
  run([...archon, 'workflow', 'test', '.archon/workflows/codagent'], repo, env);
  checkTriageStop(archon, repo, env);
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
