# Spec Delta

## ADDED Requirements

### Requirement: A factory problem is reported only when it had a cost
The ranking and the page review SHALL write a factory item only for a factory mistake that, by the time the page is written:
- lost an agent's work, or left a needed check undone;
- put something false on the page, in the pull request or in a committed record;
- gave the person an extra decision;
- spent a whole round or pass that could not have helped when it started; or
- changed something outside the run, against the plan or unexplained.

#### Scenario: Mistake put right later
- **WHEN** acceptance's CI report counted skipped tests as passed, and finalize later ran those tests and they passed
- **THEN** no factory item reports it

#### Scenario: Mistake put right at the cost of a round
- **WHEN** a mistake of the factory's was put right, and putting it right took an acceptance round that could not have helped
- **THEN** a factory item reports the round

#### Scenario: Step kept to the pack's limits
- **WHEN** the test plan gave acceptance an automated suite, and the tester did not run it because the pack tells it not to
- **THEN** no factory item reports it

#### Scenario: Round that found a setup problem
- **WHEN** round 1 could not build the product in the tester's container, the fix prepared another one, and round 2 passed
- **THEN** no factory item reports round 1

#### Scenario: Round that could not help
- **WHEN** a round started only to retest something that needed the person's permission first
- **THEN** a factory item says the round was spent and why

#### Scenario: Check left undone
- **WHEN** a mistake of the factory's used up the live runs, so a check the change needed never ran
- **THEN** a factory item says which kind of check was left undone and what used up the runs

## MODIFIED Requirements

### Requirement: A script checks the ranking
A script SHALL build its own list of required items from files the ranking agent does not write. It SHALL place each required item the ranking leaves out, or ranks lower than its tier, in that tier itself, keeping every valid item the ranking agent gave. No agent SHALL be asked to repair the ranking. The required tiers are:
- the checklist's failed rows, its unverified rows that no test counts for, and each failed step other than acceptance, a follow-up issue and the description must be red;
- a follow-up issue that could not be filed and a failed description update must be at least orange;
- a failed acceptance must be an item, at any tier, or be covered by a factory item;
- each other open dispute-log entry other than a pull request comment, spec-change disputes included, must be at least orange or be covered by a factory item, and the commits after the accepted head that no code review read must be at least orange;
- each open pull request comment dispute must be at least yellow or be covered by a factory item;
- each open decision-log entry must be at least yellow, be covered by a factory item, or be left off with a reason.

A decision-log or dispute-log entry SHALL be open until the reviewer's answers close it, as the review response says, whatever its log text says. A response to a question that an item's entries share SHALL settle every entry that shares it. An entry with a question of its own SHALL be settled only by the response to that entry. An item the reviewer's answers closed SHALL NOT be required again, except a failure whose checklist row or problems change.

#### Scenario: Spec-change dispute in orange
- **WHEN** the ranking puts a dispute that needs a spec change in orange
- **THEN** the check accepts it

#### Scenario: Failed acceptance in yellow
- **WHEN** the ranking puts a failed acceptance in yellow
- **THEN** the check accepts it

#### Scenario: Ranking leaves out a required item
- **WHEN** the ranking omits a failed checklist row
- **THEN** the script places the row's item in red, no factory item reports it, and no agent is asked to repair the ranking

#### Scenario: Ranking leaves out an open decision
- **WHEN** the ranking has no item for an open decision-log entry and gives no reason for leaving it off
- **THEN** the script places the entry's item in yellow, and no factory item reports it

#### Scenario: Decision left off with a reason
- **WHEN** the ranking has no item for an open decision-log entry and gives a reason for leaving it off
- **THEN** the check accepts it

#### Scenario: Ranking leaves out a pull request comment dispute
- **WHEN** the ranking has no item for an open pull request comment dispute
- **THEN** the script places the entry's item in yellow, and no factory item reports it

#### Scenario: Decision settled in an earlier round
- **WHEN** the reviewer kept a decision's item as it is in round 1
- **THEN** the round 2 ranking need not include it

#### Scenario: Log text is not read
- **WHEN** a decision-log entry has a line saying it was settled in a review round, and no page has asked the reviewer about it
- **THEN** the entry is still required

