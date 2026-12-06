import { rewriteLinks } from '../.archon/workflows/codagent/.shared/lib/archive-links.ts';
import { afterEach, beforeEach, expect, test } from 'bun:test';
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { archiveChange, verifyArchive, recordArchive, archiveMessage, archiveStep } from '../.archon/workflows/codagent/.shared/lib/archive.ts';
import { commitLogs, numberLog } from '../.archon/workflows/codagent/.shared/lib/logs.ts';
import { createSandbox, type Sandbox, scriptPath } from './helpers.ts';
let box: Sandbox;
const active = 'openspec/changes/demo'; const archived = 'openspec/changes/archive/2026-11-16-demo';
const script = scriptPath('finish');
beforeEach(() => {
  box = createSandbox(); box.write(`${active}/proposal.md`, 'approved'); box.write('openspec/specs/widget/spec.md', 'old');
  box.git('add', 'openspec'); box.commit('definition'); box.write('artifacts/keep', 'artifacts');
  const fake = join(box.binDir, 'openspec');
  writeFileSync(fake, `#!${process.execPath}\nimport { renameSync, mkdirSync, writeFileSync } from 'node:fs';\nif (process.argv[2] === 'archive') { mkdirSync('openspec/changes/archive', {recursive:true}); renameSync('${active}', '${archived}'); writeFileSync('openspec/specs/widget/spec.md','new'); }\n`);
  chmodSync(fake, 0o755);
});
afterEach(() => box.dispose());
const input = () => ({ exec: box.exec, dir: box.path('artifacts'), name: 'demo' });
function run(op: string, extra = {}) {
  return spawnSync(process.execPath, [script], { cwd: box.dir, encoding: 'utf8', env: { ...process.env, PATH: `${box.binDir}:${process.env.PATH}`, ARTIFACTS_DIR: box.path('artifacts'), INPUTS_OP: op, INPUTS_CHANGE_NAME: 'demo', ...extra } });
}
// Direct module calls use the same fake through an explicit executable path.
function archive() {
  const original = box.exec;
  return archiveChange({ ...input(), exec: (program, args, opts) => original(program === 'openspec' ? join(box.binDir, program) : program, args, opts) });
}
test('INT-008 archive scripts commit exact paths and preserve unrelated staged and unstaged bytes', () => {
  box.write('file.txt', 'staged'); box.git('add', 'file.txt'); box.write('file.txt', 'unstaged');
  const staged = box.git('diff', '--cached'); const unstaged = box.git('diff');
  const result = run('archive-change'); expect(result.status).toBe(0); expect(JSON.parse(result.stdout).ok).toBe(true);
  expect(box.read('openspec/specs/widget/spec.md')).toBe('new'); expect(box.exists(active)).toBe(false);
  expect(box.git('diff', '--cached')).toBe(staged); expect(box.git('diff')).toBe(unstaged);
  expect(verifyArchive(input()).ok).toBe(true);
  expect(box.git('show', '--format=', '--name-only', '--no-renames', 'HEAD').split('\n').sort()).toEqual([`${active}/proposal.md`,`${archived}/proposal.md`,'openspec/specs/widget/spec.md'].sort());
  expect(box.git('log', '-1', '--format=%s')).toBe(archiveMessage('demo'));
  const recorded = run('record-archive'); expect(JSON.parse(recorded.stdout).change_folder).toBe(archived);
  expect(JSON.parse(box.read('artifacts/step-results.json')).archive.ok).toBe(true);
});
test('INT-008 already archived folder is reused without openspec', () => {
  expect(archive().ok).toBe(true); const head = box.head();
  box.fake('openspec', []); expect(archiveChange(input()).ok).toBe(true); expect(box.calls('openspec')).toEqual([]); expect(box.head()).toBe(head);
});
test.each(['none', 'two'])('INT-008 missing or doubled archive %s fails naming folders', kind => {
  box.git('rm', '-r', active); box.commit('removed');
  if (kind === 'two') for (const date of ['2026-11-15','2026-11-16']) box.write(`openspec/changes/archive/${date}-demo/proposal.md`, 'archive');
  box.fake('openspec', [{ args: [], responses: [{ stdout: '' }] }]);
  const result = archiveChange(input()); expect(result.ok).toBe(false); expect(result.problems).toContain('archive folder');
});
test('INT-008 failed validation records active folder and retains other work', () => {
  box.fake('openspec', [{ args: ['validate'], responses: [{ status: 1, stderr: 'delta conflict' }] }]);
  box.write('file.txt', 'keep'); const result = archiveChange(input()); expect(result.problems).toContain('delta conflict');
  expect(recordArchive(input()).change_folder).toBe(active); expect(box.read('file.txt')).toBe('keep');
  expect(JSON.parse(box.read('artifacts/step-results.json')).archive.ok).toBe(false);
});
test('INT-008 rejected commit keeps moved archive and commit repair can verify it', () => {
  const hooks = box.path('hooks'); box.write('hooks/commit-msg', '#!/bin/sh\necho rejected >&2\nexit 1\n'); chmodSync(join(hooks,'commit-msg'), 0o755); box.git('config','core.hooksPath',hooks);
  archive(); expect(verifyArchive(input()).ok).toBe(false); expect(verifyArchive(input()).problems).toContain('rejected'); expect(recordArchive(input()).change_folder).toBe(archived);
  box.git('config','core.hooksPath','/dev/null'); box.git('add','-A','--','openspec'); box.commit(archiveMessage('demo'),'--only','--','openspec');
  expect(verifyArchive(input()).ok).toBe(true);
});
test('INT-008 verification rejects unrelated commits or altered earlier work', () => {
  archive(); box.commitFix(); expect(verifyArchive(input()).problems).toContain('archive paths');
});
test('INT-009 numbered logs commit only logs; empty logs and ticket messages', () => {
  box.write('artifacts/decision-log.md', '## Choice\nQuestion: API?\nDecision: preserve it.\n');
  box.write('file.txt','unrelated staged');box.git('add','file.txt');
  const result = run('commit-logs');expect(JSON.parse(result.stdout).ok).toBe(true);
  expect(box.read(`${active}/decision-log.md`)).toContain('## DECIDE-1: Choice');expect(box.read(`${active}/dispute-log.md`)).toBe('No entries.\n');
  expect(box.git('show','--format=','--name-only','HEAD').split('\n').sort()).toEqual([`${active}/decision-log.md`,`${active}/dispute-log.md`]);
  expect(box.git('diff','--cached','--name-only')).toBe('file.txt');
  expect(numberLog('## DP-01: First\ntext\n## Next\nmore','DISPUTE')).toContain('## DISPUTE-2: Next');
  expect(archiveMessage('abc-123-demo')).toBe('ABC-123: Archive change');
});
test('INT-009 rejected log commit reports failure for archive fallback', () => {
  box.write('hooks/commit-msg','#!/bin/sh\nexit 1\n');chmodSync(box.path('hooks/commit-msg'),0o755);box.git('config','core.hooksPath',box.path('hooks'));
  expect(commitLogs(box.exec,box.path('artifacts'),'demo').ok).toBe(false);
  expect(JSON.parse(box.read('artifacts/step-results.json')).logs.remaining).toContain('archive commit');
  box.git('config','core.hooksPath','/dev/null'); expect(archive().ok).toBe(true);
  expect(box.git('show',`HEAD:${archived}/decision-log.md`)).toBe('No entries.');
});
test('INT-008 unrelated preexisting main-spec edits remain outside owned delta', () => {
  box.write('openspec/specs/other/spec.md','baseline');box.git('add','openspec/specs/other/spec.md');box.commit('other spec');
  box.write('openspec/specs/other/spec.md','staged other');box.git('add','openspec/specs/other/spec.md');box.write('openspec/specs/other/spec.md','unstaged other');
  const before=box.git('diff','--cached');const unstaged=box.git('diff');expect(archive().ok).toBe(true);
  expect(box.git('diff','--cached')).toBe(before);expect(box.git('diff')).toBe(unstaged);expect(verifyArchive(input()).ok).toBe(true);
  expect(box.git('show','--format=','--name-only','HEAD')).not.toContain('other/spec.md');
});
function localSpecArchive(): { path: string; base: string } {
  const path='openspec/specs/widget/spec.md';
  const base=`${Array.from({length:45},(_,i)=>`line ${i}`).join('\n')}\n`;
  box.write(path,base);box.commit('spec baseline',path);
  const staged=base.replace('line 30\n','user staged\n');box.write(path,staged);box.git('add',path);
  box.write(path,staged.replace('line 40\n','user unstaged\n'));
  const fake=join(box.binDir,'openspec');
  writeFileSync(fake,`#!${process.execPath}\nimport{renameSync,mkdirSync,readFileSync,writeFileSync}from'node:fs';if(process.argv[2]==='archive'){mkdirSync('openspec/changes/archive',{recursive:true});renameSync('${active}','${archived}');writeFileSync('${path}',readFileSync('${path}','utf8').replace('line 0\\n','archived requirement\\n'));}`);chmodSync(fake,0o755);
  return {path,base};
}
test('INT-008 staged and unstaged edits in the archived spec survive without entering its commit',()=>{
  const {path,base}=localSpecArchive();
  expect(archive().ok).toBe(true);
  expect(box.git('show',`HEAD:${path}`)).toBe(base.replace('line 0\n','archived requirement\n').trimEnd());
  expect(box.git('show',`:${path}`)).toContain('user staged');expect(box.git('show',`:${path}`)).not.toContain('user unstaged');
  expect(box.read(path)).toContain('user unstaged');expect(box.read(path)).toContain('archived requirement');
  expect(verifyArchive(input()).ok).toBe(true);
  box.write(path,box.read(path).replace('user unstaged','tampered'));expect(verifyArchive(input()).problems).toContain('restored staged or unstaged');
});
test.each(['demo','abc-123-demo'])('INT-009 log commit message is exact for %s',name=>{
  box.write(`openspec/changes/${name}/proposal.md`,'proposal');
  expect(commitLogs(box.exec,box.path('artifacts'),name).ok).toBe(true);
  expect(box.git('log','-1','--format=%s')).toBe(name==='demo'?'[logs] chore: add the decision and dispute logs for demo':'ABC-123: Add decision and dispute logs');
});
test('INT-008 same-file local layers survive archive commit rejection and repair',()=>{
  const {path}=localSpecArchive();
  box.write('hooks/commit-msg','#!/bin/sh\necho rejected >&2\nexit 1\n');chmodSync(box.path('hooks/commit-msg'),0o755);box.git('config','core.hooksPath',box.path('hooks'));
  archive();expect(verifyArchive(input()).ok).toBe(false);
  box.git('config','core.hooksPath','/dev/null');box.commit(archiveMessage('demo'),'--only','--',active,archived,path);
  expect(verifyArchive(input()).ok).toBe(true);expect(box.git('show',`HEAD:${path}`)).not.toContain('user staged');expect(box.git('show',`:${path}`)).toContain('user staged');expect(box.read(path)).toContain('user unstaged');
});
test('INT-008 failed validation restores suspended local spec patches at final recording',()=>{
  const path='openspec/specs/widget/spec.md';box.write(path,'old\nstaged\n');box.git('add',path);box.write(path,'old\nstaged\nunstaged\n');
  const index=box.git('diff','--cached');const worktree=box.git('diff');
  box.fake('openspec',[{args:['validate'],responses:[{status:1,stderr:'validation failed'}]}]);
  expect(archiveChange(input()).ok).toBe(false);recordArchive(input());
  expect(box.git('diff','--cached')).toBe(index);expect(box.git('diff')).toBe(worktree);expect(JSON.parse(box.read('artifacts/step-results.json')).archive.ok).toBe(false);
});
test('INT-008 conflicting spec restoration fails verification and retains original patches',()=>{
  const path='openspec/specs/widget/spec.md';box.write(path,'local change');box.git('add',path);
  archive();recordArchive(input());
  expect(JSON.parse(box.read('artifacts/step-results.json')).archive.ok).toBe(false);
  const local=JSON.parse(box.read('artifacts/archive/local-specs.json'));
  expect(local.staged).toContain('local change');expect(local.error).toContain('original patches retained');expect(box.git('show',`HEAD:${path}`)).toBe('new');
  const pending = box.read('artifacts/archive/local-specs.json');
  const retry = archiveChange({ ...input(), round: 2 });
  expect(retry.ok).toBe(false);
  expect(retry.problems).toContain('original patches retained');
  expect(box.read('artifacts/archive/local-specs.json')).toBe(pending);
  expect(recordArchive(input()).change_folder).toBe(archived);
  expect(JSON.parse(box.read('artifacts/step-results.json')).archive.ok).toBe(false);
});

