import { artifactsDir } from '../lib/check.ts';
import { runCommand } from '../lib/exec.ts';
import { readState, recordReviewed, saveHandoff, saveResult, script } from '../lib/review-files.ts';
import { markReviewed } from '../lib/review-revisions.ts';
import { currentCycle, findingText, settled } from '../lib/review.ts';

script(() => {
  const dir = artifactsDir();
  const state = readState(dir);
  recordReviewed(state, process.env, process.env.INPUTS_MODE === 'feedback');
  saveResult(dir, state);
  if (process.env.INPUTS_MODE === 'tail') saveHandoff(dir, state);
  if (process.env.INPUTS_NEEDED !== 'false') markReviewed(runCommand, dir, currentCycle(state).start, currentCycle(state).end);
  return { settled: settled(state), findings: findingText(state) };
});
