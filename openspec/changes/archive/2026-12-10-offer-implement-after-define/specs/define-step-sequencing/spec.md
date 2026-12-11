# Spec Delta

## MODIFIED Requirements

### Requirement: Each step ends with an instruction to call next_step
The system SHALL tell the agent, with every step it returns, to call `next_step` when the step is complete.

#### Scenario: A middle step
- **WHEN** a step other than the last is returned
- **THEN** its text tells the agent to call `next_step` with the change name as its final action

#### Scenario: The last step
- **WHEN** the returned step is the last one
- **THEN** its text says that the next `next_step` call validates the change and commits its documents, that the call turns publishing off when the step says so, and that the agent then carries out the rest of the step

## ADDED Requirements

### Requirement: The user is asked how to proceed
In `approach-review`, the agent SHALL present the review's findings and discuss them as before, and SHALL ask the user how to proceed along with the approval of the updates, or on its own when there is nothing to update, listing the choices that fit the checkout with the recommended one first. It SHALL apply the approved updates after the answer, then carry out the choice.

#### Scenario: Findings and the question
- **WHEN** the approach review's findings have been presented
- **THEN** the agent asks for approval of the updates and for the choice of how to proceed, before it changes any document

#### Scenario: Nothing to update
- **WHEN** the approach review leaves no update to make
- **THEN** the agent asks only how to proceed

### Requirement: The choices fit the checkout
On the default branch, with a detached HEAD, or when the default branch cannot be told, the choices SHALL be implement on a new branch, recommended, and write and stop. On any other branch they SHALL be implement on a new branch off this one, recommended, implement on this branch, which says it detaches the checkout, and write and stop.

#### Scenario: On the default branch
- **WHEN** the define reaches the question on the default branch
- **THEN** the choices are implement on a new branch, then write and stop

#### Scenario: On a feature branch
- **WHEN** the define reaches the question on `feature/x`
- **THEN** the choices are implement on a new branch off `feature/x`, then implement on `feature/x`, saying it detaches the checkout, then write and stop

### Requirement: A new branch is named after the change
A new branch SHALL take the change's name. When a local branch or a branch on `origin` already has that name, it SHALL take the change's name with the first free number added, starting at 2. The choice SHALL show the name.

#### Scenario: Name taken by the current branch
- **WHEN** the checkout is on a branch named `add-dark-mode` and the change is `add-dark-mode`
- **THEN** the new branch off this one is named `add-dark-mode-2`

### Requirement: Implement on a new branch leaves the checkout where it was
For implement on a new branch, the agent SHALL create the branch at the current commit, finish the define on it with publishing off, then return the checkout to the branch or commit it was on. The change folder SHALL be as that branch or commit has it, without the new commit, and other work SHALL stay as it was. The agent SHALL NOT delete files to clear the folder.

#### Scenario: On main
- **WHEN** the user chooses implement on a new branch on `main`
- **THEN** the new branch holds one commit with only the change folder, `main` does not move, the checkout is on `main` without the change folder, and other uncommitted work is unchanged

#### Scenario: A define resumed after its folder was committed
- **WHEN** an earlier commit on `main` already holds part of the change folder and the user chooses implement on a new branch
- **THEN** the checkout is on `main` with the folder as `main` has it committed, and the new branch holds the finished documents

#### Scenario: The checkout cannot return
- **WHEN** a committed file changed after the commit, so git refuses to switch back
- **THEN** the agent reports the commit, the branch that holds it and git's message, and does not launch

### Requirement: A failed finish on a new branch is undone
When the finish fails on a new branch, the agent SHALL return the checkout to where it was and delete the new branch before it reports. Before it retries, it SHALL create the branch again.

#### Scenario: A hook rejects the commit
- **WHEN** a commit hook rejects the commit on the new branch
- **THEN** the checkout is back where it was, the new branch is gone, and the agent reports the failure

#### Scenario: The retry after a rejected commit
- **WHEN** the problem is fixed and the agent finishes the define again
- **THEN** the commit is on the new branch, created again, and `main` does not move

### Requirement: Implement on a new branch off this one keeps the checkout
For implement on a new branch off this one, the agent SHALL finish the define on the current branch with publishing off, and SHALL leave the checkout on that branch.

