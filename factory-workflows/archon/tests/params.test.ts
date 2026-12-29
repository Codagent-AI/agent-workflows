import { describe, expect, test } from 'bun:test';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import {
  acceptanceRoundsProblems,
  booleanProblems,
  changeDir,
  changeNameProblems,
  inputProblems,
  nonEmptyProblems,
  validationInstruction,
} from '../.shared/lib/params.ts';
import { outputSchema, type PackNode, packNode, packNodes, resumedSession } from './helpers.ts';

describe('changeNameProblems (validate-change-name.sh)', () => {
  test.each(['demo', 'a', '0demo', 'plateng-1949-promote-to-eod', 'a-b-c', 'x1'])('accepts %s', name => {
    expect(changeNameProblems(name)).toEqual([]);
  });

  test.each(['', '-leading', 'Upper', 'under_score', 'has space', 'dot.name', 'slash/name', '../escape', 'trailing\n'])(
    'rejects %p',
    name => {
      const problems = changeNameProblems(name);
      expect(problems).toHaveLength(1);
      expect(problems[0]).toContain('change_name must use lowercase letters, digits, and hyphens');
    }
  );
});

describe('booleanProblems (validate-boolean-param.sh)', () => {
  test('accepts true and false', () => {
    expect(booleanProblems('skip_validator', 'true')).toEqual([]);
    expect(booleanProblems('skip_validator', 'false')).toEqual([]);
  });

  test.each(['', 'TRUE', 'yes', '1', ' true', 'false '])('rejects %p and names the parameter', value => {
    const problems = booleanProblems('skip_validator', value);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('skip_validator must be true or false');
  });
});

describe('nonEmptyProblems (TestValidateNonemptyParam)', () => {
  // [name, value, empty]
  const rows: [string, string, boolean][] = [
    ['empty', '', true],
    ['spaces', '   ', true],
    ['newline tab cr', '\n\t\r', true],
    ['text', 'Fix defects.', false],
    ['quotes and backslash', 'text "quoted" \\ text', false],
    ['leading quote', '"text', false],
    ['multiline', 'line\nline', false],
    ['value substring', '"value":""', false],
    ['form feed', '\f', true],
    ['vertical tab', '\u000b', true],
    ['all ascii whitespace', ' \t\n\u000b\f\r', true],
    ['literal form feed', '\\f', false],
    ['literal vertical tab', '\\u000b', false],
    ['backslash pair', '\\\\', false],
    ['lone backslash', '\\', false],
    ['nul', '\x00', false],
    ['nul with whitespace', ' \x00\t\n', false],
    ['nbsp', '\u00a0', false],
    ['line separator', '\u2028', false],
  ];
  test.each(rows)('%s', (_name, value, empty) => {
    const problems = nonEmptyProblems('acceptance_fix_scope', value);
    if (empty) expect(problems).toEqual(['acceptance_fix_scope must not be empty']);
    else expect(problems).toEqual([]);
  });
});

describe('acceptanceRoundsProblems', () => {
  test.each(['1', '3', '10'])('accepts %s', value => {
    expect(acceptanceRoundsProblems(value, 10)).toEqual([]);
  });

  test('the ceiling is the one given', () => {
    expect(acceptanceRoundsProblems('4', 3)).toHaveLength(1);
    expect(acceptanceRoundsProblems('3', 3)).toEqual([]);
  });

  test.each(['0', '11', '', '-1', '1.5', 'three', ' 3', '3 ', '1e1'])('rejects %p', value => {
    const problems = acceptanceRoundsProblems(value, 10);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('from 1 to 10');
  });
});

describe('fixed OpenSpec values', () => {
  test('folder and validation sentence name the change', () => {
    expect(changeDir('demo')).toBe('openspec/changes/demo');
    expect(validationInstruction('demo')).toBe('When an approved artifact changed, run `openspec validate --type change "demo"`.');
  });
});

