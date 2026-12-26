# Spec Delta

## ADDED Requirements

### Requirement: A retest note names only what the next round can test
Before it writes a retest note, an acceptance fix SHALL compare the live runs acceptance has used with those the test plan allows it. The note SHALL NOT ask for a retest that needs a live run that is not left, or a decision or permission from the person. The fix SHALL record such a retest in the decision log as a decision the person has to make.

#### Scenario: Live runs are used up
- **WHEN** the only finding left needs a live retest, acceptance has used every live run the plan allows, and the fix changed nothing
- **THEN** the fix writes no retest note, the decision log names the retest and what the person can decide, the rounds end, and the review page shows the decision

#### Scenario: Live run left
- **WHEN** a finding needs a live retest after the fix repaired the test's setup, and acceptance has one live run left
- **THEN** the fix names the retest in the note, and the next round runs it

#### Scenario: One of two retests can run
- **WHEN** one finding needs a local retest and another needs a live run that is not left
- **THEN** the note names only the local retest, and the decision log names the other

#### Scenario: Fix also changed the product
- **WHEN** the fix committed a product change, and another finding needs the person's permission
- **THEN** the next round tests the product change, and the note does not ask for the retest that needs permission

### Requirement: Acceptance runs no automated suites
The tester SHALL NOT run automated suites, linters or the project's validator. The implement step and CI run them. A test plan SHALL NOT assign them to acceptance, whether the define plugin or triage writes it.

#### Scenario: Plan wants the suite run on the final code
- **WHEN** the person wants the automated suite to run again on the final code while the test plan is written
- **THEN** the plan says the implement step or CI runs it, and the acceptance envelope does not list it

#### Scenario: Older plan assigns a suite to acceptance
- **WHEN** a test plan tells acceptance to rerun an automated suite
- **THEN** the tester does not run it, and its exploration log says so

## MODIFIED Requirements

### Requirement: The implementor fixes a round that did not converge
When a round is not ready and not the last, the implementor SHALL fix the findings, reading the round's CI report as well as the tester's. When the fix merges in the base branch, it SHALL check what the base branch changed, fix what the change now needs, and name in `acceptance-retest-reason.txt` the features those changes could affect that the next round can test. The first round's fix SHALL continue the implementor's session from the pull request step, and each later round's fix SHALL continue the earlier fix's session.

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
