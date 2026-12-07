import { artifactsDir, fail, pass, requireOk } from '../../.shared/lib/check.ts';
import { defaultTools } from '../../.shared/lib/forge.ts';
import { saveWorkItem } from '../../.shared/lib/maintenance-intake.ts';

const { exec, forge } = defaultTools();
const result = saveWorkItem(exec, forge, artifactsDir(), process.env.INPUTS_TARGET ?? '');
if (result.ok) requireOk(pass(), JSON.stringify(result.value));
else requireOk(fail(result.problem), '');