#### Scenario: Grouped answer
- **WHEN** an item covering two decisions was answered in round 1 and the response record marks it fixed
- **THEN** neither decision is required in round 2

#### Scenario: Declined answer stays open
- **WHEN** the response record marks a decision's answer declined
- **THEN** the decision is still required in the next round

#### Scenario: Disputes with questions of their own
- **WHEN** an item covering two spec-change disputes asked one question for each, and the response record marks one fixed and the other declined
- **THEN** only the fixed dispute is settled, and the declined one is still required in the next round

#### Scenario: Ranking is still wrong after its repair
- **WHEN** the ranking leaves out one required item and underranks another
- **THEN** no repair runs: the script keeps every valid item the ranking agent gave, places the missing item and raises the underranked one to its tier, and the package is written

#### Scenario: Ranking agent's judgment
- **WHEN** the ranking agent puts a required item above its minimum, such as an open decision in orange
- **THEN** the check accepts the tier the ranking agent gave it

### Requirement: Factory items report what the factory did wrong
The ranking agent SHALL write a factory item, of type Factory, for each thing the factory itself did wrong that had one of the costs the requirement "A factory problem is reported only when it had a cost" lists, saying what happened and what it cost. The factory is the pack's workflows, commands and scripts and the Archon engine that runs them. A change outside the run that no step explained, such as a push the pull request did not call for, SHALL also be a factory item. What happened outside the factory, such as a pull request review bot that skipped the pull request, a CI service, the forge, a model provider or the repository's own instructions, MUST NOT be a factory item, since the factory cannot fix it. Since its issue is public, a factory item MUST NOT include private details of the run's repository: its name, owner or pull request, what its product and tests do, its code, file contents or log output. It SHALL describe what the factory did in general terms. A factory item SHALL have no tier and no question, and MUST NOT cover the pull request's content. When a factory mistake changed the pull request, the fix it needs SHALL be an ordinary item, and the mistake behind it MAY also be a factory item.

#### Scenario: Wasted round
- **WHEN** an acceptance round was repeated without fixing the merge conflict that stopped it
- **THEN** a factory item says a round was spent without a fix and what that cost
- **AND** it has no tier and no question

#### Scenario: Factory mistake changed the pull request
- **WHEN** an acceptance fix resolved a merge conflict by dropping a line the change added
- **THEN** an ordinary item asks about restoring the line
- **AND** a factory item may also report the mistake

#### Scenario: Unexplained run behavior
- **WHEN** a trial pull request was merged during acceptance and no step's records say why
- **THEN** it is a factory item, not a concern that asks the reviewer to explain it

#### Scenario: Review bot skipped the pull request
- **WHEN** the pull request review bot skipped the pull request and reported its check as passing
- **THEN** no factory item reports it

#### Scenario: Factory mistake while testing a private product
- **WHEN** the factory reran a test that creates a record in the product's outside system more often than the test plan allowed
- **THEN** a factory item says live tests were rerun past the plan's limit and which steps did it
- **AND** it names neither the repository nor the system, and does not say what the test creates

### Requirement: A factory item can stand in for a decision, a dispute or a failed acceptance
A factory item MAY list as its source an open decision, an open dispute or a failed acceptance whose entry is only about what the run did and changed nothing in the pull request. It MAY list a decision only when its problem had one of the costs a factory item needs; any other decision that is only about the run SHALL be left off with a reason. A decision that still asks the person to choose something, such as whether to allow a retest, is not only about the run and SHALL stay on the page. A stand-in for a dispute or a failed acceptance needs no cost. The check SHALL count it as that required item, so the same mistake does not appear twice. The check SHALL reject a factory item that lists any other required item, such as a checklist row, another failed step or a late commit.

#### Scenario: Wasted round recorded as a decision
- **WHEN** a decision records that the first acceptance round was repeated without fixing the conflict that stopped it, and the ranking writes a factory item that lists the decision
- **THEN** the check accepts the ranking, and no other item covers the decision

#### Scenario: Unverified row moved to the factory section
- **WHEN** the ranking writes a factory item that lists a checklist row never verified because the tester's browser could not resize
- **THEN** the check rejects the ranking, naming the row