function rejectArchiveCommit() {
  const hooks = box.path('hooks');
  box.write('hooks/commit-msg', '#!/bin/sh\nexit 1\n');
  chmodSync(join(hooks, 'commit-msg'), 0o755);
  box.git('config', 'core.hooksPath', hooks);
}

test('INT-012 retries a failed archive from the round head and preserves its earlier attempt', () => {
  rejectArchiveCommit();
  expect(archive().ok).toBe(true);
  expect(recordArchive(input()).change_folder).toBe(archived);
  expect(verifyArchive(input()).ok).toBe(false);
  const prior = box.read('artifacts/archive/state.json');
  box.git('config', 'core.hooksPath', '/dev/null');
  box.write('file.txt', 'unrelated feedback\n');
  const head = box.commit('feedback', 'file.txt');
  const retried = run('archive-change', { INPUTS_ROUND: '2' });
  expect(retried.status).toBe(0);
  expect(JSON.parse(retried.stdout).ok).toBe(true);
  expect(JSON.parse(box.read('artifacts/archive/state.json')).start).toBe(head);
  expect(box.read('artifacts/archive/attempt-1/state.json')).toBe(prior);
  expect(box.exists('artifacts/archive/attempt-1/before.json')).toBe(true);
  expect(box.exists('artifacts/archive/attempt-1/specs-before.json')).toBe(true);
  expect(verifyArchive(input())).toEqual({ ok: true, problems: '' });
});

