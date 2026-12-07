import { fail, pass, requireOk } from '../../.shared/lib/check.ts';
import { maintenanceInputs } from '../../.shared/lib/maintenance-intake.ts';
import { readPackInputs } from '../../.shared/lib/params.ts';

const { problems, output } = maintenanceInputs(process.env.INPUTS_TARGET ?? '', readPackInputs(process.env));
requireOk(problems.length > 0 ? fail(problems) : pass(), JSON.stringify(output));
