import { checkHandoff } from '../lib/acceptance.ts';
import { artifactsDir, required } from '../lib/check.ts';

const round = Number(required(process.env.INPUTS_ROUND, 'round'));
process.stdout.write(`${JSON.stringify(checkHandoff(artifactsDir(), round))}\n`);