test('INT-012 the retried archive reads the edited delta at the new head', () => {
  box.fake('openspec', [{ args: ['validate'], responses: [{ status: 1, stderr: 'delta conflict' }] }]);
  expect(archiveChange(input()).ok).toBe(false);
  box.write(`${active}/specs/widget/spec.md`, 'targeted spec edit');
  box.git('add', active);
  const head = box.commit('edit the delta');
  const fake = join(box.binDir, 'openspec');
  writeFileSync(fake, `#!${process.execPath}\nimport { readFileSync, renameSync, mkdirSync, writeFileSync } from 'node:fs';\nif (process.argv[2] === 'archive') { const delta = readFileSync('${active}/specs/widget/spec.md','utf8'); mkdirSync('openspec/changes/archive',{recursive:true}); renameSync('${active}','${archived}'); writeFileSync('openspec/specs/widget/spec.md', delta); }\n`);
  chmodSync(fake, 0o755);
  expect(JSON.parse(run('archive-change', { INPUTS_ROUND: '2' }).stdout).ok).toBe(true);
  expect(box.git('show', 'HEAD:openspec/specs/widget/spec.md')).toBe('targeted spec edit');
  expect(JSON.parse(box.read('artifacts/archive/state.json')).start).toBe(head);
  expect(verifyArchive(input()).ok).toBe(true);
});