#### Scenario: Run decision that cost nothing
- **WHEN** a decision records that the tester switched to another way of starting its test server, and the round went on
- **THEN** the ranking leaves the decision off with that reason, and no factory item reports it

#### Scenario: Retest that needs the person
- **WHEN** a decision asks the person to allow one more live run, and no factory mistake caused it
- **THEN** the ranking shows it as an ordinary item with a question, and does not leave it off

#### Scenario: Dispute about the run
- **WHEN** an open dispute is only about how the run recorded its evidence and changed nothing in the pull request
- **THEN** a factory item may stand in for it

### Requirement: A script writes factory items for bad evidence and a placed ranking
A script SHALL write a factory item when acceptance evidence cannot be shown, listing each bad or duplicate screenshot, command or journey record and why. The page SHALL leave out each bad record and each duplicate after the first. A script SHALL also write a factory item when it drops an item of the ranking agent's or the page review's because the item could not be shown, or skips a page review edit to an item or to a "Not tried live" line, naming each and why. It SHALL write none for anything else it changes: a field it fills, mends or clears, an item it places, moves or merges, an item it drops when every source the item lists is on the page or was already settled, unless it is a factory item with no factory code of its own, a left-off entry, a "Not tried live" line, or a key evidence pick.

#### Scenario: Two records name one output file
- **WHEN** two command evidence records in a round name the same output file
- **THEN** the page shows the first and leaves out the second
- **AND** a factory item lists the second record and why it is not shown, and no failed step is written for it

#### Scenario: Ranking placed by the script
- **WHEN** the ranking leaves out a decision and the script places it in yellow
- **THEN** no factory item is written for it

#### Scenario: Evidence field cleared
- **WHEN** the script clears an item's evidence field because it held a sentence instead of a recorded command evidence ID
- **THEN** no factory item is written for it

#### Scenario: Only a tag added
- **WHEN** the script's only fix is adding a missing type tag to an item
- **THEN** no factory item is written for it

#### Scenario: Only facts filled
- **WHEN** the script's only changes are adding a missing type tag to one item and filling a required item's link
- **THEN** no factory item is written for them

#### Scenario: Edit skipped
- **WHEN** the script skips a page review edit that removes a failure
- **THEN** a factory item names the edit and says it was not applied

#### Scenario: Item covered by another
- **WHEN** the ranking gives two items the same source, and the script keeps the first
- **THEN** no factory item is written for the second

#### Scenario: Only one of its sources is covered
- **WHEN** the script drops an item that lists a decision settled in an earlier round and a finding nothing else on the page covers
- **THEN** a factory item names the item and says why it was dropped

#### Scenario: Factory item without its code
- **WHEN** the ranking writes a factory item that lists only a decision and no factory code, and the script drops it and places the decision
- **THEN** a factory item names the dropped item and says why

#### Scenario: Item that could not be shown
- **WHEN** the script drops an item because it has no usable link and no source with a record to link to
- **THEN** a factory item names the item and says why it was dropped

#### Scenario: Evidence pick that does not exist
- **WHEN** the page review picks a key evidence file the run does not have
- **THEN** the pick is left out, and no factory item is written for it

### Requirement: The page review traces factory items to a cause
The page review SHALL trace each factory item the ranker wrote, and each change outside the run that no step explains, to its cause in the run's records, and SHALL add the cause and the evidence for it to the item. When the cause is in the pull request, the item SHALL become a red concern of type Failure. When the cause is outside the factory, the page review SHALL remove the item, or make it an ordinary concern when it changed the pull request. It SHALL remove a factory item whose problem had none of the costs a factory item needs, unless the item stands in for an open dispute or a failed acceptance, and SHALL add one only for a problem that had a cost. Factory items a script wrote SHALL NOT be traced or removed.

#### Scenario: Unexplained merge
- **WHEN** a trial pull request was merged and no item says why
- **THEN** a factory item names the push that caused it, the step that made it, and the evidence in the run's records

