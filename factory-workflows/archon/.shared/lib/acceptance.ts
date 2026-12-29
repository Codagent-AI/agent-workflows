import { readJson, readText, recordStep, type StepResult } from './run-files.ts';
// The acceptance rounds' evidence files and convergence gate.
//
// Convergence requires all of:
//   - the tester's acceptance-round-status.txt ends with `READY <HEAD>`, where <HEAD> is
//     the full SHA of local HEAD;
//   - acceptance-tested-revision.txt names <HEAD>, the revision the tester last explored;
//   - exploration-log.md and acceptance-handoff.md exist and are non-empty;
//   - no tracked file has uncommitted changes.
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { ARTIFACTS, nonEmptyFile } from './artifacts.ts';
import { type CheckResult, fail, pass } from './check.ts';
import type { Exec } from './exec.ts';
import { roundProblems } from './review-media.ts';
import { head, status } from './worktree.ts';


/** The last non-blank line of a file, without trailing whitespace, or '' if none. */
export function lastLine(path: string): string {
  if (!existsSync(path)) return '';
  const lines = readFileSync(path, 'utf8')
    .split(/\r?\n/)
    .filter(line => line.trim() !== '');
  return (lines.at(-1) ?? '').trimEnd();
}

/** Checks the handoff's files and formats; the gate still decides readiness at HEAD. */
export function checkHandoff(dir: string, round: number): CheckResult {
  const problems = [ARTIFACTS.handoff, ARTIFACTS.explorationLog]
    .filter(name => !nonEmptyFile(join(dir, name)))
    .map(name => `${name} is missing or empty`);
  const numberedLog = ARTIFACTS.explorationRoundLog(round);
  if (existsSync(join(dir, numberedLog))) {
    problems.push(`${numberedLog} is present. Keep only ${ARTIFACTS.explorationLog} for this round.`);
  }
  const readLast = (name: string): string => {
    const path = join(dir, name);
    return nonEmptyFile(path) ? lastLine(path) : '';
  };
  const verdict = readLast(ARTIFACTS.roundStatus);
  if (verdict !== 'NOT_READY' && !/^READY [0-9a-fA-F]{40}$/.test(verdict)) {
    const problem = verdict === '' ? 'is missing or empty' : 'has a malformed status';
    problems.push(`${ARTIFACTS.roundStatus} ${problem}. It must end with NOT_READY or READY followed by a full 40-character commit SHA.`);
  }
  if (verdict !== 'NOT_READY' && !/^[0-9a-f]{40}$/i.test(readLast(ARTIFACTS.testedRevision))) {
    problems.push(`${ARTIFACTS.testedRevision} must end with a full 40-character commit SHA for READY. If you tested no commit, write NOT_READY without recording a tested revision.`);
  }
  if (problems.length === 0) return pass();
  const evidence = roundProblems(dir, round);
  if (evidence !== 'none') problems.push(evidence);
  return fail(problems);
}

/** Why acceptance has not converged at the current HEAD; empty when it has. */
export function convergenceReasons(exec: Exec, evidenceDir: string): string[] {
  const current = head(exec);
  if (!current) return ['local HEAD could not be resolved'];
  const reasons: string[] = [];
  const roundStatus = lastLine(join(evidenceDir, ARTIFACTS.roundStatus));
  if (roundStatus === '') {
    reasons.push(`the tester recorded no round status in ${ARTIFACTS.roundStatus}`);
  } else if (roundStatus !== `READY ${current}`) {
    reasons.push(`the tester's round status is '${roundStatus}', not 'READY ${current}'`);
  }
  const tested = lastLine(join(evidenceDir, ARTIFACTS.testedRevision));
  if (tested !== current) reasons.push(`${ARTIFACTS.testedRevision} names '${tested}', not '${current}'`);
  for (const name of [ARTIFACTS.explorationLog, ARTIFACTS.handoff]) {
    if (!nonEmptyFile(join(evidenceDir, name))) reasons.push(`${name} is missing or empty`);
  }
  const changes = status(exec, ['--untracked-files=no']);
  if (changes === undefined) reasons.push('could not inspect tracked changes');
  else if (changes !== '') reasons.push('tracked files have uncommitted changes');
  return reasons;
}

export interface Round {
  /** Acceptance round number. */
  round: number;
  /** Whether this is the last round allowed. */
  last: boolean;
}

/**
 * Starts a round: the gate must judge only evidence written in this round, so the previous
 * round's status and handoff are cleared. Advancing archives the prior exploration log,
 * while a resume keeps the current log in place. The tested revision, findings and retest
 * reason remain available to the tester.
 */
export function startRound(evidenceDir: string, previousRound: string, rounds: number): Round {
  rmSync(join(evidenceDir, ARTIFACTS.roundStatus), { force: true });
  rmSync(join(evidenceDir, ARTIFACTS.handoff), { force: true });
  // The first iteration has no previous output; anything that is not a round number means none.
  const previous = previousRound.trim();
  const round = /^[0-9]+$/.test(previous) ? Number(previous) + 1 : 1;
  const recorded = Number(readText(join(evidenceDir, ARTIFACTS.roundNumber)).trim() || '0');
  const log = join(evidenceDir, ARTIFACTS.explorationLog);
  const archive = join(evidenceDir, ARTIFACTS.explorationRoundLog(recorded));
  if (round > recorded && existsSync(log) && !existsSync(archive)) renameSync(log, archive);
  return { round, last: round >= rounds };
}

export interface Gate {
  ready: boolean;
  /** Whether the implementor fixes the findings now: not ready, and not the last round. */
  fix: boolean;
  reasons: string;
}

export function checkGate(exec: Exec, evidenceDir: string, last: boolean): Gate {
  const reasons = convergenceReasons(exec, evidenceDir);
  const ready = reasons.length === 0;
  return { ready, fix: !(ready || last), reasons: reasons.map(reason => `- ${reason}`).join('\n') };
}