test.each(['staged', 'unstaged'])('archive retry refuses later %s edits to a previously owned spec without changing either layer', layer => {
  const path = 'openspec/specs/widget/spec.md';
  rejectArchiveCommit();
  expect(archive().ok).toBe(true);
  expect(verifyArchive(input()).ok).toBe(false);
  box.git('config', 'core.hooksPath', '/dev/null');
  const head = box.head();
  box.write(path, 'new\nLater edit\n');
  if (layer === 'staged') box.git('add', path);
  const index = box.git('diff', '--cached');
  const worktree = box.git('diff');
  const result = archiveChange({ ...input(), round: 2 });
  expect(result.ok).toBe(false);
  expect(result.problems).toContain('Cannot separate later staged or unstaged changes');
  expect(box.head()).toBe(head);
  expect(box.git('diff', '--cached')).toBe(index);
  expect(box.git('diff')).toBe(worktree);
});

function archiveWithoutDelta(round = 1) {
  const change = input();
  return archiveStep({
    ...change, round,
    exec(program, args, options) {
      if (program !== 'openspec') return change.exec(program, args, options);
      if (args[0] === 'archive') {
        mkdirSync('openspec/changes/archive', { recursive: true });
        box.git('mv', active, archived);
      }
      return { status: 0, stdout: '', stderr: '' };
    },
  });
}

