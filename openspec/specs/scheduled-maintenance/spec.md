# scheduled-maintenance Specification

## Purpose
Keeps this repository's dependencies, security fixes, outside tools and Archon fork current every two weeks. A Claude session the maintainer already has open runs each cycle, merges routine results, and asks the maintainer only about unusual or risky ones.

## Requirements

### Requirement: A maintenance cycle is due every 14 days
The system SHALL check at 9:00 each morning whether a maintenance cycle is due. A cycle MUST be due when no cycle is open and either none has ever started or at least 14 days have passed since the last one started. When nothing is due and no cycle is open, the check MUST send nothing.

#### Scenario: Fourteen days have passed
- **WHEN** the morning check runs, no cycle is open, and the last cycle started 14 days ago
- **THEN** a prompt to start a cycle is sent to a Claude session

#### Scenario: Not yet due
- **WHEN** the morning check runs, no cycle is open, and the last cycle started 13 days ago
- **THEN** no prompt and no notification are sent

#### Scenario: First cycle
- **WHEN** the morning check runs and no cycle has ever started
- **THEN** a prompt to start a cycle is sent to a Claude session

#### Scenario: Last cycle found nothing new
- **WHEN** the last cycle started 5 days ago and ended because nothing was new
- **THEN** the next cycle is due 14 days after that cycle started

#### Scenario: Mac was asleep at 9:00
- **WHEN** the Mac is asleep at 9:00 and wakes later that day
- **THEN** the check runs when the Mac wakes

#### Scenario: Mac was off at 9:00
- **WHEN** the Mac is off at 9:00
- **THEN** that day's check is skipped and the next morning's check applies the same rules

### Requirement: The prompt goes to a free Claude session
The system SHALL send the prompt for a new cycle to the `scheduled-maintenance` tab in the `agent-workflows` workspace. When that tab is missing or has no Claude running, the prompt MUST go to the first tab in that workspace whose Claude session is free. A session is free when it is neither working nor waiting on a question.

#### Scenario: Named tab is free
- **WHEN** a prompt is due and the `scheduled-maintenance` tab has a free Claude session
- **THEN** the prompt goes to that session

#### Scenario: Named tab is missing
- **WHEN** a prompt is due and no tab is named `scheduled-maintenance`
- **THEN** the prompt goes to the first tab in the `agent-workflows` workspace with a free Claude session

#### Scenario: Named tab has no Claude running
- **WHEN** a prompt is due and the `scheduled-maintenance` tab has no Claude running
- **THEN** the prompt goes to the first tab in the `agent-workflows` workspace with a free Claude session

#### Scenario: Named tab is busy
- **WHEN** a prompt for a new cycle is due and Claude in the `scheduled-maintenance` tab is working or waiting on a question
- **THEN** no session receives the prompt, and it counts as not delivered

### Requirement: Unsent text in the tab is not acted on
When the maintainer had typed but not sent text in the tab that receives a prompt, the session MUST NOT act on that text and SHALL repeat it back to the maintainer.

#### Scenario: Half-typed message
- **WHEN** a prompt arrives in a tab together with text the maintainer had not sent
- **THEN** the session starts the cycle, repeats the text back, and does not act on it

### Requirement: An undelivered prompt is reported and retried
When a due prompt cannot be delivered, the system SHALL show the maintainer a macOS notification that says why, and MUST try again the next morning. A prompt that was accepted but that Claude did not start working on MUST count as not delivered.

#### Scenario: No session available
- **WHEN** a prompt is due and herdr is not running, or no Claude session in the workspace can take it
- **THEN** the maintainer sees a macOS notification with the reason
- **AND** the next morning's check tries again

#### Scenario: Claude does not start
- **WHEN** herdr accepts the prompt and Claude does not start working
- **THEN** the maintainer sees a macOS notification with the reason
- **AND** the next morning's check tries again

### Requirement: Only one cycle is open at a time
A cycle SHALL count as started when a session begins it, not when its prompt is sent. While a cycle is open, no second cycle MUST start. A cycle the maintainer starts by hand MUST count the same as a scheduled one.

#### Scenario: Prompt was not acted on
- **WHEN** a prompt was sent and no session began the cycle
- **THEN** the cycle is still due the next morning

#### Scenario: Started by hand
- **WHEN** the maintainer runs the skill and no cycle is open
- **THEN** a cycle starts, and the next one is due 14 days after it

#### Scenario: Run by hand while a cycle is open
- **WHEN** the maintainer runs the skill while a cycle is open and no other open session is running it
- **THEN** that cycle continues and no new one starts

#### Scenario: Run by hand while another session runs the cycle
- **WHEN** the maintainer runs the skill while another open session is running the cycle
- **THEN** the maintainer is told which tab has it, and this session takes over only if they say so

