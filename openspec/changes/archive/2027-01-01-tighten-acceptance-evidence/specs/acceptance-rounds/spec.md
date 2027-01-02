# Spec Delta

## ADDED Requirements

### Requirement: A prediction is saved before the result is seen
The tester SHALL report a prediction only when it saved that prediction in the exploration log before the result reached it. When it had already seen the result, it SHALL report a comparison of the expected and observed values instead. A comparison SHALL be an acceptable record of a check.

#### Scenario: Prediction first
- **WHEN** the tester predicts that an import creates three records, saves that in the log, and then runs the import
- **THEN** the log reports a prediction and the observed count

#### Scenario: Result came with the inputs
- **WHEN** one command returns the inputs and the results of six cases, and the tester then picks two of them to report
- **THEN** the log and the evidence report a comparison for those two, and do not say that the tester predicted them

#### Scenario: Wrong prediction
- **WHEN** the saved prediction was three records and the import creates four
- **THEN** the log keeps the prediction as it was saved, next to the observed value

### Requirement: An answer the plan holds back stays unread until the tester has its own
When the test plan asks for a result made without the expected answer, the tester SHALL read the plan before the other approved artifacts. It SHALL leave each file that the plan says holds the answer unread, and SHALL NOT fetch the real result, until it has saved its own result in the exploration log. It SHALL then read those files in full.

#### Scenario: Answer is in an approved document
- **WHEN** the plan asks the tester to classify five cases before reading the expected classes in the design
- **THEN** the tester saves its own classes, then reads the whole design and compares them

#### Scenario: Real results are available from a command
- **WHEN** the same check's real results can be listed with a command
- **THEN** the tester does not run that command until its own result is saved

#### Scenario: Plan holds nothing back
- **WHEN** the plan does not ask for a result made without the expected answer
- **THEN** the tester reads every approved artifact in full before it tests

### Requirement: A check whose answer was seen first counts as not made
When the tester saw the expected answer or the real result before it saved its own, from any source, a check that asked for an unaided result SHALL count as not made. The exploration log and the handoff SHALL say so and name where the answer was seen, without repeating the answer. That alone SHALL NOT keep an ordinary acceptance round from being ready. It SHALL leave a retest the person asked for not ready.

#### Scenario: Diff showed the answer
- **WHEN** the tester read a diff that shows the expected answer before it saved its own result
- **THEN** the log and the handoff name the check as not made and say the diff showed the answer, and neither repeats the answer
- **AND** the round can still be ready

#### Scenario: Another round runs anyway
- **WHEN** round 1 left such a check not made, and a defect starts round 2
- **THEN** round 2's tester makes the check, and does not read the answer first

#### Scenario: Person asked for the retest
- **WHEN** the person chose Retest for a journey that asks for an unaided result, and the tester saw the answer first
- **THEN** the retest is not ready, and the reason says why

### Requirement: What the product tells the user is checked against what happens
When a check shows text that tells the user what the product did, will do or offers, the tester SHALL compare the text with what happens. A false statement SHALL be a finding.

#### Scenario: Choice is described wrongly
- **WHEN** a command offers a choice that says it keeps the current branch, and picking it creates a new branch
- **THEN** the tester reports a finding, even when the repository ends in the approved state

#### Scenario: Success message is false
- **WHEN** a command says it saved the file, and the file did not change
- **THEN** the tester reports a finding

### Requirement: Problems inside a trial's own run are recorded
After a check runs a workflow, the tester SHALL look in that run's records for failed steps, repairs and fallbacks, even when the run passed, and SHALL record each one in the exploration log. One SHALL be a finding only when it is a defect of the change by the standard the tester uses for any other behavior.

#### Scenario: Fallback covered up a failed check
- **WHEN** a trial's run passes, and in it a check failed, its repair failed, and a script supplied the result instead
- **THEN** the exploration log records the failed check, the failed repair and the fallback, with where the run shows them

#### Scenario: Recovery is the approved behavior
- **WHEN** the specs say that a script fills in what a step leaves out, and the trial's run shows it doing so
- **THEN** the log records it as an observation, and it is not a finding

#### Scenario: Change broke the step
- **WHEN** a step of the trial's run fails because of the change, and a fallback hides the failure from the final output
- **THEN** the tester reports a finding

### Requirement: Usage reporting is off when only local effects are allowed
When the test plan allows only local effects, the tester SHALL turn off a tool's usage reporting and update checks before its first call to the tool, including calls that only show its version or help.

#### Scenario: Tool reports usage by default
- **WHEN** the plan allows only local effects, and a third-party tool documents a setting that turns off its usage reporting
- **THEN** the tester's first call to the tool already has that setting

### Requirement: A possible usage report does not hold the round back
When a tool may have sent a usage report although only local effects were allowed, the tester SHALL record that in the exploration log and the handoff. That alone SHALL NOT keep the round from being ready.

#### Scenario: Notice appears on the first call
- **WHEN** a tool's first output says that usage reporting is on, the tester turns it off, and every check then passes
- **THEN** the log and the handoff say that the first call may have sent a report, and the round can be ready

