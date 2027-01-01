# proposal-sidebar Specification

## Purpose
Defines how the define-openspec-change plugin shows a proposal in Claude Code's plan sidebar, where the person can comment on single lines and approve it, and what happens where there is no sidebar.

## Requirements

### Requirement: Claude Code shows the proposal in the plan sidebar
In Claude Code, each time the agent asks the person to approve a proposal or updates to it, or how to continue after its review, the agent SHALL first put a short version of that proposal in the session's plan sidebar if it can write the sidebar file. If the write is unavailable, it SHALL put the short version in the approval message. This applies in both modes, whatever words the person used and whether or not Claude Code suggested a plan.

#### Scenario: Quick define
- **WHEN** a quick define in Claude Code has reviewed its proposal and asks for the confirmation
- **THEN** the sidebar shows the reviewed proposal

#### Scenario: Full define draft
- **WHEN** an interactive define in Claude Code asks the person to approve the draft
- **THEN** the sidebar shows the draft, and `proposal.md` is not written yet

#### Scenario: Full define after the review
- **WHEN** the agent proposes updates after the proposal review of an interactive define
- **THEN** the sidebar's text is the proposal with those updates in it, and `proposal.md` does not hold them yet

#### Scenario: Review with no updates
- **WHEN** the review of an interactive define leads to no updates, and the agent asks how to continue
- **THEN** the sidebar shows the proposal again, and its last line says that Start goes on step by step

#### Scenario: No mention of a plan
- **WHEN** the person asks to define a change without using the word "plan"
- **THEN** the proposal is shown in the sidebar all the same

#### Scenario: Nothing to approve
- **WHEN** the review of an interactive define leads to no updates and the person already said how to continue
- **THEN** the agent goes on and does not show the proposal again

### Requirement: The sidebar holds one proposal at a time
The agent SHALL put every version it shows in the same place, so that a new version replaces the one before it.

#### Scenario: Second version
- **WHEN** the person approved the draft and the agent then shows the proposal with the review's updates
- **THEN** the sidebar shows the new version in place of the draft

### Requirement: The sidebar says what Start approves
The last line of the sidebar's text SHALL say what the Start button approves at that point. That SHALL be the first lettered option when the agent offers lettered options, and otherwise the draft or the updates it asks about.

#### Scenario: Quick confirmation
- **WHEN** the sidebar shows the reviewed proposal of a quick define
- **THEN** its last line says that Start approves the proposal and leaves the rest to the agent

#### Scenario: Full define draft
- **WHEN** the sidebar shows the draft of an interactive define
- **THEN** its last line says that Start approves the draft

#### Scenario: Full define offer
- **WHEN** the sidebar shows the proposal with the review's updates, and the agent offers how to continue
- **THEN** its last line says that Start makes the updates and goes on step by step

### Requirement: Start gives the approval the sidebar names
During the proposal step, when the person presses Start, the agent SHALL take it as the approval that the last line of the sidebar's text names, and SHALL go on with the define. It SHALL NOT start to build the change itself. After the proposal step, Start on the proposal sidebar grants no new approval.

#### Scenario: Start in a quick define
- **WHEN** the person presses Start on the reviewed proposal of a quick define
- **THEN** the agent completes the proposal step, goes on to the next one, and changes no code

#### Scenario: Start on a draft
- **WHEN** the person presses Start on the draft of an interactive define
- **THEN** the agent writes `proposal.md` and has it reviewed

### Requirement: A comment that asks for a change changes the proposal
During the proposal step, the agent SHALL handle a requested change the same way whether it arrives in a sidebar comment or in the conversation. While a proposal shown in the sidebar awaits approval, the agent SHALL make the change only in the sidebar, so that the Start button stays. Once the person approves, it SHALL save the version they approved to `proposal.md` before it completes the proposal step or hands over. When the proposal is shown in the conversation, it SHALL save a requested change to `proposal.md` at once if that file is written. It SHALL NOT write a review update the person has not approved, or a change to one, into `proposal.md`. A comment SHALL NOT count as approval. After the proposal step, the agent SHALL handle sidebar comments as proposal feedback in the conversation under the current step's rules.

#### Scenario: Comment on a reviewed proposal
- **WHEN** the person comments "drop this" on a line of a quick define's reviewed proposal
- **THEN** the item is gone from the sidebar, `proposal.md` is unchanged, and the agent still waits for the confirmation

#### Scenario: Approval after a requested change
- **WHEN** the person approves a proposal they changed in the sidebar, with Start or in words
- **THEN** `proposal.md` holds the changed version before the define goes on

#### Scenario: Comment on a draft
- **WHEN** the person comments on the draft of an interactive define
- **THEN** the agent changes the sidebar, and writes no `proposal.md` before the person approves

#### Scenario: Comment while updates are open
- **WHEN** the person's comment drops an item of the proposal while the review's updates are not approved
- **THEN** the item is gone from the sidebar, and `proposal.md` is unchanged until the person approves

#### Scenario: Comment on an open update
- **WHEN** the person's comment changes one of the review's updates that they have not approved
- **THEN** the sidebar shows the changed update, and `proposal.md` holds neither version of it