#### Scenario: Next cycle falls due while one is open
- **WHEN** 14 days have passed since a cycle started and it is still open
- **THEN** no new cycle starts until the open one is finished or closed

#### Scenario: Two cycles on one day
- **WHEN** a cycle ended and the maintainer starts another on the same day
- **THEN** the new cycle has its own records and branches, and the earlier ones are kept

#### Scenario: Maintainer closes a cycle early
- **WHEN** the maintainer tells the session to close an open cycle
- **THEN** the cycle ends, and the report lists what was left undone

### Requirement: An interrupted cycle is picked up the next morning
When an open cycle still has work to do, the morning check SHALL send a prompt to continue it, unless the session running the cycle is working. The prompt MUST go to that session when it is still open, and otherwise follow the order for a new cycle.

#### Scenario: Restart interrupted a cycle
- **WHEN** a restart stopped a cycle, and its session has been reopened and is free the next morning
- **THEN** that session receives a prompt to continue the cycle
- **AND** it continues from where the cycle stopped, without repeating finished work

#### Scenario: Session is only waiting for a factory run
- **WHEN** the session running the cycle is idle because it waits for a factory run, and it receives the prompt to continue
- **THEN** it checks that it is still following the run and carries on, without starting anything twice

#### Scenario: Session is waiting on a question
- **WHEN** the session running the cycle cannot take the prompt because it waits on a question
- **THEN** the prompt counts as not delivered

#### Scenario: Session is gone
- **WHEN** a cycle was interrupted and the session running it is no longer open
- **THEN** the prompt to continue goes to the session a new cycle would use

#### Scenario: Cycle still being worked on
- **WHEN** the morning check runs while the session running the open cycle is working
- **THEN** no prompt and no notification are sent

### Requirement: A cycle waiting on the maintainer is a weekly reminder
When an open cycle has nothing left to do except wait for the maintainer's answer, the system SHALL remind the maintainer once a week until they answer or close the cycle.

#### Scenario: Waiting for less than a week
- **WHEN** the morning check runs and the maintainer was last asked or reminded 3 days ago
- **THEN** nothing is sent

#### Scenario: Waiting for a week
- **WHEN** the morning check runs and the maintainer was last asked or reminded 7 days ago
- **THEN** a macOS notification says what is waiting and names the tab

### Requirement: A cycle covers the fork, dependencies, security and outside tools
Each cycle SHALL check for new upstream Archon commits, package updates, security advisories, and new versions of OpenSpec and acpx. When none are new, the cycle MUST say so and end. A new Claude Code or Codex version alone MUST NOT count as something new.

#### Scenario: Something is new
- **WHEN** a cycle starts and at least one of these has an update that can be taken
- **THEN** the cycle goes on to update it or to ask the maintainer about it

#### Scenario: Nothing is new
- **WHEN** a cycle starts and none of these has an update that can be taken
- **THEN** no factory run starts, the maintainer is told nothing was new, and the cycle ends

#### Scenario: Only Claude Code or Codex is new
- **WHEN** a cycle starts and only Claude Code or Codex has a new version
- **THEN** no factory run or setup trial starts, and the cycle ends as when nothing is new

### Requirement: Codex on the Mac is kept current
Each cycle SHALL update Codex on the maintainer's Mac to its latest version when no factory run is active. The report MUST give the old and new version.

#### Scenario: Newer Codex available
- **WHEN** a cycle finds a newer Codex and no factory run is active
- **THEN** Codex on the Mac is updated, and the report gives both versions

#### Scenario: A run is active
- **WHEN** a cycle finds a newer Codex while a factory run is active
- **THEN** Codex is updated only once no run is active, and if that does not happen in the cycle the report says so

### Requirement: New versions wait 7 days
A cycle SHALL leave out any version published less than 7 days earlier, unless it fixes a security advisory. This MUST cover direct and indirect packages, OpenSpec and acpx.

#### Scenario: Recent version
- **WHEN** a package's newest version was published 3 days ago and fixes no advisory
- **THEN** the cycle leaves that version out and may take the newest version that is at least 7 days old

#### Scenario: Recent security fix
- **WHEN** a version published 1 day ago fixes a security advisory that affects the repository
- **THEN** the cycle takes it without waiting

#### Scenario: Recent indirect package
- **WHEN** an update would bring in an indirect package version published 3 days ago that fixes no advisory
- **THEN** the cycle does not bring in that indirect version

### Requirement: Code changes come from factory runs
Every code change in a cycle SHALL be made by a factory run. The session MUST NOT edit code itself, and MUST NOT do a run's work by hand when the run fails.