#### Scenario: Cause in the repository's instructions
- **WHEN** a factory item says the pack's rule made an agent remove tests, and the records show the agent followed a rule in the repository's own instructions
- **THEN** the item becomes an ordinary concern that names that rule and links to where it is written

#### Scenario: Cause in an outside service
- **WHEN** a factory item says the run let the pull request through without the review bot's review, and the records show the bot skipped it on its own
- **THEN** the page review removes the item

#### Scenario: Cause in the pull request
- **WHEN** the page review traces a factory item to code the pull request changes
- **THEN** the item becomes a red Failure concern with a question

#### Scenario: Factory item a script wrote
- **WHEN** a script wrote a factory item for a duplicate evidence record
- **THEN** the page review does not trace it

#### Scenario: Problem without a cost
- **WHEN** the ranker's factory item says a check had to be started twice, and the records show the second start worked and nothing was lost
- **THEN** the page review removes the item

#### Scenario: Stand-in for a dispute
- **WHEN** a factory item stands in for an open dispute about how the run recorded its evidence, and the problem had no cost
- **THEN** the page review keeps the item

#### Scenario: Ranked decision about the run
- **WHEN** the ranking shows a decision that is only about the run, had no cost and asks the person nothing
- **THEN** the page review removes it with that reason

#### Scenario: Missed problem with a cost
- **WHEN** the records show a review round ran that could not have helped, and no item says so
- **THEN** the page review adds a factory item with the cause and the evidence for it

### Requirement: The script limits what an edit can do
The script SHALL NOT apply an edit that removes a failure or an open dispute, that removes a decision without giving a reason, or that removes any other item or "Not tried live" line the page must have and nothing else on it covers. An edit that names an item the ranking does not have SHALL be skipped. An edit SHALL also be skipped, leaving the item as it was, when the placement could not keep the item the edit leaves at all: an item with no title or summary, a promoted item with no type, a new finding with no link to a committed file, a factory item that breaks a factory rule, or an item with no link and no record to link to. Any other part of an edit that breaks a ranking rule SHALL NOT stop the rest of the edit: the script SHALL apply the edit, and the placement SHALL mend or drop that part. An edit SHALL NOT be skipped for a fact a script fills, such as an item's type, a commit link or a size. When an edit leaves an item below its required tier, the placing SHALL raise it. A removed decision SHALL count as left off, with the edit's reason. An edit SHALL NOT move a ranked item into factory.

#### Scenario: Edit removes a failure
- **WHEN** an edit removes the item for a failed finalize
- **THEN** the item stays on the page

#### Scenario: Edit removes a required line
- **WHEN** an edit removes the "Not tried live" line of a checklist row that only CI verified, and nothing else covers the row
- **THEN** the line stays as it was, and a factory item names the edit

#### Scenario: Decision removed with a reason
- **WHEN** an edit removes a decision item and says the approved design already made that choice
- **THEN** the item is not on the page, and the check counts the decision as left off

#### Scenario: Edit names an unknown item
- **WHEN** an edit names an item the ranking does not have
- **THEN** the script skips it

#### Scenario: Ranked item moved into factory
- **WHEN** an edit moves an orange item into factory
- **THEN** the script skips it, and the item stays orange

#### Scenario: Correction without a type
- **WHEN** an edit corrects a false sentence in a Late commit item's details and gives no type and no `Tests:` sentence
- **THEN** the script applies it, and the published item shows the correction with its type and size

#### Scenario: Replacement without a required type
- **WHEN** an edit replaces an item that lists a decision source, and its new type leaves out Agent decision
- **THEN** the published item shows the edit's text, with Agent decision added to its type

#### Scenario: Correction with a broken question
- **WHEN** an edit corrects an item's text and replaces its two spec-change dispute questions with one question covering both
- **THEN** the published item shows the corrected text, and the placement gives it one question per dispute again, and no factory item is written for it

#### Scenario: Replacement that empties the summary
- **WHEN** a replacement gives an item an empty summary
- **THEN** the edit is skipped, the item keeps its summary, and a factory item names the edit

#### Scenario: Question added to a factory item
- **WHEN** a replacement gives a factory item a question
- **THEN** the edit is skipped, and the factory item stays as it was
