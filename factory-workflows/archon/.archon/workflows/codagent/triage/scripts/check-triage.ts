import { artifactsDir, fail, pass, requireOk } from '../../.shared/lib/check.ts';
import { checkoutStart } from '../../.shared/lib/checkout.ts';
import { runCommand } from '../../.shared/lib/exec.ts';
import { checkTriage } from '../../.shared/lib/triage.ts';

const dir = artifactsDir();
const observed = checkoutStart(process.env.INPUTS_START ?? '', dir);
if ('failure' in observed) {
  requireOk(observed.failure, '');
} else {
  const result = checkTriage(runCommand, dir, observed.start, {
    verdict: process.env.INPUTS_VERDICT ?? '',
    reason: process.env.INPUTS_REASON ?? '',
    changeName: process.env.INPUTS_CHANGE_NAME ?? '',
  });
  if (result.ok) requireOk(pass(), JSON.stringify(result.value));
  else requireOk(fail(result.problem), '');
}