### Requirement: A fix does not repeat a round to settle the past
An acceptance fix SHALL NOT ask for a retest to settle something about a past run that a repeat cannot show. It SHALL record what stays unknown in the decision log, and SHALL put it as a decision for the person only when there is something to choose.

#### Scenario: Unknown whether data was sent
- **WHEN** the only concern left is whether a tool sent a usage report in round 1, and the fix changes nothing
- **THEN** the fix writes no retest note, and the decision log says what stays unknown without asking the person to decide

#### Scenario: Repeat can still answer something
- **WHEN** the fix repaired a setup problem that kept round 1 from a required check
- **THEN** the retest note names that check

## MODIFIED Requirements

### Requirement: The tester reads in full what its checks depend on
The tester SHALL read in full the change's approved artifacts and every document or diff a check made by reading covers, except that a file holding an answer the test plan holds back SHALL wait until the tester has saved its own result. Text SHALL count as read only when it reached the tester. When a reply is cut short, the tester SHALL read the missing part before it relies on the text or reports the check as made. Search hits, selected lines and a saved copy SHALL NOT count as reading. Other output MAY be capped or cut.

#### Scenario: Reply is cut short
- **WHEN** the plan asks the tester to compare what fifteen files say, and the reply with their text is cut after the first part
- **THEN** the tester reads the rest of the files before it reports the check as made

#### Scenario: Diff is cut short
- **WHEN** the check compares a prompt with its version on the base branch, and the middle of the diff is cut
- **THEN** the tester reads the missing part of the diff before it says that no rule was lost

#### Scenario: Approved spec is cut
- **WHEN** the tester prints the change's specs together with the diff, and the cut falls inside a spec
- **THEN** the tester reads the missing part of the spec before it decides what to check

#### Scenario: Saved copy holds the full text
- **WHEN** a command's saved output holds the full text of a document, and only part of it reached the tester
- **THEN** the document does not count as read

#### Scenario: Only search hits were seen
- **WHEN** the check is that no rule was lost from a document, and the tester has only searched it for a few phrases
- **THEN** the tester does not report the check as made

#### Scenario: Long log
- **WHEN** a build prints a long log, and the tester only needs its last lines
- **THEN** the tester may cap the output

#### Scenario: Plan holds an answer back
- **WHEN** the plan asks for a result made without the expected answer, which the design holds
- **THEN** the tester reads the other approved artifacts in full, and reads the design in full once its own result is saved

### Requirement: The handoff accounts for every required check
The handoff of each acceptance round SHALL say, for every required check, which round made it, or that it is still open and why. An earlier round SHALL be named only when nothing since then affects its result. A reason SHALL be one the tester could not change, such as a used-up allowance or a missing credential, that a check was inconclusive after its repeat or with no repeat allowed, with its evidence, or that the answer to a check that asked for an unaided result was seen first.

#### Scenario: Check never made
- **WHEN** the rounds end, and no round made the live trial the plan asked for because its live runs were used up
- **THEN** the last handoff names that check as not made and gives the reason

#### Scenario: Check made in an earlier round
- **WHEN** round 1 made a required check and round 2 only retested a fix
- **THEN** round 2's handoff names the check and says round 1 made it

#### Scenario: Check still inconclusive
- **WHEN** a check that runs an agent was inconclusive, and so was its repeat
- **THEN** the handoff names the check as not made, and says what was wrong with each session

#### Scenario: Answer was seen first
- **WHEN** the tester read the expected answer before it saved its own result for a check that asked for an unaided one
- **THEN** the handoff names the check as not made and says where the answer was seen

### Requirement: An unexplained open check keeps an ordinary round from being ready
In an ordinary acceptance round, the tester SHALL NOT report ready, before the CI wait or in the handoff, while a required check is open without an accepted reason. An accepted reason is a constraint outside the run's control, an agent check that is still inconclusive after its repeat or with no repeat allowed, or a check that asked for an unaided result and whose answer was seen first. That the round retested only a fix, or that its exploration budget ran out, SHALL NOT be an accepted reason.

#### Scenario: Tester could still make the check
- **WHEN** the tester is about to report ready, and a required check it can make is still open
- **THEN** it makes the check before it ends its step

#### Scenario: Check left open without an accepted reason
- **WHEN** the tester ends its step with a required check still open, and the only reason is that the round was about the fix
- **THEN** the round is not ready, and the reason names the check
- **AND** when rounds remain, the fix step learns of the open check, so the next round can make it

#### Scenario: Check blocked from outside
- **WHEN** a required check is open because it needs a credential the run does not have, and nothing else is wrong
- **THEN** the round can be ready, and the handoff names the check with that reason

#### Scenario: Retest the person asked for
- **WHEN** a retest's journeys pass, and acceptance had left another required check open
- **THEN** the open check does not keep the retest from being ready

#### Scenario: Answer was seen first
- **WHEN** the only open check asked for an unaided result, and the tester had already seen the answer
- **THEN** the round can be ready, and the handoff names the check with that reason