describe('inputProblems', () => {
  const valid = { changeName: 'demo', acceptanceRounds: '3', maxRounds: 10, acceptanceFixScope: 'resolve everything', reviewStrategy: 'builtin', stopAfter: 'finish' };

  test('accepts valid inputs with either strategy', () => {
    expect(inputProblems(valid)).toEqual([]);
    expect(inputProblems({ ...valid, reviewStrategy: 'none' })).toEqual([]);
  });

  test('accepts either stop_after value', () => {
    expect(inputProblems({ ...valid, stopAfter: 'acceptance' })).toEqual([]);
  });

  test.each([
    ['reviewStrategy', 'review_strategy'],
    ['stopAfter', 'stop_after'],
  ] as const)('refuses an invalid %s on its own', (key, input) => {
    const problems = inputProblems({ ...valid, [key]: 'invalid' });
    expect(problems).toEqual([expect.stringContaining(input)]);
  });

  test('review_page rejects non-boolean input and accepts either boolean string', () => {
    expect(inputProblems({ ...valid, reviewPage: 'maybe' })).toEqual(['review_page must be true or false']);
    for (const reviewPage of ['true', 'false']) expect(inputProblems({ ...valid, reviewPage })).toEqual([]);
  });

  test('reports every problem at once', () => {
    const problems = inputProblems({ ...valid, changeName: 'Demo', acceptanceRounds: '0', acceptanceFixScope: ' ', reviewStrategy: 'bad', stopAfter: 'archive' });
    expect(problems).toHaveLength(5);
    for (const name of ['change_name', 'acceptance_rounds', 'acceptance_fix_scope', 'review_strategy', 'stop_after']) expect(problems.join('\n')).toContain(name);
  });
});

