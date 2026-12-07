# Spec Delta

## MODIFIED Requirements

### Requirement: A fresh tester explores the change each round
Each round SHALL start a fresh tester session that explores the change as a user would. A later round SHALL explore the branch's own changes since the tested revision, leaving out the commits a base merge brought in, and SHALL recheck what the fixer's retest note names. When the tested revision is missing or cannot be read, the tester SHALL explore the whole change. A problem that came from the base branch, and that the branch did not cause, SHALL NOT be a finding. A problem the branch causes SHALL be a finding wherever it shows.

#### Scenario: First round covers every user-visible spec behavior
- **WHEN** the tester runs in round 0
- **THEN** it exercises every user-visible requirement or scenario the specs add or modify at least once, and then explores further by risk

#### Scenario: Later round tests the fix
- **WHEN** the tester runs in a later round
- **THEN** it reproduces each earlier finding and sizes its exploration from the branch's own changes since the revision in `acceptance-tested-revision.txt`

#### Scenario: Base branch merged in
- **WHEN** the fix merged in the base branch, which brought in a new docs page
- **THEN** the next tester does not explore the docs page as part of the change

#### Scenario: Tested revision missing
- **WHEN** a later round starts and `acceptance-tested-revision.txt` is missing
- **THEN** the round starts, and the tester explores the whole change

#### Scenario: Retest note names a feature
- **WHEN** the fix wrote a retest note naming a command, and the branch's own changes since the tested revision touch no product file
- **THEN** the next tester reruns that command

#### Scenario: Problem from the base branch
- **WHEN** the tester finds a stale sentence that the base branch brought in and the branch did not touch
- **THEN** it is not a finding

#### Scenario: Problem the branch causes
- **WHEN** the change's new command breaks a page the base branch brought in
- **THEN** it is a finding

### Requirement: The rounds record whether acceptance converged
When the rounds end, the workflow SHALL write `acceptance-preparation-status.txt` as `ACCEPTANCE_COMPLETE` or `ACCEPTANCE_FAILED`, read it back as `ready`, and go on to the archive whether or not acceptance ended ready.

#### Scenario: Converged
- **WHEN** the gate conditions hold at the end
- **THEN** the status is `ACCEPTANCE_COMPLETE`, `ready` is true, and the archive runs

#### Scenario: Did not converge
- **WHEN** the conditions do not hold when the rounds end
- **THEN** the status is `ACCEPTANCE_FAILED`, `ready` is false, the archive and finalize still run, and the review package lists the failed acceptance as an item

### Requirement: The implementor fixes a round that did not converge
When a round is not ready and not the last, the implementor SHALL fix the findings, reading the round's CI report as well as the tester's. When the fix merges in the base branch, it SHALL check what the base branch changed, fix what the change now needs, and name in `acceptance-retest-reason.txt` the features those changes could affect. The first round's fix SHALL continue the implementor's session from the pull request step, and each later round's fix SHALL continue the earlier fix's session.

#### Scenario: Implementor triages and commits
- **WHEN** the gate reports not ready on a non-last round
- **THEN** the implementor triages the findings and commits the fix

#### Scenario: Fix reads the CI report
- **WHEN** the tester found nothing, and the round's CI found a merge conflict with the base branch after the tester's pass
- **THEN** the fix resolves the conflict in that round

#### Scenario: Fix merges in the base branch
- **WHEN** the fix merges in the base branch, which renamed a setting the change's new command reads
- **THEN** the fix updates the command and names it in the retest note

#### Scenario: Fix session carries across rounds
- **WHEN** a later round's fix runs
- **THEN** it continues the session of the earlier round's fix

#### Scenario: Last round ends at the gate
- **WHEN** the gate reports not ready on the last round
- **THEN** no fix runs and the rounds end

#### Scenario: Retest reason is cleared
- **WHEN** a fix is about to run
- **THEN** a stale `acceptance-retest-reason.txt` is removed first, so the implementor's new reason is the only one the next tester reads

### Requirement: Bad command evidence is left off the page
An entry whose full output is missing, whose excerpt is not in that output, or whose excerpt is longer than 20 lines SHALL be left off the page and listed in the page's factory item for bad acceptance evidence, not as a failed step.

#### Scenario: Excerpt not in the output
- **WHEN** an entry's excerpt does not appear in its saved output
- **THEN** the page leaves the entry out
- **AND** the factory item for bad evidence lists it

#### Scenario: Full output missing
- **WHEN** an entry's saved output is missing
- **THEN** the page leaves the entry out
- **AND** the factory item for bad evidence lists it

#### Scenario: Excerpt too long
- **WHEN** an entry's excerpt is 25 lines
- **THEN** the page leaves the entry out
- **AND** the factory item for bad evidence lists it
