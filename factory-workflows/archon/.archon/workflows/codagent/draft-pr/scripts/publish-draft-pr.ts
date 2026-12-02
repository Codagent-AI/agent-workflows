// Publishes the title and description open-draft-pr wrote: opens the branch's pull request
// as a draft, or puts the description into the open one's body between the generated-body
// markers, keeping what a human added outside them.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { ARTIFACTS } from '../../.shared/lib/artifacts.ts';
import { artifactsDir, fail, runCheck } from '../../.shared/lib/check.ts';
import { output } from '../../.shared/lib/exec.ts';
import { defaultTools, type Repo } from '../../.shared/lib/forge.ts';
import { publishDraftPr } from '../../.shared/lib/pull-request.ts';
import { description } from '../../.shared/lib/review-pages.ts';
import { descriptionLinks, forgeBase } from '../../.shared/lib/review-links.ts';

/** A file the agent wrote, or '' when it did not. */
function written(name: string): string {
  try {
    return readFileSync(join(artifactsDir(), name), 'utf8');
  } catch {
    return '';
  }
}

runCheck(() => {
  const block = written(ARTIFACTS.prBody);
  if (block === '') return fail(`${join(artifactsDir(), ARTIFACTS.prBody)} is missing`);
  const tools = defaultTools();
  const head = output(tools.exec, 'git', ['rev-parse', 'HEAD']) ?? '';
  // The change is not archived yet, so its paths resolve at the head as written.
  const dir = artifactsDir();
  const link = (text: string, repo: Repo) => description(descriptionLinks(text, {
    base: forgeBase(repo), head, dir, folder: '', exec: tools.exec,
  }), [], dir);
  return publishDraftPr(tools, { title: written(ARTIFACTS.prTitle), block, link });
});
