// The files a run shares under `$ARTIFACTS_DIR`, by name, in one place. Agents write and read
// the same names in their prompts and .shared/*.md, and AGENTS.md lists them: rename one
// only everywhere at once.
import { existsSync, statSync } from 'node:fs';

export const ARTIFACTS = {
  blocked: 'implementation-blocked.md',
  reviewState: 'review/state.json',
  reviewBeforePr: 'review/before-pr.md',
  reviewAcceptance: 'review/acceptance.md',
  decisions: 'decision-log.md',
  disputes: 'dispute-log.md',
  complete: 'implementation-complete.md',
  evidenceDir: 'evidence',
  plannedChecklist: 'planned-checklist.md',
  evidenceProblems: 'evidence-problems.txt',
  ciDir: 'ci',
  testerScratch: '.archon/scratch/acceptance-test',
  roundStatus: 'acceptance-round-status.txt',
  testedRevision: 'acceptance-tested-revision.txt',
  explorationLog: 'exploration-log.md',
  explorationRoundLog: (round: number) => `exploration-log-round-${round}.md`,
  roundNumber: 'acceptance-round-number.txt',
  liveRuns: 'live-runs.md',
  handoff: 'acceptance-handoff.md',
  testerHandoff: 'acceptance-handoff-tester.md',
  preparationStatus: 'acceptance-preparation-status.txt',
  retestReason: 'acceptance-retest-reason.txt',
  findings: 'acceptance-findings.md',
  workItem: 'work-item.md',
  workItemUrl: 'work-item-url.txt',
  triage: 'triage.json',
  prBody: 'pr-body.md',
  prTitle: 'pr-title.txt',
  pullRequest: 'pull-request.json',
} as const;

/** A regular file with content. */
export const nonEmptyFile = (path: string): boolean =>
  existsSync(path) && statSync(path).isFile() && statSync(path).size > 0;
