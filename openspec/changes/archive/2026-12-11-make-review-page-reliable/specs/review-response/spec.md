## ADDED Requirements

### Requirement: Answered decisions and disputes stay closed
Once the reviewer answers a decision or dispute, it SHALL stay closed on every later page, whatever later happens to its log entry's text, including a reworded title, an added line or a change of formatting. A new problem with something already answered SHALL be logged as a new entry, which the next page shows.

#### Scenario: Kept decision is edited
- **WHEN** the reviewer keeps an agent decision as it is, and a later round adds a line in bold to its log entry
- **THEN** no later page shows the decision

#### Scenario: Kept dispute is renamed
- **WHEN** the reviewer keeps a dispute as it is, and a later round renames it
- **THEN** no later page shows the dispute

#### Scenario: New problem after an answer
- **WHEN** the reviewer kept a decision, and a later round finds that the decision breaks another behavior
- **THEN** the round logs a new decision entry with its own code, and the next page shows it

### Requirement: Asked-for work keeps an item open until it is done
An answer that asks for work SHALL keep its item open until the round's response for that item says the work was done, settled or needed no change. When the response declines the work, or has no entry for the item, the item SHALL show again on the next page. A late commit sent to a review round, a retest and a requested review finding SHALL close as their own requirements say.

#### Scenario: Work done
- **WHEN** the reviewer chooses an option that asks for work on an agent decision, and the round's response says it was done
- **THEN** the next page does not show the decision

#### Scenario: Work declined
- **WHEN** the round's response declines the work an answer asked for
- **THEN** the next page shows the item again, and its "Since round" list includes the implementor's note

#### Scenario: No response for the item
- **WHEN** the round's response has no entry for an item whose answer asked for work
- **THEN** the next page shows the item again

### Requirement: Work that needs a spec change becomes a dispute
When the round's response says the asked-for work needs a spec change and names the dispute it logged for it, the item SHALL close and that dispute SHALL show on the next page. When the response names no such dispute, the item SHALL stay open.

#### Scenario: Work needs a spec change
- **WHEN** the reviewer asks for work on a decision that approved behavior rules out, and the implementor logs a spec-change dispute and names it in its response
- **THEN** the next page shows the dispute and not the decision

#### Scenario: No dispute named
- **WHEN** the response says the work needs a spec change and names no dispute
- **THEN** the next page shows the decision again

### Requirement: An item its answer did not cover stays open
An item on a page whose saved answer has no choice for it SHALL stay open.

#### Scenario: Page answered with a note only
- **WHEN** the reviewer answers a page with a plain-text note and no item choices
- **THEN** every item that page showed stays open

### Requirement: A failure answered with no work comes back when it changes
A failed checklist row, a failed step or a failed acceptance that the reviewer answered without asking for work SHALL stay off later pages until the checklist row behind it or the failed step's problems change. Then it SHALL show again, as a new failure.

#### Scenario: Answered row changes
- **WHEN** the reviewer leaves a checklist row that was not verified, and a later retest fails it
- **THEN** the next page shows the row again, as failed

#### Scenario: Left failure fails again
- **WHEN** the reviewer leaves a failed checklist row, and a later retest fails it again with new evidence
- **THEN** the next page shows the row again

#### Scenario: Same failure
- **WHEN** the reviewer leaves a failed finalize, and the next round's finalize fails with the same problems
- **THEN** the next page does not show the failure

### Requirement: A log entry written for an answer closes with it
When the implementor logs a decision or dispute while carrying out an answer, its response SHALL name that entry with the answered item. The entry SHALL close with the answer when the response says the work was done, settled or needed no change. A dispute logged because the request needs a spec change SHALL stay open, as SHALL an entry that no response names.

#### Scenario: Rule change the reviewer asked for
- **WHEN** the reviewer chooses an option that changes a rule, and the implementor logs a decision recording the new rule and names it in its response
- **THEN** the next page does not show that decision

#### Scenario: Entry not named
- **WHEN** the implementor logs a decision in a feedback round and its response does not name it
- **THEN** the next page shows the decision as an agent decision

#### Scenario: Spec-change dispute named
- **WHEN** the implementor declines a request as a spec change, logs the dispute and names it in its response
- **THEN** the next page shows the dispute

### Requirement: Feedback that asks for no work is refused
The run SHALL refuse feedback in which no choice asks for work and there is no note, Other text, summary comment, screenshot comment or command evidence comment, whichever way it arrives. It SHALL start no round and ask again, saying why and that Merge files the chosen issues. When the round's archive or finalize failed, such feedback SHALL still start a round, to retry it.

#### Scenario: Only accepts and follow-ups
- **WHEN** the run receives feedback that accepts every item and chooses a follow-up on one, with no note or comment
- **THEN** the run starts no round and asks again, saying the feedback asks for no work and that Merge files the follow-up issue

