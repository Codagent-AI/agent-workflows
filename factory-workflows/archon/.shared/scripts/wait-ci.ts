// Writes the CI report and a separate, trusted comment command for the tester's handoff.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { ARTIFACTS } from '../lib/artifacts.ts';
import { artifactsDir, required } from '../lib/check.ts';
import { conversationRequest } from '../lib/ci-comments.ts';
import { readHandledReviews } from '../lib/ci-reviews.ts';
import { renderReport, roundCiEffect } from '../lib/ci-report.ts';
import { waitForCi } from '../lib/ci.ts';
import { runCommand, sleep } from '../lib/exec.ts';
import { cliFromEnv, forgeFromEnv, OPS, type PrRef } from '../lib/forge.ts';

export function commentsCommand(dir: string, cli: readonly string[], ref?: PrRef): string {
  if (!ref) return '';
  const file = resolve(dir, 'comments-request.json');
  writeFileSync(file, JSON.stringify(conversationRequest(ref)));
  return [...cli, 'forge', OPS.comments, '--data-file', file]
    .map(arg => `'${arg.replaceAll("'", "'\\''")}'`).join(' ');
}

function main(): void {
  const round = required(process.env.INPUTS_ROUND, 'round');
  const forge = forgeFromEnv(runCommand, process.env);
  const artifacts = artifactsDir();
  const result = waitForCi({ exec: runCommand, forge }, sleep, {
    maxMinutes: Number(required(process.env.INPUTS_MAX_MINUTES, 'max_minutes')),
    intervalSeconds: Number(required(process.env.INPUTS_INTERVAL_SECONDS, 'interval_seconds')),
    handledReviews: readHandledReviews(artifacts),
  });
  const dir = join(artifacts, ARTIFACTS.ciDir);
  mkdirSync(dir, { recursive: true });
  const report = join(dir, `round-${round}.md`);
  const effect = roundCiEffect(result);
  writeFileSync(report, `${effect}\n\n${renderReport(result)}`);
  process.stdout.write(`${JSON.stringify({
    status: result.status, had_checks: result.hadChecks, head_moved: result.headMoved, report,
    effect,
    comments_command: commentsCommand(dir, cliFromEnv(process.env) ?? [], result.prRef),
  })}\n`);
}

if (import.meta.main) main();
