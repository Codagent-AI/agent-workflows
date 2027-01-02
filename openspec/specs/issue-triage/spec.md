# issue-triage Specification

## Purpose
Sorts the issues of this repository without the maintainer doing it by hand. Each triaged issue gets a type, a priority and a phase, and links to issues it duplicates or relates to. It runs in the cloud on the maintainer's Claude subscription, and is safe to run on issue text that anyone can write.

## Requirements

### Requirement: New issues from people with write access are triaged automatically
The system SHALL triage an issue when it is opened by a person with write access to the repository. It SHALL NOT start by itself for an issue opened by anyone else, including a bot.

#### Scenario: Maintainer opens an issue
- **WHEN** a person with write access opens an issue
- **THEN** triage runs for that issue without anyone asking

#### Scenario: Factory files an issue
- **WHEN** a factory run files an issue through the maintainer's account
- **THEN** triage runs for that issue

#### Scenario: Several issues opened together
- **WHEN** several issues are opened within a few seconds by a person with write access
- **THEN** every one of them is triaged

#### Scenario: Outsider opens an issue
- **WHEN** a person without write access opens an issue
- **THEN** nothing is triaged, no subscription usage is spent, and no run is reported as failed

#### Scenario: Bot opens an issue
- **WHEN** a bot or app account opens an issue
- **THEN** nothing is triaged and no run is reported as failed

### Requirement: The triage label starts triage
The system SHALL triage an issue, whoever opened it, when a person with write access adds the `triage` label to it. A label added by anyone else MUST NOT start triage.

#### Scenario: Maintainer marks an outsider's issue
- **WHEN** a person with write access adds `triage` to an issue opened by someone without write access
- **THEN** triage runs for that issue

#### Scenario: Issue triaged before
- **WHEN** a person with write access adds `triage` to an issue that was already triaged
- **THEN** triage runs for that issue again

#### Scenario: Another label is added
- **WHEN** any label other than `triage` is added to an issue
- **THEN** triage does not run

#### Scenario: Person without write access adds the label
- **WHEN** a person who can label issues but has no write access adds `triage`
- **THEN** the issue is not triaged

### Requirement: The triage label is removed when triage finishes
The system SHALL remove the `triage` label after it has applied a result, so the label can be added again. When triage fails, the label MUST stay.

#### Scenario: Triage succeeds
- **WHEN** triage finishes for an issue that carries `triage`
- **THEN** the issue no longer carries `triage`

#### Scenario: Triage fails
- **WHEN** triage fails for an issue that carries `triage`
- **THEN** the issue still carries `triage`

### Requirement: Triage can be run by hand for one issue
The system SHALL let a person with write access run triage for one issue by its number. A number that does not belong to an issue in this repository, such as a pull request's, MUST be refused before Claude runs.

#### Scenario: Issue opened before triage existed
- **WHEN** the maintainer runs triage by hand with the number of an older open issue
- **THEN** that issue is triaged the same way as a new one

#### Scenario: Pull request number
- **WHEN** the maintainer runs triage by hand with a pull request's number
- **THEN** the run fails, says the number is not an issue, and changes nothing

#### Scenario: Run from another branch
- **WHEN** someone runs triage by hand from a branch other than the default branch
- **THEN** nothing is triaged

### Requirement: Triage checks the issue against the code
The system SHALL check what an issue reports against the repository's code on the default branch, taking the issue's comments into account. It SHALL add `looks fixed` when the code already resolves the issue and `partly fixed` when it resolves part of it. It MUST add neither when it found no fix, or when the issue already has one of them.

#### Scenario: Fixed by another change
- **WHEN** an issue reports a problem that a merged change has since resolved
- **THEN** it gets `looks fixed` and stays open

#### Scenario: One of two problems fixed
- **WHEN** an issue reports two problems and the code resolves one of them
- **THEN** it gets `partly fixed`

#### Scenario: Comment reports the fix did not hold
- **WHEN** a comment on the issue says an earlier fix did not work, and the code has not changed since in a way that resolves it
- **THEN** it does not get `looks fixed`