#### Scenario: Only "File issue" checks
- **WHEN** the run receives feedback whose only content is "File issue" checked on a factory item
- **THEN** the run starts no round and asks again

#### Scenario: A note asks for work
- **WHEN** the reviewer accepts every item and writes a summary comment, and sends feedback
- **THEN** the run starts a round, and the implementor addresses the comment

#### Scenario: Plain text
- **WHEN** the reviewer answers the wait from the Archon CLI with text other than `merge`
- **THEN** the run starts a round with that text as a note

#### Scenario: Finalize failed
- **WHEN** the round's finalize failed, and the reviewer sends feedback that asks for no work
- **THEN** the run starts a round, which runs finalize again

### Requirement: The run reads what each answer asks from its page
The run SHALL take each chosen option's kind, label and wording from the page it published, not from the answer it receives. The kind SHALL decide whether the choice accepts the item, files a follow-up issue or asks the next round for work.

#### Scenario: Answer claims another kind
- **WHEN** an answer chooses an option the page offered as accepting the item, and the answer says the option asks for work
- **THEN** the run treats the choice as accepting the item

#### Scenario: Unfamiliar option id
- **WHEN** the ranking offered an option with the id `keep-earlier` and the kind that accepts the item, and the reviewer chooses it
- **THEN** the run treats the choice as accepting the item, and the item stays off later pages

### Requirement: Follow-up issues are filed after a merge
On a merge answer, the run SHALL file a follow-up issue for each answer on the page that chose a follow-up, after the merge succeeds, as it files factory issues. A filing failure MUST NOT block or undo the merge. The run's final status SHALL name each issue it could not file, and its artifacts folder SHALL keep that issue's title and body. After a refused merge, the next round or a later merge SHALL file them.

#### Scenario: Merge with a follow-up
- **WHEN** the reviewer chooses a follow-up on a dispute and merges
- **THEN** the pull request is merged, then one issue is filed for the dispute, and the run ends

#### Scenario: Follow-up cannot be filed after a merge
- **WHEN** the merge succeeds and the forge refuses the follow-up issue
- **THEN** the pull request stays merged, the run's final status names the issue, and the artifacts folder keeps its title and body

#### Scenario: Merge refused
- **WHEN** the reviewer chooses a follow-up and merges, and the forge refuses the merge because the branch no longer merges cleanly
- **THEN** the round that follows files the follow-up issue as it starts

### Requirement: Retest reruns the journeys a late commit could affect
Choosing Retest SHALL make the next round rerun the listed journeys in an acceptance round, and that round's screenshots and command evidence SHALL join the page as a new acceptance round. When that acceptance round passes, the commits the page listed SHALL leave the Late commit item.

#### Scenario: Retest chosen
- **WHEN** the reviewer chooses Retest and sends feedback
- **THEN** the next round reruns the listed journeys in an acceptance round
- **AND** the page after it shows that round's screenshots and command evidence as a new acceptance round

#### Scenario: Retest passes
- **WHEN** the retest's acceptance round passes
- **THEN** the page after it has no Late commit item for the commits the page listed

### Requirement: Answered items stay off later pages
A failure the round fixed, a dispute the reviewer settled and an item whose answer the round carried out MUST NOT appear on the next page. A settled dispute SHALL stay in the dispute log. An answer whose every choice accepts the item or files a follow-up, with no note or Other text, SHALL close the item. A blank note on an item without a question SHALL accept it for every source it covers; a written one SHALL reach the round as feedback and SHALL NOT close the item.

#### Scenario: Failure fixed
- **WHEN** the round fixes a failure that was a red item
- **THEN** the next page does not show that item

#### Scenario: Dispute settled
- **WHEN** the reviewer settled a dispute in their feedback
- **THEN** the next page does not show it as an item
- **AND** its dispute log still has the entry

#### Scenario: Accepted item
- **WHEN** the reviewer keeps an agent decision as it is and sends feedback with work on another item
- **THEN** the next page does not show the decision

#### Scenario: Yellow item without a question
- **WHEN** the reviewer sends feedback with a yellow item's note box blank
- **THEN** later pages do not show the item

#### Scenario: Note on a yellow item without a question
- **WHEN** the reviewer writes a note in a yellow item's note box and sends feedback
- **THEN** the round's implementor addresses the note, and the item can show on the next page

### Requirement: A factory item stays off later pages once shown
A factory item SHALL stay off later pages once a page has shown it, whether or not its issue was filed, until its problem changes. A decision or dispute it stood in for SHALL stay closed after that page, as an answered one does. A failed acceptance it stood in for SHALL rest with it, and SHALL show again once its problems change. A filed factory issue SHALL appear in the next page's "Since round <n>" list with its link.

#### Scenario: Factory item not filed
- **WHEN** page 1 shows a factory item and the reviewer sends feedback without checking "File issue"
- **THEN** page 2 does not show the item

#### Scenario: Bad evidence stays the same
- **WHEN** page 1 shows a factory item for a duplicate command evidence record, and round 1 leaves the evidence as it was
- **THEN** page 2 does not show the item