test.each([false, true])('maintenance archives with specs present %p and only archive paths committed', withSpecs => {
  if (!withSpecs) box.git('rm', '-r', 'openspec/specs');
  box.write(`${active}/.openspec.yaml`, 'schema: spec-driven\nskip_specs: true\n');
  box.git('add', 'openspec');
  const before = box.commit('maintenance definition');
  expect(archiveWithoutDelta().ok).toBe(true);
  expect(verifyArchive(input())).toEqual({ ok: true, problems: '' });
  expect(box.exists(active)).toBe(false);
  expect(box.exists(archived)).toBe(true);
  expect(box.exists('openspec/specs')).toBe(withSpecs);
  expect(box.git('diff', before, 'HEAD', '--', 'openspec/specs')).toBe('');
  expect(box.git('diff', '--name-only', '--no-renames', before, 'HEAD').split('\n').sort()).toEqual(
    [`${active}/proposal.md`, `${active}/.openspec.yaml`, `${archived}/proposal.md`, `${archived}/.openspec.yaml`].sort()
  );
});

test('maintenance archive failure is retained for the report and skips delta repair', () => {
  box.write(`${active}/.openspec.yaml`, 'skip_specs: true\n');
  box.fake('openspec', [{ args: ['validate'], responses: [{ status: 1, stderr: 'validation unavailable' }] }]);
  expect(archiveStep(input())).toEqual({ ok: false, problems: 'ARCHIVE_WITHOUT_DELTA_FAILED' });
  expect(recordArchive(input()).change_folder).toBe(active);
  expect(JSON.parse(box.read('artifacts/step-results.json')).archive).toMatchObject({
    ok: false, problems: expect.stringContaining('validation unavailable'),
  });
  expect(box.calls('openspec').map(call => call.args[0])).toEqual(['validate']);
});

test('maintenance archive records a later-round error before archive state is saved', () => {
  box.write(`${active}/.openspec.yaml`, 'skip_specs: true\n');
  const change = input();
  const result = archiveStep({
    ...change,
    round: 2,
    exec(program, args, options) {
      if (program === 'git' && args[0] === 'rev-parse') {
        return { status: 1, stdout: '', stderr: 'cannot read round head' };
      }
      return change.exec(program, args, options);
    },
  });
  expect(result).toEqual({ ok: false, problems: 'ARCHIVE_WITHOUT_DELTA_FAILED' });
  expect(box.exists('artifacts/archive/state.json')).toBe(false);
  expect(recordArchive(input()).change_folder).toBe(active);
  expect(JSON.parse(box.read('artifacts/step-results.json')).archive).toMatchObject({
    ok: false, problems: expect.stringContaining('cannot read round head'),
  });
});