#### Scenario: A result needs a fix
- **WHEN** the session finds a problem in a run's result
- **THEN** the fix goes back to the run as feedback

#### Scenario: Fork sync run fails
- **WHEN** the run that syncs the fork fails
- **THEN** the session reports the failure and does not merge upstream by hand

### Requirement: The fork syncs first and is tested before it merges
A cycle SHALL sync the fork with upstream before it updates this repository. The sync MUST NOT merge until this repository's pack has been tested against the synced version. A sync that fails or waits on the maintainer MUST NOT stop the update of this repository.

#### Scenario: Pack passes on the synced version
- **WHEN** the sync is ready and the pack's tests pass against it
- **THEN** the sync can merge under the merge rules, and this repository's update runs after it

#### Scenario: Pack fails on the synced version
- **WHEN** the pack's tests fail against the synced version
- **THEN** the sync does not merge

#### Scenario: Sync is stuck
- **WHEN** the sync fails or is waiting on the maintainer
- **THEN** the update of this repository goes ahead against the fork as it is

### Requirement: Archon on the Mac is updated after the sync
After a sync merges, the cycle SHALL update Archon on the maintainer's Mac without asking when no run is active or paused, its data has been backed up, and upstream lists no manual upgrade steps. Otherwise it MUST ask the maintainer and leave the installed Archon as it is.

#### Scenario: Safe to update
- **WHEN** the sync has merged, no run is active or paused, the backup succeeded, and there are no manual steps
- **THEN** Archon is updated from a backup taken after its server fully stopped, and the server and web UI run the new version

#### Scenario: A run is active or paused
- **WHEN** the sync has merged and any run is active or paused
- **THEN** Archon is not updated while that run is unfinished, unless the maintainer agrees

#### Scenario: Update fails partway
- **WHEN** a step fails after the server was stopped
- **THEN** the session starts no further runs and asks the maintainer, giving the old version and where the backup is

#### Scenario: Backup fails
- **WHEN** the backup of Archon's data fails
- **THEN** Archon is not updated, and the maintainer is asked

### Requirement: Setup is tried before this repository's update merges
The cycle SHALL run the setup trials for Claude Code and Codex, each including its trial workflow, against the pushed branch of this repository's update before it merges. A case that failed inside a trial MUST count as a failed trial, whatever the trial's exit status.

#### Scenario: Trials pass
- **WHEN** the setup trials pass on the branch
- **THEN** the update can merge under the merge rules

#### Scenario: Branch changes after the trials
- **WHEN** a feedback round changes the branch after the trials passed
- **THEN** the trials run again before the update merges

#### Scenario: A trial fails because of the update
- **WHEN** a setup trial fails because of a change on the branch
- **THEN** the update does not merge, and the failure goes back to the run as one of its feedback rounds

#### Scenario: A trial fails for another reason
- **WHEN** a setup trial fails because of a new release of an outside tool, or keeps failing because of the trial itself
- **THEN** the update does not merge, and the session asks the maintainer

#### Scenario: A trial leaves the shared fixture unclean
- **WHEN** a trial could not restore or release the repository its workflow uses
- **THEN** no further trial starts, and the session asks the maintainer

### Requirement: Risky updates are set aside before a run starts
The cycle SHALL leave out of its routine runs any update already known to need the maintainer's decision, and ask about it separately. An approved update MUST get its own factory run in the same cycle, and its merge MUST also need the maintainer's approval. A declined version MUST NOT be raised again.

#### Scenario: Major version of a bundled package
- **WHEN** a package bundled in the define plugin's server has a new major version and other packages have routine updates
- **THEN** the routine updates go ahead without it, and the maintainer is asked about the major version

#### Scenario: Maintainer approves it
- **WHEN** the maintainer approves an update that was set aside
- **THEN** it gets its own factory run in the same cycle, and the maintainer approves its merge

#### Scenario: Maintainer declines it
- **WHEN** the maintainer declined a version in an earlier cycle and no newer version is out
- **THEN** the maintainer is not asked about it again

#### Scenario: Newer version after a decline
- **WHEN** the maintainer declined a version and a newer one is out
- **THEN** the maintainer is asked about the newer one

### Requirement: Routine results merge without the maintainer
The session SHALL merge a routine result without asking, once the first merge of its kind has been supervised. A result is routine only when CI and acceptance testing passed on the current commit, there are no conflicts or High items, the session agrees with the factory's recommendation on every other item with no more work needed, any required trials or pack tests passed, and the actual changes contain nothing that needs the maintainer.

#### Scenario: Routine result
- **WHEN** a result meets every condition and the first merge of its kind was supervised
- **THEN** the session merges it and includes it in the final report