#### Scenario: Factory item filed
- **WHEN** the reviewer checks "File issue" on a factory item and sends feedback
- **THEN** the next page's "Since round" list links to the issue, and the page does not show the item

#### Scenario: Stood-in decision is edited
- **WHEN** page 1 shows a factory item standing in for a decision, and round 1 changes the decision's title
- **THEN** page 2 does not show the decision

#### Scenario: Stood-in acceptance failure changes
- **WHEN** page 1 shows a factory item standing in for a failed acceptance, and a later acceptance round fails with other problems
- **THEN** the next page shows the acceptance failure again

## MODIFIED Requirements

### Requirement: The late commit item lists the journeys its commits could affect
When commits that no code review read follow the accepted head, the page's Late commit item SHALL also list each acceptance journey those commits could affect, with its code, its title and the commit that touches it. The journeys SHALL be ones an acceptance round recorded exercising. When it lists a journey, it SHALL offer "Retest".

#### Scenario: Journeys affected
- **WHEN** a finalize fix pushed with code review off changes behavior that two journeys exercise
- **THEN** the next page's Late commit item lists both journeys, each with its code, title and the commit that touches it, and offers "Retest"

#### Scenario: No journey affected
- **WHEN** the commits after the accepted head affect no acceptance journey
- **THEN** the Late commit item lists no journeys and offers no "Retest"

#### Scenario: Reviewed fix
- **WHEN** a feedback round's fix changes behavior that a journey exercises, and the round's code review read it
- **THEN** the next page has no Late commit item for it and offers no "Retest" for it

### Requirement: The reviewer's choice on a spec change is carried out
Choosing the spec edit SHALL make the next round make the edit the dispute's entry records, changing the spec and the code together: in the change's delta when the archive has not passed, and in `openspec/specs/` when it has. The page after it SHALL show the spec change. Choosing follow-up or drop SHALL close the dispute without a code change. Follow-up SHALL also file an issue for it, as for any follow-up answer.

#### Scenario: Spec edit chosen
- **WHEN** the reviewer chooses the spec edit and sends feedback
- **THEN** the next round changes the spec and the code together, in the delta before the archive passes and in `openspec/specs/` after it
- **AND** the page after it shows the spec change

#### Scenario: Follow-up chosen
- **WHEN** the reviewer chooses the follow-up and sends feedback with work on another item
- **THEN** the next round files a follow-up issue for it and closes the dispute without changing code, naming the issue in its response

#### Scenario: Spec edit recorded in the log
- **WHEN** the reviewer chooses the spec edit, and the implementor records the edit it made in the dispute's log entry
- **THEN** no later page shows the dispute

### Requirement: Merge
On a merge answer, the run SHALL merge the pull request at the head the page showed, file the follow-up and factory issues the reviewer chose, and end. It MUST NOT merge while the round's archive or finalize has failed, whatever the answer came from; it SHALL ask again, saying why.

#### Scenario: Merge accepted
- **WHEN** the reviewer merges from a page that shows the branch's current head
- **THEN** the pull request is merged at that head and the run ends

#### Scenario: A failure hides Merge
- **WHEN** a plain-text `merge` arrives while the round's finalize has failed
- **THEN** the run does not merge, and asks again, saying finalize failed

### Requirement: A follow-up answer files an issue
When a feedback round starts, the workflow SHALL file one GitHub issue for each answer that chose a follow-up, titled with the item's title as the page showed it, with the item's text, its decision or dispute log entry and the answer's note. It SHALL record the issue's link on the saved answer, and the round's implementor SHALL name the issue in its response.

#### Scenario: Follow-up chosen
- **WHEN** the reviewer chooses "File a follow-up issue" on a dispute and sends feedback with work on another item
- **THEN** the next round files one issue titled with the item's title, holding the dispute's log entry
- **AND** the next page's "Since round" list links to the issue

## REMOVED Requirements

### Requirement: Retest reruns the listed journeys
**Reason**: A round's own commits are read by that round's code review, so they no longer stay on the next page's Late commit item after a retest.
**Migration**: Replaced by "Retest reruns the journeys a late commit could affect", which keeps the rerun and drops the same-round rule.

### Requirement: Settled and answered items stay off later pages
**Reason**: Whether an item is open now comes from the reviewer's answers and the round's response only. An answered decision or dispute no longer comes back when its text changes.
**Migration**: Replaced by "Answered items stay off later pages", "Answered decisions and disputes stay closed", "Asked-for work keeps an item open until it is done" and "A failure answered with no work comes back when it changes".

### Requirement: A factory item rests after its page
**Reason**: A decision or dispute a factory item stood in for no longer comes back when its text changes.
**Migration**: Replaced by "A factory item stays off later pages once shown", which keeps a stood-in decision or dispute closed and still brings back a stood-in acceptance failure whose problems change.