#### Scenario: On a feature branch
- **WHEN** the user chooses implement on a new branch off `feature/x`
- **THEN** `feature/x` holds the commit, nothing is pushed, and the checkout is still on `feature/x`

### Requirement: Implement on this branch detaches the checkout
For implement on this branch, the agent SHALL finish the define on the current branch with publishing off, then detach the checkout at that commit, keeping its files, index and uncommitted work. When the detach fails, the agent SHALL report it and SHALL NOT launch.

#### Scenario: Detached after the commit
- **WHEN** the user chooses implement on `feature/x`
- **THEN** `feature/x` holds the commit, nothing is pushed, the checkout is on no branch at that commit, and uncommitted work is unchanged

### Requirement: A detached checkout is put back or reported
After implement on this branch detached the checkout, when the launch stops without starting a run, the agent SHALL switch the checkout back onto the branch before it reports. When a run starts, the agent SHALL say that the checkout is detached and that the user switches back to the branch after the run.

#### Scenario: The launch stops after the detach
- **WHEN** the launch for `feature/x` stops because a role is unbound
- **THEN** the checkout is on `feature/x` again, and the agent gives the launch's reason

#### Scenario: The run starts after the detach
- **WHEN** the run on `feature/x` starts
- **THEN** the agent says the checkout is detached and to switch back to `feature/x` after the run

### Requirement: A saved preference answers the question
When the user's saved instructions or memory say how to proceed after a define, the agent SHALL take the choice they name without asking how to proceed and SHALL say in one line which choice it took. It SHALL still ask for approval of the review's updates. A preference for a new branch SHALL mean the new-branch choice that fits the checkout. When the saved choice fits none of the choices, the agent SHALL ask.

#### Scenario: Always a new branch, on a feature branch
- **WHEN** the user's memory says to always implement on a new branch and the checkout is on `feature/x`
- **THEN** the agent does not ask how to proceed, takes implement on a new branch off `feature/x`, and says so in one line

#### Scenario: A preference and an update to approve
- **WHEN** the user's memory says to always implement on a new branch and the review's findings call for a change to the design
- **THEN** the agent asks for approval of the update, does not ask how to proceed, and changes no document before the approval

#### Scenario: A preference that does not fit
- **WHEN** the user's instructions say to always implement on the current branch and the checkout is on the default branch
- **THEN** the agent asks how to proceed

### Requirement: Nothing to choose skips the question
When the repository has no commit yet, has no `origin`, or the `implement-on-archon` skill is not available in the session, the agent SHALL NOT ask how to proceed and SHALL finish with write and stop, whatever a saved preference says. It SHALL still ask for approval of the review's updates. Without the skill, it SHALL say in one line that the codagent-archon plugin would offer to implement the change.

#### Scenario: No implement skill
- **WHEN** the session has the define plugin but not codagent-archon
- **THEN** the agent does not ask how to proceed, finishes with write and stop, and mentions codagent-archon in one line

#### Scenario: No commit yet
- **WHEN** the repository has no commit
- **THEN** the agent does not ask how to proceed and finishes with write and stop

#### Scenario: No origin
- **WHEN** the repository has no `origin` and the user's memory says to always implement on a new branch
- **THEN** the agent does not ask how to proceed and finishes with write and stop

### Requirement: The agent launches the implementation
After an implement choice, the agent SHALL run `implement-on-archon` in the same session without asking again: on the new branch from the default branch, or on the current branch after a detach, with no base; or on the new branch with the current branch as its base. When the launch stops, the agent SHALL say the change is defined, name the branch that holds it, and give the launch's reason.

#### Scenario: Launch after a new branch from main
- **WHEN** the define finished on a new branch `add-dark-mode` from `main`
- **THEN** the agent runs `implement-on-archon` for the change on `add-dark-mode` without another question

#### Scenario: Launch off a feature branch
- **WHEN** the define finished on `feature/x` with implement on a new branch off this one
- **THEN** the agent runs `implement-on-archon` for the change with the new branch's name and `feature/x` as its base

#### Scenario: The launch stops
- **WHEN** the launch refuses because a role is unbound
- **THEN** the agent says the change is defined and committed, names the branch that holds it, and gives the launch's reason
