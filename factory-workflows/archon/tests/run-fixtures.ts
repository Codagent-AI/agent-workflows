// Runs the workflows' dry-run fixtures. Archon reads .archon/ only at a git repository's root and
// runs exec-code fixtures in a scratch worktree of HEAD, so this commits a copy of the pack to a
// temporary repository and runs Archon there with a throwaway home. Set ARCHON to run an Archon
// other than the one on PATH, such as `bun <archon checkout>/packages/cli/src/cli.ts`.
import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';

const STAGED_PACK = '.archon/workflows/codagent';
const SKIPPED = new Set(['.git', 'node_modules', 'tests']);

function run(command: string[], cwd: string, env: NodeJS.ProcessEnv = process.env): void {
  const [program = '', ...args] = command;
  const result = spawnSync(program, args, { cwd, env, stdio: 'inherit' });
  if (result.status !== 0) {
    throw new Error(`${command.join(' ')} failed`);
  }
}

function commitPack(pack: string, repo: string): void {
  cpSync(pack, join(repo, STAGED_PACK), { recursive: true, filter: source => !SKIPPED.has(basename(source)) });
  cpSync(join(pack, 'tests/data'), join(repo, 'tests/data'), { recursive: true });
  run(['git', 'init', '-q'], repo);
  run(['git', 'add', '-A'], repo);
  run(['git', '-c', 'user.name=fixtures', '-c', 'user.email=fixtures@localhost', 'commit', '-qm', 'fixtures'], repo);
}

function validatePack(archon: string[], pack: string, repo: string, env: NodeJS.ProcessEnv): string {
  const [program = '', ...prefix] = archon;
  const args = [...prefix, 'validate', 'workflows', '--workflow-source', pack];
  const result = spawnSync(program, args, { cwd: repo, env, encoding: 'utf8' });
  const output = result.stdout + result.stderr;
  assert.equal(result.status, 0, result.error?.message ?? output);
  return output;
}

function checkPackagedSource(archon: string[], pack: string, repo: string, env: NodeJS.ProcessEnv): void {
  mkdirSync(repo);
  run(['git', 'init', '-q'], repo);
  const layout = validatePack(archon, pack, repo, env);
  assert.doesNotMatch(layout, /\[manifest_unknown_key\]/);
  console.log('INTEG-1: packaged source validates with no unknown manifest keys');

  const settings = join(repo, '.archon/packs');
  const qualified = 'Codagent-AI.codagent.yaml';
  const legacy = 'codagent.yaml';
  mkdirSync(settings, { recursive: true });
  writeFileSync(join(settings, qualified), 'settings:\n  acceptance_rounds: "5"\n');
  const canonical = validatePack(archon, pack, repo, env);
  assert.doesNotMatch(canonical, /\[pack_settings\]/);
  renameSync(join(settings, qualified), join(settings, legacy));
  const warnings = validatePack(archon, pack, repo, env).split('\n').filter(line => line.includes('[pack_settings]'));
  assert.ok(warnings.some(line => line.includes(qualified) && line.includes(`packs/${legacy}`)), warnings.join('\n'));
  console.log(`INTEG-2: owner-qualified settings validate and the legacy warning names both files\n${warnings[0]}`);
}

interface StopTrace {
  outcome: string;
  completedOutcome: string;
  trace: { nodeId: string; state: string; output?: string }[];
}

function checkTriageStop(archon: string[], repo: string, env: NodeJS.ProcessEnv): void {
  const fixture = join(repo, STAGED_PACK, 'implement-maintenance/fixtures/triage-stop.stubs.yaml');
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
  const pack = dirname(import.meta.dir);
  mkdirSync(home);
  writeFileSync(join(home, 'config.yaml'), 'defaultAssistant: claude\n');
  const archon = (process.env.ARCHON ?? 'archon').split(/\s+/).filter(Boolean);
  const env = { ...process.env, ARCHON_HOME: home, ARCHON_TELEMETRY_DISABLED: '1' };
  if (!process.argv.includes('--packaged-source')) {
    commitPack(pack, repo);
    run([...archon, 'validate', 'workflows'], repo, env);
    run([...archon, 'workflow', 'test', STAGED_PACK], repo, env);
    checkTriageStop(archon, repo, env);
  }
  checkPackagedSource(archon, pack, join(scratch, 'project'), env);
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