#### Scenario: Problem still there
- **WHEN** the code still behaves as the issue reports
- **THEN** it gets neither label

### Requirement: Every triaged issue has a type, a priority and a phase
After triage succeeds, an issue SHALL carry at least one label from each group. When triage fills a group, it MUST add exactly one label from it. The groups are type (`bug`, `enhancement`, `documentation`, `question`), priority (`priority: high`, `priority: medium`, `priority: low`) and phase (`phase: define`, `phase: build`, `phase: review`, `phase: n/a`).

#### Scenario: Unlabelled issue
- **WHEN** an issue with no labels is triaged
- **THEN** it ends up with exactly one type, one priority and one phase label

#### Scenario: Issue outside the three phases
- **WHEN** an issue about setup, docs or releases is triaged
- **THEN** it gets `phase: n/a`

#### Scenario: Label does not exist yet
- **WHEN** triage chooses a label the repository does not have
- **THEN** the label is created and added to the issue

### Requirement: Phase says which part of the workflow the issue is about
The system SHALL choose `phase: define` for planning a change up to the launch of its run, `phase: build` for what the factory does on its own, and `phase: review` for the person's part after the build.

#### Scenario: Planning problem
- **WHEN** an issue reports that defining a change refuses an existing change folder
- **THEN** it gets `phase: define`

#### Scenario: Acceptance testing problem
- **WHEN** an issue reports that the factory's acceptance testing passed something it did not check
- **THEN** it gets `phase: build`

#### Scenario: Review page problem
- **WHEN** an issue reports that a decision answered on one review page is asked again on the next
- **THEN** it gets `phase: review`

#### Scenario: Setup problem with a tool from one phase
- **WHEN** an issue reports that a planning tool is unavailable right after setup installs it
- **THEN** it gets `phase: n/a`

### Requirement: Priority goes by consequence
The system SHALL choose the priority from the harm that is still unfixed. High MUST be kept for harm that happened or that normal use will cause: lost work, a broken result, a security problem, a wrong answer about whether a change works, or a blocker without a workaround. Medium covers wasted time or cost, failures with a workaround, and unconfirmed serious harm. Low covers the rest. When in doubt, the lower one SHALL be chosen.

#### Scenario: Misleading result
- **WHEN** an issue reports that testing passed a change that misbehaves for users
- **THEN** it gets `priority: high`

#### Scenario: Defect caught after testing passed it
- **WHEN** an issue reports that testing passed a real defect and the person found it later
- **THEN** it gets `priority: high`

#### Scenario: Serious but unconfirmed
- **WHEN** an issue describes serious harm that was not seen and needs unusual conditions
- **THEN** it gets `priority: medium`

#### Scenario: Overstated record of a right result
- **WHEN** an issue reports that evidence overstated how a check was done, and the check's result was right
- **THEN** it gets `priority: medium`

#### Scenario: Serious part already fixed
- **WHEN** an issue reports lost work and a cosmetic problem, and the code already prevents the lost work
- **THEN** it gets `priority: low`

#### Scenario: Wasted round
- **WHEN** an issue reports a run that repeated a round it did not need and still finished correctly
- **THEN** it gets `priority: medium`

#### Scenario: Small inconsistency
- **WHEN** an issue reports a wrong summary line above a record that is itself correct
- **THEN** it gets `priority: low`

### Requirement: Existing labels are kept
The system SHALL keep every label already on an issue, whoever added it, except `triage`. It MUST NOT add a label from a group that already has one.

#### Scenario: Person already set the priority
- **WHEN** an issue that carries only `priority: low` is triaged
- **THEN** it keeps `priority: low`, gets no other priority, and gets a type and a phase

#### Scenario: Group decided again
- **WHEN** the maintainer removes an issue's phase label and adds `triage`
- **THEN** the phase is chosen again and the type and priority stay as they were

