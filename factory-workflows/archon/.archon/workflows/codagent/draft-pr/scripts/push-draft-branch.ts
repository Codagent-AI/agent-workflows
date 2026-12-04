import { artifactsDir, checkMode } from '../../.shared/lib/check.ts';
import { runCommand } from '../../.shared/lib/exec.ts';
import { acceptancePush, checkPush } from '../../.shared/lib/pull-request.ts';

const mode = checkMode();
const pushed = acceptancePush(runCommand, 'draft branch', undefined, artifactsDir());
const checked = checkPush(pushed, mode.strict, mode.blocked ? mode.reason : '');
process.stdout.write(`${JSON.stringify(checked)}\n`);