test('maintenance archive records a successful retry after a no-delta failure', () => {
  box.write(`${active}/.openspec.yaml`, 'skip_specs: true\n');
  box.git('add', `${active}/.openspec.yaml`);
  box.commit('maintenance definition');
  box.fake('openspec', [{ args: ['validate'], responses: [{ status: 1, stderr: 'validation unavailable' }] }]);
  expect(archiveStep(input()).ok).toBe(false);
  expect(recordArchive(input()).change_folder).toBe(active);

  expect(archiveWithoutDelta(2).ok).toBe(true);
  expect(recordArchive(input()).change_folder).toBe(archived);
  expect(JSON.parse(box.read('artifacts/step-results.json')).archive).toEqual({
    ok: true, problems: '', remaining: '',
  });
});

function linkedDefinition() {
  const link = '[manual](../../../file.txt#L1)';
  const nested = '[manual]: ../../../../../file.txt#L1';
  const other = [
    '[internal](./design.md)', '[root](/file.txt)', '[url](https://example.com/file.txt)',
    '[fragment](#heading)', '`[example](../../../file.txt)`',
    '~~~md', '[example](../../../file.txt)', '~~~~',
  ].join('\n');
  const proposal = `${link}\n${other}\n[broken](../../../missing.md#anchor)\n`;
  box.write(`${active}/proposal.md`, proposal);
  box.write(`${active}/specs/widget/spec.md`, nested);
  box.git('add', active);
  box.commit('definition links');
  return { proposal, nested };
}

test('INTEG-8 archive rebases links once, including nested references and broken targets', () => {
  const { proposal, nested } = linkedDefinition();
  expect(archive().ok).toBe(true);
  expect(verifyArchive(input()).ok).toBe(true);
  const rewritten = proposal.replace('[manual](../../../', '[manual](../../../../').replace('[broken](../../../', '[broken](../../../../');
  expect(box.read(`${archived}/proposal.md`)).toBe(rewritten);
  expect(box.read(`${archived}/specs/widget/spec.md`)).toBe(nested.replace('../../../../../', '../../../../../../'));
  expect(box.git('show', `HEAD:${archived}/proposal.md`)).toBe(rewritten.trimEnd());
  expect(archive().ok).toBe(true);
  expect(box.read(`${archived}/proposal.md`)).toBe(rewritten);
});

test.each([true, false])('INTEG-8 archive retry after rejected commit preserves link rewrite state (read-only %s)', readonly => {
  const { proposal, nested } = linkedDefinition();
  if (readonly) chmodSync(box.path(`${active}/specs/widget/spec.md`), 0o444);
  rejectArchiveCommit();
  expect(archive().ok).toBe(true);
  expect(verifyArchive(input()).ok).toBe(false);
  const before = box.read(`${archived}/proposal.md`);
  const state = JSON.parse(box.read('artifacts/archive/state.json'));
  if (readonly) {
    expect(before).toBe(proposal);
    expect(box.read(`${archived}/specs/widget/spec.md`)).toBe(nested);
    expect(state.link_problem).toContain('specs/widget/spec.md');
  } else expect(before).toContain('[manual](../../../../file.txt#L1)');
  box.git('config', 'core.hooksPath', '/dev/null');
  expect(archiveChange({ ...input(), round: 2 }).ok).toBe(true);
  expect(verifyArchive(input()).ok).toBe(true);
  expect(box.read(`${archived}/proposal.md`)).toBe(before);
  expect(JSON.parse(box.read('artifacts/archive/state.json')).link_problem).toBe(state.link_problem);
});

test('INTEG-8 protects indented code and rebases nested and multiline links between unmatched backticks', () => {
  const untouched = [
    '    [indented](../../../file.txt)',
    '\t[tabbed](../../../file.txt)',
    '',
    '~~~md',
    '[fenced](../../../file.txt)',
    '~~~',
  ].join('\n');
  const before = [
    untouched, '', 'An unmatched ` earlier.', '',
    '[multiline', 'label](../../../file.txt#L1)',
    '[nested [label]](../../../missing.md#anchor)',
    '', 'Another unmatched ` later.', '',
  ].join('\n');
  box.write(`${active}/proposal.md`, before);
  box.git('add', active);
  box.commit('markdown link forms');
  expect(archive().ok).toBe(true);
  expect(verifyArchive(input()).ok).toBe(true);
  const want = before.replace('label](../../../file.txt#L1)', 'label](../../../../file.txt#L1)')
    .replace('[nested [label]](../../../', '[nested [label]](../../../../');
  expect(box.read(`${archived}/proposal.md`)).toBe(want);
});


