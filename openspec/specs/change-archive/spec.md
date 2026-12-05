# change-archive Specification

## Purpose
Defines how the `codagent-implement-change` workflow archives the OpenSpec change after the acceptance rounds: the validation and archive, the one repair each for a failed delta and a failed archive commit, the check of the archive commit, and how a failed archive is reported without stopping the run.

## Requirements

### Requirement: The change is archived after the acceptance rounds
After the acceptance rounds end, whether or not acceptance converged, a script SHALL validate the change with `openspec validate --type change <name>` and archive it with `openspec archive <name> --yes`.

#### Scenario: Archive runs after the rounds
- **WHEN** the acceptance rounds end, converged or not
- **THEN** the script validates and archives the change, and the main specs under `openspec/specs/` take its deltas

#### Scenario: Change is already archived
- **WHEN** a resumed run finds the active change folder gone and exactly one archive folder for the change
- **THEN** the script does not archive again and uses that folder

### Requirement: Exactly one archive folder exists for the change
After the transition, the workflow SHALL require exactly one folder `openspec/changes/archive/<date>-<name>` for the change.

#### Scenario: Archive folder is missing or doubled
- **WHEN** no archive folder, or more than one, exists for the change after the transition
- **THEN** the archive fails and names the folders it found

### Requirement: A failed archive transition gets one delta repair
When validation or the archive fails, the implementor SHALL repair the change's delta once, and the script SHALL try the archive again. In a feedback round, the repair SHALL also get the reviewer's answer on the archive's red item.

#### Scenario: Delta no longer matches the current spec
- **WHEN** the archive fails because a delta no longer matches the main spec, such as a MODIFIED requirement that omits a current scenario or a header that no longer matches
- **THEN** the implementor edits only files under `openspec/changes/<name>/`, does not edit `openspec/specs/`, run `openspec archive`, move or delete folders, or commit, and the archive is tried again

#### Scenario: Failure is not a delta problem
- **WHEN** the cause is a missing tool, an existing archive folder for the change, a permission error, or a spec conflict that needs a person's decision and no answer from the reviewer settles it
- **THEN** the implementor changes nothing and reports the repair blocked, and the archive fails

#### Scenario: Reviewer settled a spec conflict
- **WHEN** the archive was blocked on a spec conflict and the reviewer's answer says how to settle it
- **THEN** the feedback round's repair edits the delta as the answer says, still only under `openspec/changes/<name>/`, and the archive is tried again

### Requirement: The archive commit holds only the archive's paths
The workflow SHALL commit the archive with only the paths the archive changed under the active change folder, the archive folder and `openspec/specs/`, and SHALL leave every other staged or unstaged change as it was.

#### Scenario: Archive is committed
- **WHEN** the transition has archived the change
- **THEN** the script commits the active change folder's removal, the new archive folder and the updated main specs, and no other path, with Agent Runner's default message: `<TICKET>: Archive change` when the change name starts with a ticket prefix and number, else `[archive] chore: archive openspec documents for <name>`

#### Scenario: Other work is in the worktree
- **WHEN** another file was staged or changed before the archive began
- **THEN** it is not committed and stays staged or changed as it was

### Requirement: A check verifies the archive commit, with one repair
A check SHALL verify the archive commit, and the implementor SHALL repair it once.

#### Scenario: Commit is verified
- **WHEN** the active change folder is gone from the worktree and the index, the archive folder exists, the commits since the archive began change exactly the archive's paths, no archive commit touches another path, and the staged and unstaged changes are the ones from before
- **THEN** the check passes and finalize runs

#### Scenario: Commit is wrong
- **WHEN** any of those conditions fails, for example because a hook rejected the script's message
- **THEN** the check names the problem, and the implementor repairs the commit once, staging and committing only the archive's paths and following the hook's output

### Requirement: A failed archive does not stop the run
When the archive still fails after its repairs, the workflow SHALL keep what the archive left and go on to finalize.

#### Scenario: Archive fails after its repairs
- **WHEN** the transition or the commit check still fails after its repair, or a repair reports it is blocked
- **THEN** the run keeps the files the archive left, finalize runs, and the review package lists the failed archive as a red item that says what failed and what is left to do