#### Scenario: Acceptance failed but the review page allows a merge
- **WHEN** acceptance testing failed and the review page still offers a merge
- **THEN** the session does not merge it

#### Scenario: Review page is out of date
- **WHEN** the branch has commits the review page does not cover
- **THEN** the session does not merge it from that page

### Requirement: The first merge of each kind is supervised
The session SHALL show the maintainer its verdict and wait for approval before the first fork sync merge and before the first merge of this repository's update, whichever cycles they fall in. The first sync MUST count as supervised only once Archon works on the Mac after it.

#### Scenario: First fork sync
- **WHEN** a sync is routine and no earlier sync was supervised
- **THEN** the session shows its verdict and merges only after the maintainer approves

#### Scenario: Earlier cycles merged nothing
- **WHEN** earlier cycles found nothing new and a cycle has its first routine result
- **THEN** that result still needs the maintainer's approval

#### Scenario: Only one kind was supervised
- **WHEN** an update of this repository was supervised and the first fork sync comes later
- **THEN** the sync still needs the maintainer's approval

#### Scenario: Archon does not work after the first sync
- **WHEN** Archon does not work on the Mac after the first sync merged
- **THEN** the next sync still needs the maintainer's approval

### Requirement: Clear fixes go back to the factory
When the factory recommends a clear fix for a result, the session SHALL send it back as feedback without asking, for at most two rounds per run. A result that is still not routine after two rounds MUST go to the maintainer.

#### Scenario: Fix within two rounds
- **WHEN** a result has a clear recommended fix and has had fewer than two rounds of feedback
- **THEN** the session sends the fix as feedback and checks the new result

#### Scenario: Still not routine
- **WHEN** a result has had two rounds of feedback and is still not routine
- **THEN** the session asks the maintainer

### Requirement: Unusual or risky results go to the maintainer
The session SHALL ask the maintainer, and MUST NOT merge or act first, when a result changes behavior for users, raises a minimum version, takes a major version of a bundled package, adds a direct dependency, permission or install script, weakens a security check, or breaks another repository. New tested versions in the docs and a rebuilt server with only minor or patch updates do not count as changed behavior.

#### Scenario: Behavior changes for users
- **WHEN** a result changes how a plugin or the pack behaves for its users
- **THEN** the session asks the maintainer before merging

#### Scenario: Server rebuilt with patch updates
- **WHEN** a result only rebuilds the define plugin's server with minor or patch updates and is otherwise routine
- **THEN** the session does not need to ask

#### Scenario: New install script
- **WHEN** an update adds an install script that was not there before
- **THEN** the session asks the maintainer before merging

#### Scenario: Another repository breaks
- **WHEN** upstream lists a breaking change and another Codagent repository on the Mac uses what changed
- **THEN** the session asks the maintainer and changes nothing in that repository

#### Scenario: Run fails or is refused
- **WHEN** a factory run fails, or stops because it judges the request unsuitable
- **THEN** the session asks the maintainer what to do

### Requirement: Risky fork syncs go to the maintainer
The session SHALL ask the maintainer before merging a sync that would drop one of the fork's own changes, that changes Archon's database, or for which upstream lists manual upgrade steps.

#### Scenario: Fork change would be lost
- **WHEN** a sync would drop one of the fork's own changes
- **THEN** the session asks the maintainer before merging

#### Scenario: Approved sync with failing CI
- **WHEN** the maintainer approves merging a sync although its CI fails
- **THEN** the session merges that exact commit

#### Scenario: Database changes
- **WHEN** a sync brings in a change to Archon's database, including one taken unchanged from upstream
- **THEN** the session asks the maintainer before merging

### Requirement: Nothing is published without the maintainer
The session SHALL ask the maintainer before it publishes a fork release or files a public GitHub issue. A fork release MUST be proposed only when the minimum Archon version has to rise.

#### Scenario: Merging would file an issue
- **WHEN** merging a result from its review page would also file a public GitHub issue
- **THEN** the session asks the maintainer first

#### Scenario: Minimum version has to rise
- **WHEN** this repository needs something only the newly synced Archon has
- **THEN** the session asks the maintainer about raising the minimum version and releasing the fork

### Requirement: The maintainer hears the outcome
The session SHALL report once when a cycle ends: what merged, what it decided for the maintainer, and what was left out and why. The maintainer MUST get a macOS notification when a cycle ends and whenever the session needs an answer, naming the tab to open.

#### Scenario: Cycle ends
- **WHEN** a cycle ends
- **THEN** its report is in the session's tab, and a macOS notification names that tab

#### Scenario: Session needs an answer
- **WHEN** the session needs the maintainer's decision
- **THEN** the question is in the session's tab, and a macOS notification names that tab