test('archive keeps quoted and list code intact and rebases surrounding links', () => {
  const source = [
    '> [Outside quote code](../../../file.txt)',
    '> ~~~md',
    '> [Quoted example](../../../file.txt)',
    '> > [Literal greater-than in code](../../../file.txt)',
    '> ~~~',
    '> [After quote code](../../../file.txt)',
    '',
    '- A list item',
    '',
    '    [Continued paragraph](../../../file.txt)',
    '',
    '  ~~~md',
    '  - [List example](../../../file.txt)',
    '  ~~~',
    '',
    '[After the list](../../../file.txt)',
  ].join('\n');
  box.write(`${active}/proposal.md`, source);
  box.commit('container links', `${active}/proposal.md`);
  expect(archive().ok).toBe(true);
  expect(verifyArchive(input()).ok).toBe(true);
  const expected = source.replace(/(Outside quote code|After quote code|Continued paragraph|After the list)\]\(\.\.\/\.\.\/\.\.\//g,
    '$1](../../../../');
  expect(box.read(`${archived}/proposal.md`)).toBe(expected);
});

test.each([['- ', ''], ['> ', ''], ['> - ', ''], ['> - ', '> ']])('archive rebases links on lazy continuation lines (%j to %j)', (prefix, continuation) => {
  const path = `${archived}/proposal.md`;
  const label = `${prefix}See [the\n${continuation}file]`;
  box.write(path, `${label}(../../../file.txt#L1).\n`);
  expect(rewriteLinks(active, archived)).toBeUndefined();
  expect(box.read(path)).toBe(`${label}(../../../../file.txt#L1).\n`);
});

test('archive does not join a link label across sibling list items', () => {
  const path = `${archived}/proposal.md`;
  const source = '- See [the\n- file](../../../file.txt#L1).\n';
  box.write(path, source);
  expect(rewriteLinks(active, archived)).toBeUndefined();
  expect(box.read(path)).toBe(source);
});

test.each(['- - -', '* * *'])('archive preserves code after the thematic break %j', rule => {
  const path = `${archived}/proposal.md`;
  const code = '    [code](../../../file.txt)';
  box.write(path, `${rule}\n\n${code}\n\n[link](../../../file.txt)\n`);
  expect(rewriteLinks(active, archived)).toBeUndefined();
  expect(box.read(path)).toBe(`${rule}\n\n${code}\n\n[link](../../../../file.txt)\n`);
});