#### Scenario: Duplicate label from an earlier run
- **WHEN** an issue that carries `duplicate` is triaged again and no duplicate is found
- **THEN** the issue keeps `duplicate`

### Requirement: Duplicates of older open issues are marked
The system SHALL add the `duplicate` label when an older open issue in the repository reports the same problem. It MUST NOT mark an issue as a duplicate of itself, of a newer issue, of a closed issue or of a pull request.

#### Scenario: Same problem reported twice
- **WHEN** a new issue reports the same problem as an older open issue
- **THEN** the new issue gets `duplicate` and the older one is unchanged

#### Scenario: Same problem in a closed issue
- **WHEN** a new issue reports the same problem as an issue that is closed
- **THEN** the new issue does not get `duplicate`, and the closed issue can be linked as related

#### Scenario: Older issue closes during triage
- **WHEN** the older issue is open when triage starts and closed before the result is applied
- **THEN** the new issue does not get `duplicate`, and the older issue is linked as related

### Requirement: One comment links duplicate and related issues
The system SHALL link the duplicate and up to three related issues, open or closed, in one comment on the triaged issue. It MUST post no comment when it finds neither. The comment MUST contain no text written by Claude.

#### Scenario: Related issues found
- **WHEN** triage finds no duplicate and two related issues
- **THEN** one comment links the two issues as related

#### Scenario: Nothing found
- **WHEN** triage finds no duplicate and no related issue on an issue it has not commented on
- **THEN** no comment is posted

#### Scenario: Triaged again
- **WHEN** an issue that already has a triage comment is triaged again with different links
- **THEN** that comment shows the new links and no second comment is posted

#### Scenario: Triaged again with nothing found
- **WHEN** an issue that already has a triage comment is triaged again and nothing is found
- **THEN** that comment is removed

### Requirement: Issue text cannot widen what triage does
Issue text SHALL be treated as untrusted. Whatever it says, a run MUST only add labels from the three groups, `duplicate`, `looks fixed` and `partly fixed`, remove `triage`, and write its own comment, all on the one issue being triaged. Claude MUST be able only to read the repository's files. It MUST NOT be able to change anything, run commands or read files outside the repository.

#### Scenario: Issue asks for other actions
- **WHEN** an issue's text tells triage to close issues, add a different label or mention someone
- **THEN** none of that happens, on that issue or any other

#### Scenario: Issue asks for a file outside the repository
- **WHEN** an issue's text asks triage to read a file outside the repository
- **THEN** the read is refused

#### Scenario: Unknown label in the answer
- **WHEN** Claude's answer contains a value outside the allowed ones
- **THEN** the run fails and the issue is unchanged

#### Scenario: Linked issue does not exist
- **WHEN** Claude's answer links a number that was not among the issues it was given
- **THEN** that link is left out and the rest of the result is applied

### Requirement: Triage never changes anything else about an issue
The system SHALL NOT close, reopen, assign or edit the text of any issue.

#### Scenario: Duplicate found
- **WHEN** triage marks an issue as a duplicate
- **THEN** the issue stays open

### Requirement: A failed triage is visible and changes nothing
When Claude cannot be used or gives no usable answer, the run SHALL fail, say why, and leave the issue unchanged. A missing subscription token MUST be reported as such, with how to create one.

#### Scenario: Token missing
- **WHEN** triage starts and the subscription token is not set
- **THEN** the run fails and says which secret to add and how to create it

#### Scenario: Token expired or usage limit reached
- **WHEN** Claude refuses the run
- **THEN** the run is shown as failed and the issue is unchanged

#### Scenario: Run again after a failure
- **WHEN** the cause is fixed and the failed triage is run again
- **THEN** the issue is triaged normally

### Requirement: The run shows why it decided
The system SHALL show the chosen labels, the linked issues and a short reason in the run's summary on GitHub.

#### Scenario: Maintainer checks a decision
- **WHEN** the maintainer opens the run that triaged an issue
- **THEN** its summary shows the labels, the links and the reason