// The loader reads only a node's own script for INPUTS_* names, not the modules it imports,
// so a misspelt `strict:` would load cleanly. This is the check that catches it.
describe('check script bindings', () => {
  const pack = join(import.meta.dir, '..');
  const workflows = readdirSync(pack)
    .filter(name => !name.startsWith('.') && existsSync(join(pack, name, `${name}.yaml`)));
  const checkScripts = (workflow: string): Set<string> => {
    // A script is the block's own or one several blocks share.
    const dirs = [join(pack, workflow, 'scripts'), join(pack, '.shared', 'scripts')].filter(dir => existsSync(dir));
    const names = dirs.flatMap(dir => readdirSync(dir).filter(file => /runCheck\(/.test(readFileSync(join(dir, file), 'utf8'))));
    return new Set(names.map(file => file.replace(/\.ts$/, '')));
  };
  interface Node {
    id: string;
    script?: string;
    with?: Record<string, unknown>;
    loop_group?: { nodes: Node[] };
  }
  const flatten = (nodes: Node[]): Node[] => nodes.flatMap(node => [node, ...flatten(node.loop_group?.nodes ?? [])]);

  test.each(workflows)('%s binds strict, blocked and reason on every check node', workflow => {
    const scripts = checkScripts(workflow);
    const parsed = Bun.YAML.parse(readFileSync(join(pack, workflow, `${workflow}.yaml`), 'utf8')) as { nodes: Node[] };
    const missing = flatten(parsed.nodes)
      .filter(node => node.script !== undefined && scripts.has(node.script))
      .flatMap(node => ['strict', 'blocked', 'reason'].filter(name => !(name in (node.with ?? {}))).map(name => `${node.id}: ${name}`));
    expect(missing).toEqual([]);
  });
});

// Timing values live in the YAML, next to the loop or timeout they depend on, and reach the
// scripts through bindings. These tests fail when the two drift apart.
describe('timing bindings', () => {
  const nodes = packNodes();

  test('max_rounds is the implement acceptance loop ceiling', () => {
    const ceiling = packNode(nodes, 'acceptance-rounds').node.loop_group?.max_iterations;
    expect(ceiling).toBeGreaterThan(0);
    expect(packNode(nodes, 'validate-inputs').node.with?.max_rounds).toBe(ceiling);
    expect(packNode(packNodes('implement-maintenance'), 'validate-target').node.with?.max_rounds).toBe(ceiling);
  });

  test('the wait-ci timeout outlasts the minutes it polls', () => {
    const { node } = packNode(nodes, 'wait-ci');
    expect(node.timeout).toBeGreaterThan(Number(node.with?.max_minutes) * 60_000);
  });

  test('every draft pull request check binds its retry interval', () => {
    const draftChecks = nodes.filter(entry => entry.node.with?.attempts !== undefined);
    expect(draftChecks.length).toBeGreaterThan(0);
    for (const entry of draftChecks) expect(entry.node.with?.interval_seconds).toBe(3);
  });
});

// A block takes nothing from its pack, so implement-change passes each pack setting a block
// declares through `with:`. A per-run `--input` override reaches the block only if the value
// passed is the includer's own `$INPUTS.<name>`; these tests fail when one is dropped or renamed.
describe('pack settings reach the included blocks', () => {
  const pack = join(import.meta.dir, '..');
  interface Workflow {
    inputs?: Record<string, unknown>;
    nodes: { id: string; include?: string; with?: Record<string, string> }[];
  }
  const read = (path: string): Workflow => Bun.YAML.parse(readFileSync(join(pack, path), 'utf8')) as Workflow;
  const settings = Object.keys((read('.pack/pack.yaml').inputs ?? {}) as Record<string, unknown>);
  const entries = ['implement-change', 'implement-maintenance'];
  const readEntry = (entry: string) => read(`${entry}/${entry}.yaml`);
  const includes = entries.flatMap(entry => readEntry(entry).nodes
    .filter(node => node.include !== undefined)
    .map(node => [`${entry}/${node.id}`, node] as const));

  test('the pack declares the project constants', () => {
    expect(settings.sort()).toEqual(
      [
        'acceptance_fix_scope',
        'acceptance_rounds',
        'archon_url',
        'review_page',
        'review_strategy',
        'stop_after',
      ].sort()
    );
  });

  test.each(entries)('%s declares its sole required input and no pack settings', entry => {
    expect(readEntry(entry).inputs).toEqual({
      [entry === 'implement-maintenance' ? 'target' : 'change_name']: expect.objectContaining({ required: true }),
    });
  });

  test('both entries share acceptance and review defaults', () => {
    const input = read('.pack/pack.yaml').inputs;
    expect(input?.acceptance_rounds).toMatchObject({ default: '3' });
    expect(input?.review_page).toMatchObject({ default: 'true' });
  });

  test.each(includes)('%s is given every input it declares', (_id, node) => {
    const target = node.include?.replace(/^codagent-/, '') ?? '';
    const declared = Object.entries(read(`${target}/${target}.yaml`).inputs ?? {}).filter(
      ([, spec]) => (spec as { default?: string }).default === undefined
    );
    expect(Object.keys(node.with ?? {}).sort()).toEqual(expect.arrayContaining(declared.map(([name]) => name).sort()));
    expect(Object.keys(node.with ?? {}).filter(name => !(name in (read(`${target}/${target}.yaml`).inputs ?? {})))).toEqual([]);
  });

  test.each(includes)('%s passes each setting on unchanged', (_id, node) => {
    const passed = Object.entries(node.with ?? {}).filter(([name]) => settings.includes(name));
    expect(passed.filter(([name, value]) => value !== `$INPUTS.${name}`)).toEqual([]);
  });
});

// Archon passes an `if_skipped` fallback on as literal text and substitutes only `$LOOP_PREV`
// references in it, so a node reference there reaches the node as its own text, unresolved.
describe('skipped-branch fallbacks', () => {
  const pack = join(import.meta.dir, '..');
  const workflows = readdirSync(pack, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && !entry.name.startsWith('.'))
    .map(entry => `${entry.name}/${entry.name}.yaml`)
    .filter(path => existsSync(join(pack, path)));

  test.each(workflows)('%s names no node output in an if_skipped fallback', workflow => {
    const text = readFileSync(join(pack, workflow), 'utf8');
    const fallbacks = [...text.matchAll(/if_skipped"?\s*:\s*"?(\$[A-Za-z][\w-]*\.output[^",}\s]*)/g)].map(match => match[1]);
    expect(fallbacks.filter(ref => !ref?.startsWith('$LOOP_PREV.'))).toEqual([]);
  });
});

// Declarative workflow contracts that must remain true after merging verification.
describe('merged workflow contracts', () => {
  const pack = join(import.meta.dir, '..');
  const load = (name: string) => Bun.YAML.parse(readFileSync(join(pack, name, `${name}.yaml`), 'utf8')) as {
    nodes: { id: string }[]; returns: { node: string; outcome: string; ends?: string[] };
  };
  const workflow = load('implement-change');
  const nodes = packNodes();
  const node = (id: string, via?: string) => packNode(nodes, id, via);
  const schema = (id: string, via?: string) => outputSchema(node(id, via));

  test('strategy and kind are launch enums with approved defaults', () => {
    const settings = (Bun.YAML.parse(readFileSync(join(pack, '.pack/pack.yaml'), 'utf8')) as {
      inputs: Record<string, { type: string; values: string[]; default: string }>;
    }).inputs;
    expect(settings.review_strategy).toMatchObject({ type: 'enum', values: ['builtin', 'none'], default: 'builtin' });
    expect(settings.stop_after).toMatchObject({ type: 'enum', values: ['finish', 'acceptance'], default: 'finish' });
    expect(settings.change_kind).toBeUndefined();
  });

  test('validation is first and authored outcome comes from acceptance status', () => {
    expect(workflow.nodes[0]?.id).toBe('setup');
    expect(load('setup').nodes[0]?.id).toBe('validate-inputs');
    expect(workflow.returns).toMatchObject({ node: 'end-run', outcome: 'succeeded', ends: ['succeeded'] });
    expect(readdirSync(pack)).not.toContain('verify-change');
  });

  test('maintenance maps terminal needs attention without ending its item', () => {
    const entry = load('implement-maintenance');
    const finish = packNode(packNodes('implement-maintenance'), 'end-run');
    expect(finish.node.with?.op).toBe('end-maintenance-run');
    expect(entry.returns).toEqual({ node: 'end-run', outcome: 'outcome', ends: ['succeeded'] });
    expect(outputSchema(finish)).toMatchObject({
      properties: { outcome: { enum: ['succeeded', 'failed', 'needs_attention'] } },
      required: expect.arrayContaining(['outcome']),
    });
  });

  const entries = ['implement-change', 'implement-maintenance'];
  test.each(entries)('%s agents declare approved roles, fallback tiers and context', entry => {
    const tiers: Record<string, string> = { '@implementor': 'large', '@reviewer': 'medium', '@tester': 'medium', '@lead': 'large' };
    const agents = packNodes(entry).filter(agent => agent.node.model);
    expect(agents.length).toBeGreaterThan(0);
    for (const { id, node: agent } of agents) {
      expect(agent.model).toHaveLength(2);
      expect(agent.model?.[1]).toBe(id === 'audit' || id === 'triage-agent' ? 'large' : tiers[agent.model?.[0] ?? '']);
      expect(agent.context).toBeDefined();
    }
    if (entry === 'implement-maintenance') {
      expect(packNode(agents, 'triage-agent').node).toMatchObject({ context: 'fresh', model: ['@reviewer', 'large'] });
    }
  });

  test('pre-pr and round reviewers fork the correct session owners', () => {
    for (const via of ['before-pr-review', 'acceptance-review']) {
      expect(node('review-change', via).node.context).toBe('fresh');
      expect(resumedSession(nodes, node('re-review', via))).toBe(node('review-change', via));
    }
    expect(node('tail-review').node.context).toBe('fresh');
    expect(resumedSession(nodes, node('fix-review-findings', 'before-pr-review'))).toBe(node('session-report'));
    expect(resumedSession(nodes, node('fix-review-findings', 'acceptance-review'))).toBe(node('acceptance-fix'));
    expect(resumedSession(nodes, node('acceptance-fix'))).toBe(node('session-report'));
    expect(node('open-draft-pr').node.context).toBe('fresh');
  });

  // A step whose schema differs from the session's previous step misses the provider's
  // prompt cache, so every step on a session returns that session's one schema.
  test.each(entries)('%s resumed steps keep the schema of their session root', entry => {
    const sessionNodes = packNodes(entry);
    const session = (id: string, via?: string) => packNode(sessionNodes, id, via);
    const root = (member: PackNode): PackNode => {
      const next = resumedSession(sessionNodes, member);
      return next ? root(next) : member;
    };
    const starts = [
      session('implementor-checklist'), session('retest-journeys'),
      ...['before-pr-review', 'acceptance-review', 'feedback-review', 'ci-fix-review'].map(via => session('review-change', via)),
    ];
    for (const start of starts) {
      const members = sessionNodes.filter(member => member.node.model && root(member) === start);
      expect(members.length).toBeGreaterThan(1);
      for (const member of members) expect([member.id, outputSchema(member)]).toEqual([member.id, outputSchema(start)]);
    }
    expect(sessionNodes.filter(member => member.node.model && root(member) === session('implementor-checklist'))).toHaveLength(28);
  });

  test('post-round push gates both finish routes and feedback log sync precedes the finalize push', () => {
    // A node that depends on an include waits on the block's last nodes, which `done` joins here.
    expect(node('push-recheck', 'acceptance').node.depends_on).toEqual(['write-acceptance-status']);
    expect(node('done', 'acceptance').node.depends_on).toEqual(['push-recheck', 'recheck-push-recheck']);
    const parent = nodes.filter(entry => entry.via === undefined);
    for (const id of ['end-after-acceptance', 'review-rounds']) expect(packNode(parent, id).node.depends_on).toEqual(['acceptance']);
    expect(node('sync-logs').node.depends_on).toEqual(['archive']);
    expect(node('record-archive').node.depends_on).toContain('archive-change');
    expect(node('finalize').node.depends_on).toContain('sync-logs');
    expect(node('finalize-push').node.depends_on).toBeUndefined();
    expect(node('record-finalize').node.depends_on).toContain('finalize-push');
    expect(schema('rank-review')).toMatchObject({ required: ['red', 'orange', 'yellow', 'factory', 'notTriedLive', 'evidence', 'keyEvidence', 'leftOff'] });
  });

  test('INTEG-9 wires the fresh review and its edits after every ranking exit', () => {
    expect(node('place-ranking').node).toMatchObject({ depends_on: ['rank-review'], with: { result: '$rank-review.output' } });
    expect(node('prepare-page-review').node.depends_on).toEqual(['place-ranking']);
    expect(node('review-page').node).toMatchObject({ model: ['@lead', 'large'], context: 'fresh', mutates_checkout: false,
      depends_on: ['prepare-page-review'], retry: { max_attempts: 1, on_error: 'schema_unmet' } });
    expect(schema('review-page')).toMatchObject({ required: ['edits'], properties: { edits: { type: 'array' } } });
    expect(node('apply-page-edits').node).toMatchObject({ depends_on: ['review-page'], with: { result: '$review-page.output' } });
    expect(schema('rank-review')).toMatchObject({ properties: { keyEvidence: { items: { required: ['file'] } } } });
    expect(node('publish-review-package').node.depends_on).toContain('review-package');
  });

  test('INTEG-9 pushes before publishing and repairs in the draft agent session', () => {
    expect(node('publish-draft-pr').node.depends_on).toContain('push-draft-branch');
    expect(resumedSession(nodes, node('repair-draft-push'))).toBe(node('open-draft-pr'));
    expect(schema('repair-draft-push')).toEqual(schema('open-draft-pr'));
    expect(node('recheck-draft-push').node.with?.strict).toBe(true);
  });

  test('INTEG-6 ranking schema and acceptance round data flow directly to their consumers', () => {
    const rank = schema('rank-review');
    expect(rank).toMatchObject({ properties: { red: { items: { required: expect.arrayContaining(['summary', 'details']) } },
      factory: { type: 'array' }, notTriedLive: { type: 'array' } } });
    expect(rank).not.toHaveProperty('properties.red.items.properties.detail');
    const removed = ['prepare-reader', 'read-review', 'flag-items', 'rewrite-items', 'apply-rewrite'];
    expect(nodes.map(entry => entry.id).some(id => removed.includes(id))).toBe(false);
    expect(node('acceptance-test').node.with?.own_changes).toEqual('$reset-round-evidence.output.own_changes');
    expect(node('retest-journeys').node.with?.own_changes).toEqual('');
    expect(node('acceptance-fix').node.with?.ci_report).toEqual({ from: '$wait-ci.output.report', if_skipped: 'none' });
  });

  test('each handoff reads the evidence problems of the round its tester just ran', () => {
    const checks = [
      ['acceptance-handoff', 'check-round-evidence', '$reset-round-evidence.output.round'],
      ['handoff-retest', 'check-retest-evidence', '$prepare-retest.output.round'],
    ];
    for (const [handoff = '', check = '', round] of checks) {
      const tester = resumedSession(nodes, node(handoff))?.id;
      expect(node(handoff).node.depends_on).toContain(check);
      expect(node(handoff).node.with?.evidence_problems).toBe(`$${check}.output.problems`);
      expect(node(check).node).toMatchObject({ script: 'check-round-evidence', depends_on: [tester], with: { round } });
    }
  });

  test('review exhaustion completes at three and acceptance uses one plain fixer', () => {
    // Every review cycle shares one loop of up to three fix rounds; each include says how many it runs.
    expect(node('review-fixes', 'before-pr-review').node.loop_group).toMatchObject({ max_iterations: 3, on_exhausted: 'complete' });
    expect(node('before-pr-review').node.with?.fix_rounds).toBe(3);
    for (const id of ['acceptance-review', 'feedback-review', 'ci-fix-review']) expect(node(id).node.with?.fix_rounds).toBe(1);
    const body = node('acceptance-rounds').node.loop_group?.nodes ?? [];
    expect(body.filter(entry => entry.id === 'acceptance-fix')).toHaveLength(1);
    expect(body.filter(entry => entry.id === 'acceptance-review')).toHaveLength(1);
    expect(body.some(entry => entry.loop_group)).toBe(false);
  });
});

test('report mode preserves fatal defaults and emits a failure report for blocked late repairs', () => {
  const module = join(import.meta.dir, '../.shared/lib/check.ts');
  const source = `import {runCheck,fail} from ${JSON.stringify(module)}; runCheck(()=>fail('specific failure'));`;
  const run = (env: Record<string,string>) => Bun.spawnSync([process.execPath,'-e',source],{env:{...process.env,...env}});
  const fatal = run({INPUTS_STRICT:'true'});expect(fatal.exitCode).toBe(1);
  const report = run({INPUTS_STRICT:'true',INPUTS_ON_FAILURE:'report'});expect(report.exitCode).toBe(0);expect(JSON.parse(report.stdout.toString()).problems).toBe('specific failure');
  const blocked = run({INPUTS_STRICT:'true',INPUTS_ON_FAILURE:'report',INPUTS_BLOCKED:'true',INPUTS_REASON:'missing permission'});
  expect(blocked.exitCode).toBe(0);expect(JSON.parse(blocked.stdout.toString()).problems).toContain('missing permission');
});

test.each([
  ['acceptance', { wait: 'wait-ci', tester: 'acceptance-test', handoff: 'acceptance-handoff',
    check: 'check-handoff', finish: 'finish-handoff', gate: 'acceptance-gate', round: '$reset-round-evidence.output.round' }],
  ['feedback', { wait: 'wait-retest-ci', tester: 'retest-journeys', handoff: 'handoff-retest',
    check: 'check-retest-handoff', finish: 'finish-retest-handoff', gate: 'gate-retest', round: '$prepare-retest.output.round' }],
])('wires the CI effect and one conditional handoff finish in %s', (block, { wait, tester, handoff, check, finish, gate, round }) => {
  const nodes = packNodes(block);
  const entry = (id: string) => packNode(nodes, id);
  const handoffNode = entry(handoff).node;
  expect(resumedSession(nodes, entry(handoff))).toBe(entry(tester));
  expect(entry(wait).node.when).toContain(`$${tester}.output.ready == 'true'`);
  expect(handoffNode.with?.ci_effect).toMatchObject({ from: `$${wait}.output.effect`, if_skipped: expect.stringMatching(/skipped because you reported.*not ready before CI\. The round is not ready\./) });
  expect(handoffNode.with?.ci_report).toEqual({ from: `$${wait}.output.report`, if_skipped: 'none' });
  expect(outputSchema(entry(wait))).toMatchObject({ required: expect.arrayContaining(['effect']) });
  expect(entry(check).node).toMatchObject({ depends_on: [handoff], script: 'check-handoff', with: { round } });
  const finishNode = entry(finish).node;
  expect(finishNode.when).toContain(`$${check}.output.ok == 'false'`);
  expect(finishNode).toMatchObject({ depends_on: [check], model: handoffNode.model, with: { problems: `$${check}.output.problems` } });
  expect(resumedSession(nodes, entry(finish))).toBe(entry(handoff));
  expect(outputSchema(entry(finish))).toEqual(outputSchema(entry(handoff)));
  expect(entry(gate).node).toMatchObject({ depends_on: [check, finish], trigger_rule: 'none_failed_min_one_success' });
});