#### Scenario: Comment that replaces the approach
- **WHEN** a comment replaces the approach the reviewers read
- **THEN** the agent revises the proposal, gives the reviewers the full revised version it intends to show for approval, and asks again after the crosscheck. The revision is not in `proposal.md` before the person approves

### Requirement: A comment that asks a question gets an answer
During the proposal step, when a comment in the sidebar asks a question, the agent SHALL answer it, SHALL NOT change the proposal for it, and SHALL still wait for the approval.

#### Scenario: Question on a line
- **WHEN** the person comments "why is this needed?" on a line
- **THEN** the agent answers, the proposal stays as it was, and the define stays at the proposal step

### Requirement: The chat message does not repeat the plan
When using the sidebar to present the proposal for approval, the message that asks for the approval SHALL give the outcome in a sentence or two, any default or doubt the person should look at first, what approving starts, the path of `proposal.md` once it is written, and the lettered options where there are any. It SHALL NOT repeat the rest of the short version. If the person has asked to read the proposal in the conversation, provide the complete short version there as specified below.

#### Scenario: Quick confirmation
- **WHEN** the agent asks for the confirmation of a quick define using the Claude Code sidebar
- **THEN** the message holds the outcome, what approving starts, the path of `proposal.md` and the lettered options, and the rest of the short version is only in the sidebar

#### Scenario: Doubt about the change
- **WHEN** the agent doubts that the change is worth its cost
- **THEN** the doubt is in the message as well as in the sidebar

### Requirement: The chat message says what changed
When the sidebar shows a new version of a proposal the person has already seen, the message SHALL say briefly what changed.

#### Scenario: Review updates
- **WHEN** the agent proposes two updates after the review of an interactive define
- **THEN** the message names both updates in short, and the sidebar shows the proposal with them in it

#### Scenario: Requested change
- **WHEN** the agent made a change the person asked for
- **THEN** the reply says what changed

### Requirement: The approval is asked for in plain conversation
When the sidebar shows the proposal, the agent SHALL ask for the approval in a message in the conversation and end its turn. It SHALL NOT use a question tool, which would keep the person from commenting in the sidebar or pressing Start.

#### Scenario: Draft of a full define
- **WHEN** the agent asks the person to approve the draft in Claude Code
- **THEN** no question dialog opens, and the person can comment on a line or press Start

### Requirement: The person can read the proposal without the sidebar
The agent cannot tell whether the sidebar opened, because Claude Code starts some sessions without it. The message SHALL NOT say that the sidebar is open, and SHALL say that the agent can show the short version in the conversation if the sidebar is not showing. It SHALL mention `/plan open` only when the person has used the sidebar in this session, because that command turns on plan mode in a session without the sidebar. When the person says they do not see the sidebar or asks for the plan in the conversation, the agent SHALL show the whole short version there and go on waiting. When they say they do not see the sidebar, it SHALL also say that resuming the session with `claude --resume` and then running `/plan open` usually brings it back. When the person pressed Start earlier in the define, which closes the sidebar, the message SHALL open by telling them to run `/plan open` to see the new version and Start, and SHALL NOT say that the sidebar is showing it.

#### Scenario: Session without the sidebar
- **WHEN** Claude Code started the session without its plan sidebar, and the agent asks for the first approval
- **THEN** the message offers the short version in the conversation, does not say that the sidebar is open, and does not mention `/plan open`

#### Scenario: Person reports no sidebar
- **WHEN** the person says that no sidebar is showing
- **THEN** the agent shows the short version in the conversation, where the person can approve it, and says how resuming the session can bring the sidebar back

#### Scenario: Narrow terminal
- **WHEN** no sidebar opened because the terminal is too narrow, and the person says so
- **THEN** the agent shows the short version in the conversation, and the person can approve it there

#### Scenario: Asking again after Start
- **WHEN** the person pressed Start on the draft of an interactive define, and the agent asks for approval of the review's updates
- **THEN** the message opens with how to reopen the sidebar, and still offers the short version in the conversation

#### Scenario: Person asked for the conversation
- **WHEN** the person already asked in this session to see the proposal in the conversation
- **THEN** later versions are shown in the conversation too

### Requirement: Other agents show the proposal in the conversation
Outside Claude Code, and in Claude Code when the agent cannot write the sidebar's text, the agent SHALL show the short version in the conversation, in the message that asks for the approval. It SHALL NOT mention the sidebar outside Claude Code.

#### Scenario: Codex
- **WHEN** a quick define in Codex asks for the confirmation
- **THEN** the message holds the short version and the lettered options, and does not mention a sidebar

#### Scenario: Write refused
- **WHEN** the sidebar's text cannot be written in Claude Code
- **THEN** the agent shows the short version in the conversation, and the define goes on

### Requirement: Claude Code's own plan notes do not replace the define
When Claude Code tells the agent to write a plan or to wait before changing anything, the agent SHALL still start the define, write and review the proposal in the order the define's mode sets, and show it only when it asks for an approval.

#### Scenario: Note on the typed command
- **WHEN** the person types `/plan-quick-change` with a request, and Claude Code adds its note about writing a plan
- **THEN** the agent starts the define, and the sidebar first shows the proposal after its review
