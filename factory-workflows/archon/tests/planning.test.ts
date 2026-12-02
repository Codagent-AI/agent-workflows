import { afterEach, beforeEach, describe, expect, test } from 'bun:test';

import { type PlanningInput, validatePlanningArtifacts } from '../.archon/workflows/codagent/.shared/lib/planning.ts';
import { type Sandbox, createSandbox, reply, rule } from './helpers.ts';

const TEST_PLAN = `## Coverage Strategy

Use the lowest reliable layer.

## Integration Tests

### INT-001: Widget boundary
- Covers: Widget behavior
- Boundary: CLI and service

## Coverage Map

| Requirement or journey | INT | E2E | HT |
| --- | --- | --- | --- |
| Widget behavior | INT-001 | E2E-001 | — |
`;

const OPENSPEC_SPEC =
  '## ADDED Requirements\n### Requirement: Widget\nThe system SHALL work.\n#### Scenario: Works\n- **WHEN** used\n- **THEN** it works\n';

let box: Sandbox;
beforeEach(() => {
  box = createSandbox(false);
});
afterEach(() => box.dispose());

const validate = (input: Partial<PlanningInput> = {}) =>
  validatePlanningArtifacts(box.exec, {
    changeName: 'demo',
    changeDir: 'openspec/changes/demo',
    ...input,
  });

function writeOpenSpecChange(withSpecs = true): void {
  box.fake('openspec', [rule(['validate'], reply(''))]);
  const dir = 'openspec/changes/demo';
  box.write(`${dir}/proposal.md`, '# Proposal\n');
  box.write(`${dir}/design.md`, '# Design\n');
  box.write(`${dir}/test-plan.md`, TEST_PLAN);
  if (withSpecs) box.write(`${dir}/specs/widgets/spec.md`, OPENSPEC_SPEC);
}

describe('validatePlanningArtifacts (definition checks)', () => {
  test('definition validation passes and asks openspec to validate the change', () => {
    writeOpenSpecChange();
    const result = validate();
    expect(result).toEqual({ ok: true, problems: '' });
    expect(box.calls('openspec').map(call => call.args)).toEqual([['validate', '--type', 'change', 'demo']]);
  });

  test('free-form test plan', () => {
    writeOpenSpecChange();
    box.write('openspec/changes/demo/test-plan.md', '# Test plan\n\nExercise the public workflow manually.\n');
    expect(validate().ok).toBe(true);
  });

  test('missing test plan', () => {
    writeOpenSpecChange();
    box.write('openspec/changes/demo/test-plan.md', '');
    const result = validate();
    expect(result.ok).toBe(false);
    expect(result.problems).toContain('missing or empty openspec/changes/demo/test-plan.md');
  });

  test('a failing openspec validate reports its output', () => {
    writeOpenSpecChange();
    box.fake('openspec', [rule(['validate'], reply('Change demo is invalid\n', 1, 'boom\n'))]);
    const result = validate();
    expect(result.ok).toBe(false);
    expect(result.problems).toContain('Change demo is invalid');
    expect(result.problems).toContain('boom');
  });

  test('delegates spec requirements to OpenSpec for marked and unmarked definitions', () => {
    writeOpenSpecChange(false);
    box.write('openspec/changes/demo/.openspec.yaml', 'schema: spec-driven\nskip_specs: true\n');
    expect(validate()).toEqual({ ok: true, problems: '' });
    box.write('openspec/changes/demo/.openspec.yaml', 'schema: spec-driven\n');
    const diagnostic = 'Change must have at least one delta';
    box.fake('openspec', [rule(['validate'], reply('', 1, diagnostic))]);
    expect(validate()).toEqual({ ok: false, problems: diagnostic });
  });
});

describe('validatePlanningArtifacts input checks', () => {
  test('rejects a bad change name before running anything', () => {
    writeOpenSpecChange();
    const result = validate({ changeName: 'Bad Name' });
    expect(result.ok).toBe(false);
    expect(result.problems).toContain('validate-planning-artifacts: change_name must use lowercase');
    expect(box.calls('openspec')).toEqual([]);
  });

  test('rejects an empty change dir', () => {
    expect(validate({ changeDir: '' }).problems).toContain('change_dir must not be empty');
  });
});

test.each(['proposal.md','design.md','test-plan.md'])('empty required definition artifact %s fails',file=>{
  writeOpenSpecChange();box.write(`openspec/changes/demo/${file}`,'');
  const result=validate();expect(result.ok).toBe(false);expect(result.problems).toContain(`missing or empty openspec/changes/demo/${file}`);
});