/** Clear the reason already consumed by the tester before starting the next fix. */
export function clearRetestReason(evidenceDir: string): void {
  rmSync(join(evidenceDir, ARTIFACTS.retestReason), { force: true });
}

export interface Progress {
  progressed: boolean;
  /** Whether the round pushes the fix and the next round retests it. */
  push: boolean;
}

/**
 * After the implementor's fix: did it move the tested revision, leave tracked changes, or write a
 * retest reason? A fix that did none of these ends the
 * rounds, because another tester round could only repeat the last one.
 */
export function checkProgress(exec: Exec, evidenceDir: string, fix: boolean): Progress {
  if (!fix) return { progressed: true, push: false };
  const tested = lastLine(join(evidenceDir, ARTIFACTS.testedRevision)).replace(/\s/g, '');
  const current = head(exec);
  const changes = status(exec, ['--untracked-files=no']);
  // A git failure must not read as progress, or the workflow would push and retest.
  if (current === undefined || changes === undefined) {
    throw new Error('could not inspect the worktree to decide whether the acceptance fix made progress');
  }
  const progressed =
    current !== tested || changes !== '' || nonEmptyFile(join(evidenceDir, ARTIFACTS.retestReason));
  return { progressed, push: progressed };
}

const GENERATED_HEADING = "# Acceptance didn't end ready";

export interface Finalized {
  /** Whether acceptance converged: the run's verdict. */
  ready: boolean;
  status: 'ACCEPTANCE_COMPLETE' | 'ACCEPTANCE_FAILED';
  message: string;
}

/** Reads the two files back, so a write that did not land fails the step that made it. */
function readBack(evidenceDir: string, expected: Finalized['status']): void {
  const problems: string[] = [];
  if (!nonEmptyFile(join(evidenceDir, ARTIFACTS.handoff))) problems.push('acceptance handoff is missing or empty');
  const written = lastLine(join(evidenceDir, ARTIFACTS.preparationStatus));
  if (written !== expected) problems.push(`acceptance preparation status is '${written}', not '${expected}'`);
  if (problems.length > 0) throw new Error(problems.join('\n'));
}

function recordedRound(dir: string): number | undefined {
  const index = readText(join(dir, ARTIFACTS.roundNumber)).trim();
  return /^[1-9]\d*$/.test(index) ? Number(index) : undefined;
}

function failedHandoffHeading(round: number | undefined): string {
  if (round === undefined) return GENERATED_HEADING;
  return `${GENERATED_HEADING} after ${round} ${round === 1 ? 'round' : 'rounds'}`;
}

export function recordAcceptanceFailure(dir: string, problems: string, push = false): void {
  const round = recordedRound(dir);
  recordStep(dir, 'acceptance', { ok: false, round, push, problems, remaining: 'Review the acceptance failure before merging.' });
}

/**
 * Writes acceptance-preparation-status.txt. On failure it also writes a short
 * acceptance-handoff.md, keeping any tester-written handoff as acceptance-handoff-tester.md.
 * Reads both files back and throws when either is wrong. Safe to rerun.
 */
export function finalize(exec: Exec, evidenceDir: string): Finalized {
  const reasons = convergenceReasons(exec, evidenceDir);
  const { acceptance } = readJson<Record<string, StepResult>>(join(evidenceDir, 'step-results.json'), {});
  if (nonEmptyFile(join(evidenceDir, 'acceptance-stop.txt'))) reasons.push('Acceptance ended on a blocked fix or failed push; see step-results.json');
  const current = head(exec);
  mkdirSync(evidenceDir, { recursive: true });
  const statusFile = join(evidenceDir, ARTIFACTS.preparationStatus);
  if (reasons.length === 0) {
    writeFileSync(statusFile, 'ACCEPTANCE_COMPLETE\n');
    readBack(evidenceDir, 'ACCEPTANCE_COMPLETE');
    return {
      ready: true,
      status: 'ACCEPTANCE_COMPLETE',
      message: `acceptance preparation complete at ${current ?? ''}`,
    };
  }
  const handoff = join(evidenceDir, ARTIFACTS.handoff);
  const testerHandoff = join(evidenceDir, ARTIFACTS.testerHandoff);
  // A rerun must not move its own earlier handoff over the tester's, so only a handoff
  // without the generated heading is kept as the tester's.
  if (nonEmptyFile(handoff) && !readFileSync(handoff, 'utf8').startsWith(GENERATED_HEADING)) {
    renameSync(handoff, testerHandoff);
  }
  if (!acceptance) recordAcceptanceFailure(evidenceDir, reasons.join('\n'));
  const reasonLines = reasons.map(reason => `- ${reason}\n`).join('');
  const round = acceptance?.round ?? recordedRound(evidenceDir);
  const lines = [
    `${failedHandoffHeading(round)}\n`,
    `Local HEAD: ${current ?? 'unknown'}\n`,
    `Reasons:\n\n${reasonLines}`,
    `Open findings: ${join(evidenceDir, ARTIFACTS.findings)}`,
    `Unresolved assumptions: ${join(evidenceDir, ARTIFACTS.decisions)}`,
  ];
  if (nonEmptyFile(testerHandoff)) lines.push(`Tester handoff: ${testerHandoff}`);
  writeFileSync(handoff, `${lines.join('\n')}\n`);
  writeFileSync(statusFile, 'ACCEPTANCE_FAILED\n');
  readBack(evidenceDir, 'ACCEPTANCE_FAILED');
  return {
    ready: false,
    status: 'ACCEPTANCE_FAILED',
    message: `acceptance preparation failed; wrote ${handoff}\n${reasonLines}`,
  };
}
