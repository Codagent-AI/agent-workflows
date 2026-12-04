import { afterEach, beforeEach, expect, test } from 'bun:test';
import { emptyRanking } from '../.archon/workflows/codagent/.shared/lib/review-inventory.ts';
import { endRun } from '../.archon/workflows/codagent/.shared/lib/finish-run.ts';
import { publishPackage } from '../.archon/workflows/codagent/.shared/lib/publish-review.ts';
import { createSandbox, reviewPublisher, type Sandbox } from './helpers.ts';

let box: Sandbox;
beforeEach(() => { box = createSandbox(); });
afterEach(() => box.dispose());

function publish(forge: ReturnType<typeof reviewPublisher>) {
  return publishPackage(forge.tools, { dir: box.path('artifacts'), folder: 'change', ranking: emptyRanking() },
    { round: 1, wait: true, reviewPage: false, run: 'case', archonUrl: 'https://archon.example' }, () => {});
}

test.each([{}, { finalize: { ok: false }, archive: { ok: false } }, { acceptance: { ok: false } }])(
  'INTEG-6 publishes only a description and preserves the terminal outcome with page off (%j)', failures => {
    const forge = reviewPublisher(box);
    const failed = Object.keys(failures);
    box.write('artifacts/pr-body.md', 'Changed a product setting.');
    box.write('artifacts/work-item-url.txt', 'https://github.com/owner/repo/issues/2');
    box.write('artifacts/step-results.json', JSON.stringify(failures));
    expect(publish(forge)).toMatchObject({ succeeded: failed.length === 0, page: '' });
    expect(forge.body).toMatch(/^Before\n[\s\S]+\nAfter$/);
    expect(forge.body).toContain('Changed a product setting.');
    expect(forge.body).toContain('https://github.com/owner/repo/issues/2');
    expect(forge.body).toContain(failed.length > 0? `Failed steps: ${failed.join(', ')}` : 'Run succeeded');
    expect(forge.body).not.toMatch(/red item|Review round|api\/artifacts/);
    for (const file of ['review-page.html', 'review-page-round-1.html', 'review-attention.json', 'review-package.md']) {
      expect(box.exists(`artifacts/${file}`)).toBe(false);
    }
    expect(endRun(box.path('artifacts')).succeeded).toBe(failed.length === 0);
  }
);

test('page-off publication fails on head mismatch or a refused description update', () => {
  const forge = reviewPublisher(box);
  forge.heads('wrong-head');
  expect(() => publish(forge)).toThrow('not the local head');
  expect(forge.seen.map(call => call.op)).not.toContain('pr.edit-body');
  forge.heads(box.head());
  forge.denyDescription();
  expect(() => publish(forge)).toThrow('Description edit refused');
  expect(box.exists('artifacts/review-page.html')).toBe(false);
});
