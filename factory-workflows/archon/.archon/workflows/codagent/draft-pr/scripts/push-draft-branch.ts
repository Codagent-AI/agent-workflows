import { artifactsDir, runCheck } from '../../.shared/lib/check.ts';
import { runCommand } from '../../.shared/lib/exec.ts';
import { acceptancePush, checkPush } from '../../.shared/lib/pull-request.ts';

runCheck(() => checkPush(acceptancePush(runCommand, 'draft branch', undefined, artifactsDir()), false));