### Requirement: A feedback round reruns an archive that did not pass
When the archive had not passed, each feedback round SHALL run the archive steps again before finalize: the validation and archive, the delta repair, the archive commit, and its check and repair. When the archive had passed, a feedback round MUST NOT archive again.

#### Scenario: Archive failed before
- **WHEN** a feedback round starts and the archive had failed
- **THEN** the archive steps run again before finalize

#### Scenario: Archive still fails
- **WHEN** the archive still fails in a feedback round after its repairs
- **THEN** the next page shows the failed archive as a red item and has no Merge button

#### Scenario: Archive passed before
- **WHEN** a feedback round starts and the archive had passed
- **THEN** the round does not archive again

### Requirement: A chosen spec edit follows the archive's state
A spec edit the reviewer chose SHALL go into the change's delta when the change is not archived yet, so the archive applies it. After the archive, it SHALL go into `openspec/specs/` directly, the archived change SHALL keep the spec as it was archived, and the dispute log in the archive folder SHALL record the edit the reviewer chose.

#### Scenario: Edit before the archive passes
- **WHEN** the reviewer chooses a spec edit and the change is not archived
- **THEN** the round edits the change's delta, and the archive applies it

#### Scenario: Edit after the archive
- **WHEN** the reviewer chooses a spec edit and the change is archived
- **THEN** the round edits `openspec/specs/` directly and does not archive again
- **AND** the dispute log in the change's archive folder records the edit the reviewer chose

### Requirement: Log entries after the archive go to the archive folder
After the archive, a feedback round SHALL add its decision and dispute log entries to the logs in the change's archive folder.

#### Scenario: Decision in a later round
- **WHEN** a feedback round after the archive settles a question on its own
- **THEN** its entry goes into the decision log in the change's archive folder

### Requirement: A change that declares no spec changes archives without touching specs
A change that declares `skip_specs: true` SHALL be archived into `openspec/changes/archive/<date>-<name>` like any other change, with no spec merge. The archive SHALL NOT create or change anything under `openspec/specs/`, including in a repository that has no such folder. The archive commit SHALL hold only the removal of the active change folder and the new archive folder.

#### Scenario: Archive in a repository with no specs
- **WHEN** a change that declares `skip_specs: true` is archived in a repository that has no `openspec/specs/` folder
- **THEN** the archive folder exists, the active change folder is gone, and no `openspec/specs/` folder was created

#### Scenario: Archive in a repository that has specs
- **WHEN** a change that declares `skip_specs: true` is archived in a repository that has specs
- **THEN** no spec is changed and the archive commit holds only the archive's own paths

#### Scenario: The archive commit passes its check
- **WHEN** the archive of such a change is committed
- **THEN** the check that verifies the archive commit passes without any spec path in the commit

#### Scenario: No delta repair
- **WHEN** such a change is archived
- **THEN** no delta repair runs, because the change has no delta

### Requirement: The archive keeps relative links working
When the archive moves the change folder, the script SHALL rewrite each relative Markdown link in the moved folder's `.md` files whose target is outside the folder, so it reaches the same path, anchor included, from the new location. It MUST NOT change links inside the folder, full URLs, links starting with `/`, or code. The rewrite SHALL land in the archive commit, and only once per change.

#### Scenario: Link to a pack file
- **WHEN** `design.md` links to `../../../factory-workflows/archon/README.md#L40` and the change is archived
- **THEN** the archived `design.md` links to `../../../../factory-workflows/archon/README.md#L40`

#### Scenario: Links left alone
- **WHEN** a document links to `./design.md`, to a full URL and to `/docs/roles.md`, and quotes a relative link inside a code block
- **THEN** none of them changes

#### Scenario: Broken link
- **WHEN** a link's target did not exist before the archive
- **THEN** it is rewritten for the new depth like any other link, and the archive does not fail

#### Scenario: Resumed after the archive
- **WHEN** a resumed run finds the change already archived
- **THEN** the links are not rewritten a second time

### Requirement: A failed link rewrite does not stop the archive
When rewriting the links fails, the script SHALL leave the archived documents' links as they were, and the archive, its commit and the commit's check SHALL go on. The review package SHALL show a factory item saying the links were not rewritten and why.

#### Scenario: Rewrite fails
- **WHEN** the link rewrite fails on a document it cannot read
- **THEN** the archive is committed with the links as they were
- **AND** the page has a factory item saying the links were not rewritten and why