test('INTEG-8 archive protects indented code immediately after a quoted heading', () => {
  const before = [
    '> ## Example', '    [code](../../file.txt)', '',
    '> ## [Heading link](../../file.txt)', '    [more code](../../file.txt)', '',
    '[outside](../../file.txt)', '',
  ].join('\n');
  box.write(`${active}/proposal.md`, before);
  box.commit('quoted headings before code', `${active}/proposal.md`);
  expect(archive().ok).toBe(true);
  expect(verifyArchive(input()).ok).toBe(true);
  const want = before.replace(/\[(Heading link|outside)\]\(\.\.\/\.\.\//g, '[$1](../../../');
  expect(box.read(`${archived}/proposal.md`)).toBe(want);
});

test.each([
  ['paragraph continuation', 'See [the\n2. file](../../../file.txt)', 'See [the\n2. file](../../../../file.txt)'],
  ['ordered sibling items', '1. See [the\n2. file](../../../file.txt)', '1. See [the\n2. file](../../../file.txt)'],
  ['ordered sibling after a nested list', '1. one\n   - detail\n2. [m]: ../../../file.txt', '1. one\n   - detail\n2. [m]: ../../../../file.txt'],
  ['unmatched code spans in different list items', '1. one\n   - detail `\n2. [m](../../../file.txt) `', '1. one\n   - detail `\n2. [m](../../../../file.txt) `'],
  ['a different number delimiter in a lazy list line', '1. See [the\n2) file](../../../file.txt)', '1. See [the\n2) file](../../../../file.txt)'],
  ['zero-padded first marker', 'See [the\n01. file](../../../file.txt)', 'See [the\n01. file](../../../file.txt)'],
  ['a list reference', '> - [manual]: ../../../file.txt\n>\n>   [manual]', '> - [manual]: ../../../../file.txt\n>\n>   [manual]'],
  ['query and fragment', '[manual](../../../file.txt?next=/../other#topic)', '[manual](../../../../file.txt?next=/../other#topic)'],
  ['query only and in-folder links', '[here](?x=/../x) [design](./design.md?x=/../x)', '[here](?x=/../x) [design](./design.md?x=/../x)'],
  ['entities', '[manual](&#46;&#46;/&period;&period;/&#x2e;&#x2E;/file.txt&num;topic)', '[manual](../../../../file.txt&num;topic)'],
  ['escaped punctuation', '[manual](../../../a\\(b\\).txt#topic)', '[manual](../../../../a\\(b\\).txt#topic)'],
  ['escaped bracket in angle destination', '[manual](<../../../a\\>b.txt>)', '[manual](<../../../../a%3Eb.txt>)'],
  ['encoded root and scheme', '[root](&sol;file) [url](https&colon;//example.com)', '[root](&sol;file) [url](https&colon;//example.com)'],
  ['invalid backtick fences', '```example``` [manual](../../../file.txt)\n[after](../../../file.txt)', '```example``` [manual](../../../../file.txt)\n[after](../../../../file.txt)'],
  ['setext heading before code', '[heading](../../../file.txt)\n=======\n    [code](../../../file.txt)', '[heading](../../../../file.txt)\n=======\n    [code](../../../file.txt)'],
  ['unfinished links and valid titles', '[unfinished](../../../file.txt\n\n[valid](../../../file.txt "title")', '[unfinished](../../../file.txt\n\n[valid](../../../../file.txt "title")'],
  ['invalid trailing title text', '[not a link](../../../file.txt trailing)', '[not a link](../../../file.txt trailing)'],
  ['quoted title on the next line', '> [f](../../../file.txt\n> "title")', '> [f](../../../../file.txt\n> "title")'],
  ['quoted closing parenthesis on the next line', '> [f](../../../file.txt\n> )', '> [f](../../../../file.txt\n> )'],
  ['destination and title across nested quote lines', '> > [f](\n> > ../../../file.txt\n> > "title")', '> > [f](\n> > ../../../../file.txt\n> > "title")'],
  ['linked image', '[![diagram](../../../diagram.svg)](../../../design.md)', '[![diagram](../../../../diagram.svg)](../../../../design.md)'],
  ['inner link', '[outer [inner](../../../file.txt)](../../../not-a-link)', '[outer [inner](../../../../file.txt)](../../../not-a-link)'],
])('archive preserves Markdown destinations for %s', (_, before, expected) => {
  const path = `${archived}/proposal.md`;
  box.write(path, before);
  expect(rewriteLinks(active, archived)).toBeUndefined();
  expect(box.read(path)).toBe(expected);
});

test('archive reports individual rollback errors and restores the other documents', () => {
  const original = '[outside](../../../file.txt)\n';
  const files = ['a.md', 'b.md', 'c.md'];
  for (const file of files) box.write(`${archived}/${file}`, original);
  const attempted: string[] = [];
  const issue = rewriteLinks(active, archived, (path, content) => {
    if (content !== original) {
      if (attempted.push(String(path)) === 3) throw new Error('rewrite access refused');
    } else if (path === attempted[0]) throw new Error('rollback access refused');
    writeFileSync(path, content);
  });
  expect(issue).toContain('rewrite access refused');
  expect(issue).toContain(`Could not restore ${attempted[0]}: Error: rollback access refused`);
  expect(box.read(attempted[1])).toBe(original);
});
