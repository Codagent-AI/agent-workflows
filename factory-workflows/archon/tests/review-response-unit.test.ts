import { expect, test } from 'bun:test';
import { closedSources, type ResponseEntry } from '../.shared/lib/review-closure.ts';
import { pageHtml } from '../.shared/lib/publish-review.ts';
import { standardQuestion } from '../.shared/lib/review-questions.ts';
import { checkResponse } from '../.shared/lib/review-work.ts';
import { createSandbox, type Sandbox } from './helpers.ts';

const answer = (item: string, question = 0) => ({ item, option: 'fix', question });
const responseFile = 'artifacts/review-response-round-1.json';

function saveResponses(box: Sandbox, responses: ResponseEntry[]) {
  box.write(responseFile, JSON.stringify(responses));
}

test('mixed responses hold a shared question open and settle dedicated questions independently', () => {
  const box = createSandbox(false);
  try {
    const question = standardQuestion('Dispute');
    const source = ['D-1', 'D-2', 'DP-1', 'DP-2'];
    const item = { source, type: 'Dispute', title: 'Related work', summary: '', links: [],
      questions: [question, { ...question, source: 'DP-1' }, { ...question, source: 'DP-2' }] };
    box.write('artifacts/review/pages.json', '[{"round":1,"file":"page.html"}]');
    box.write('artifacts/page.html', pageHtml({ orange: [item] }));
    box.write('artifacts/review-answers-round-1.json', JSON.stringify({ answers: [answer('D-1'), answer('DP-1', 1), answer('DP-2', 2)] }));
    const responses = [
      { item: 'D-1', status: 'declined' }, { item: 'D-2', status: 'fixed' },
      { item: 'DP-1', status: 'fixed' }, { item: 'DP-2', status: 'declined' },
    ];
    saveResponses(box, responses);
    expect(closedSources(box.path('artifacts'), [item])).toEqual(new Set(['DP-1']));
    saveResponses(box, responses.map(entry => entry.item === 'D-1' ? { ...entry, status: 'fixed' } : entry));
    expect(closedSources(box.path('artifacts'), [item])).toEqual(new Set(['D-1', 'D-2', 'DP-1']));
  } finally {
    box.dispose();
  }
});

test.each([true, false])('response validation uses archived committed log codes or reports unavailable logs (%s)', logsExist => {
  const box = createSandbox();
  try {
    const folder = 'openspec/changes/demo';
    const retained = 'openspec/changes/archive/2026-01-01-demo';
    box.write(`${retained}/proposal.md`, 'Archived change');
    if (logsExist) box.write(`${retained}/dispute-log.md`, '## DISPUTE-1: Request\n');
    box.git('add', 'openspec');
    box.commit('archive demo');
    box.write('artifacts/review-answers-round-1.json', JSON.stringify({ note: 'Consider this request.' }));
    const response = { item: 'note', status: 'spec-change', logged: ['DISPUTE-1'] };
    saveResponses(box, [response]);
    const checked = checkResponse(box.path('artifacts'), 2, false, { folder: box.path(folder), reason: '' });
    if (logsExist) {
      expect(checked.ok).toBe(true);
      expect(JSON.parse(box.read(responseFile))).toEqual([response]);
    } else {
      expect(checked.problems).toContain('Could not read the committed decision or dispute logs');
      expect(JSON.parse(box.read(responseFile))).toEqual([{ ...response, logged: [] }]);
      expect(JSON.parse(box.read(`${responseFile}.rejected`))).toEqual([response]);
    }
  } finally {
    box.dispose();
  }
});

test.each(['plain', 'page'])('INTEG-5 normalizes the %s note and retains good responses around rejected entries', kind => {
  const box = createSandbox();
  try {
    const folder = 'openspec/changes/demo';
    box.write(`${folder}/dispute-log.md`, '## DISPUTE-1: Real dispute\n');
    box.git('add', folder); box.commit('write logs');
    const note = 'Please check the long path.';
    const entries = ['D-1', 'D-2', 'D-3'].map((code, index) => ({
      type: 'Agent decision', title: `Decision ${index}`, summary: '', links: [], source: [code], questions: [standardQuestion('Risk')],
    }));
    box.write('artifacts/review/pages.json', '[{"round":1,"file":"page.html"}]');
    box.write('artifacts/page.html', pageHtml({ orange: entries }));
    const answers = entries.map(entry => answer(entry.source[0]));
    box.write('artifacts/review-answers-round-1.json', JSON.stringify(kind === 'plain'
      ? { note, answers } : { answers: [...answers, { ...answer('note'), note }] }));
    const responses = [
      { item: 'orange-1', status: 'fixed', logged: ['DISPUTE-1'] },
      { item: ' Please check ', status: 'fixed' },
      { item: 'D-1', status: 'fixed' },
      { item: 'D-2', status: 'never' },
      { item: 'D-3', status: 'fixed', logged: ['DISPUTE-99'] },
    ];
    saveResponses(box, responses);
    const check = checkResponse(box.path('artifacts'), 2, false, { folder: box.path(folder), reason: '' });
    expect(check.ok).toBe(false);
    expect(check.problems).toContain('entry 1 (item "orange-1", status "fixed")');
    expect(check.problems).toContain('entry 4 (item "D-2", status "never")');
    expect(check.problems).toContain('DISPUTE-99');
    expect(JSON.parse(box.read(`${responseFile}.rejected`))).toEqual(responses);
    expect(JSON.parse(box.read(responseFile))).toEqual([
      { item: 'note', status: 'fixed' }, responses[2], { ...responses[4], logged: [] },
    ]);
    expect(closedSources(box.path('artifacts'), entries)).toEqual(new Set(['D-1', 'D-3']));
  } finally {
    box.dispose();
  }
});

test.each(['note text alone', 'page ID alone', 'note already answered'])('response note matching handles %s', kind => {
  const box = createSandbox(false);
  try {
    const note = 'orange-1 needs attention.';
    box.write('artifacts/review-answers-round-1.json', JSON.stringify({ note }));
    const canonical = { item: 'note', status: 'fixed' };
    const response = { item: kind === 'page ID alone' ? 'orange-1' : note, status: 'fixed' };
    saveResponses(box, kind === 'note already answered' ? [canonical, response] : [response]);
    const result = checkResponse(box.path('artifacts'), 2, false, { reason: '' });
    expect(result.ok).toBe(kind === 'note text alone');
    expect(box.exists(`${responseFile}.rejected`)).toBe(kind !== 'note text alone');
    expect(JSON.parse(box.read(responseFile))).toEqual(kind === 'page ID alone' ? [] : [canonical]);
  } finally {
    box.dispose();
  }
});
