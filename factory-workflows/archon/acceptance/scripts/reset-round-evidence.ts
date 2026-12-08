// Starts an acceptance round: clears the previous round's status and handoff, and numbers
// the round from the previous iteration's number.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { ARTIFACTS } from '../../.shared/lib/artifacts.ts';
import { artifactsDir, required } from '../../.shared/lib/check.ts';
import { recordCommand } from '../../.shared/lib/command-record.ts';
import { runCommand } from '../../.shared/lib/exec.ts';
import { acceptanceChanges } from '../../.shared/lib/review-revisions.ts';
import { writeText } from '../../.shared/lib/run-files.ts';
import { startRound } from '../../.shared/lib/acceptance.ts';

const dir = artifactsDir();
mkdirSync(join(dir, ARTIFACTS.testerScratch), { recursive: true });
const round = startRound(
  dir,
  required(process.env.INPUTS_PREVIOUS_ROUND, 'previous_round'),
  Number(required(process.env.INPUTS_ROUNDS, 'rounds'))
);
writeText(join(dir, 'acceptance-round-number.txt'), String(round.round));
process.stdout.write(`${JSON.stringify({ ...round, ...acceptanceChanges(runCommand, dir, round.round), record_command: recordCommand(dir, round.round) })}\n`);
