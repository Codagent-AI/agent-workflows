# Spec Delta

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
- **THEN** the script places the row's item in red, a factory item names it, and no agent is asked to repair the ranking

#### Scenario: Ranking leaves out an open decision
- **WHEN** the ranking has no item for an open decision-log entry and gives no reason for leaving it off
- **THEN** the script places the entry's item in yellow, and a factory item names it

#### Scenario: Decision left off with a reason
- **WHEN** the ranking has no item for an open decision-log entry and gives a reason for leaving it off
- **THEN** the check accepts it

#### Scenario: Ranking leaves out a pull request comment dispute
- **WHEN** the ranking has no item for an open pull request comment dispute
- **THEN** the script places the entry's item in yellow, and a factory item names it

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

### Requirement: A script writes factory items for bad evidence and a placed ranking
A script SHALL write a factory item when acceptance evidence cannot be shown, listing each bad or duplicate screenshot, command or journey record and why. The page SHALL leave out each bad record and each duplicate after the first. A script SHALL also write a factory item when it changes what the ranking agent or the page review wrote, naming each item it placed, moved, merged or dropped, each field it cleared or dropped and why, and each edit or part of an edit it skipped or undid. Filling a fact a script owns, such as a missing type tag or a required item's link, SHALL make no factory item.

#### Scenario: Two records name one output file
- **WHEN** two command evidence records in a round name the same output file
- **THEN** the page shows the first and leaves out the second
- **AND** a factory item lists the second record and why it is not shown, and no failed step is written for it

#### Scenario: Ranking placed by the script
- **WHEN** the ranking leaves out a decision and the script places it in yellow
- **THEN** a factory item names that decision and says the script placed it in yellow

#### Scenario: Evidence field cleared
- **WHEN** the script clears an item's evidence field because it held a sentence instead of a recorded command evidence ID
- **THEN** a factory item names the item and says its evidence was cleared and why

#### Scenario: Only a tag added
- **WHEN** the script's only fix is adding a missing type tag to an item
- **THEN** no factory item is written for it

#### Scenario: Only facts filled
- **WHEN** the script's only changes are adding a missing type tag to one item and filling a required item's link
- **THEN** no factory item is written for them

#### Scenario: Edit skipped
- **WHEN** the script skips a page review edit that removes a failure
- **THEN** a factory item names the edit and says it was not applied

### Requirement: The page review returns edits that a script applies
The page review SHALL return its fixes as a list of edits, each naming by its id the item it changes: remove an item, move it to another tier, change the fields it names among its title, summary, details, options and links while keeping the rest, add an item, or put back a decision the ranking left off. Edits MAY also change the key evidence picks and the "Not tried live" lines; a replacement that names a "Not tried live" line SHALL change that line, keeping the part the edit does not give. A factory item added without a slug SHALL get one made from its title. A script SHALL apply the edits to the placed ranking, and the ranking's check and placing SHALL then run once more. The page SHALL NOT be reviewed again.

#### Scenario: Edits applied
- **WHEN** the page review returns an edit moving an item from orange to yellow and an edit changing another item's summary
- **THEN** the published page shows both changes

#### Scenario: Edit changes one field
- **WHEN** the page review returns an edit that changes only a Late commit item's summary
- **THEN** the published item shows the new summary and keeps its type, title, commit links, size and questions

#### Scenario: Decision left off by mistake
- **WHEN** the ranking left a decision off, saying the design settled it, and the design does not mention it
- **THEN** the page review puts the decision back in a tier, and it is no longer left off

#### Scenario: Check runs after the edits
- **WHEN** the edits leave a required item out
- **THEN** the placing puts it back in its tier

#### Scenario: Replacement of a "Not tried live" line
- **WHEN** the page review returns a replacement naming a "Not tried live" line, with corrected text
- **THEN** the published page shows the corrected line

#### Scenario: Factory item added without a slug
- **WHEN** the page review adds a factory item with a title and no slug
- **THEN** the published page shows the factory item, with a source made from its title

#### Scenario: No edits
- **WHEN** the page review finds nothing to fix
- **THEN** the page is published as the ranking was placed

### Requirement: The script limits what an edit can do
The script SHALL NOT apply an edit that removes a failure or an open dispute, or that removes a decision without giving a reason. An edit that names an item the ranking does not have SHALL be skipped. An edit SHALL also be skipped, leaving the item as it was, when the placement could not keep the item the edit leaves at all: an item with no title or summary, a promoted item with no type, a new finding with no link to a committed file, a factory item that breaks a factory rule, or an item with no link and no record to link to. Any other part of an edit that breaks a ranking rule SHALL NOT stop the rest of the edit: the script SHALL apply the edit, and the placement SHALL mend or drop that part. An edit SHALL NOT be skipped for a fact a script fills, such as an item's type, a commit link or a size. When an edit leaves an item below its required tier, the placing SHALL raise it. A removed decision SHALL count as left off, with the edit's reason. An edit SHALL NOT move a ranked item into factory.

#### Scenario: Edit removes a failure
- **WHEN** an edit removes the item for a failed finalize
- **THEN** the item stays on the page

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
- **THEN** the published item shows the corrected text, and the placement gives it one question per dispute again, which a factory item notes

#### Scenario: Replacement that empties the summary
- **WHEN** a replacement gives an item an empty summary
- **THEN** the edit is skipped, the item keeps its summary, and a factory item names the edit

#### Scenario: Question added to a factory item
- **WHEN** a replacement gives a factory item a question
- **THEN** the edit is skipped, and the factory item stays as it was

### Requirement: Each failed step is an item
The workflow SHALL add an item of type Failure for each failed acceptance, retest, archive or finalize from the run's own results, and, in a feedback round, for a failed base merge, a follow-up issue that could not be filed, a blocked `address-feedback`, a response file the check rejected and a failed description update. Each SHALL be red, except a follow-up issue that could not be filed and a failed description update, which SHALL be at least orange, and a failed acceptance, which the ranking agent SHALL rank by what stopped it: red for an open product defect or a change that was never tested, orange when a fix waits on the person's call, and yellow when the cause is outside the change. The item SHALL start with one line the publisher writes from the run's results, saying what failed. The ranking agent SHALL write the rest of the item: what stopped the step and what it means for the merge, ending with options that fit the cause. When the ranking agent wrote no valid item for the step, the publisher SHALL write a plain item saying what failed and what is left to do, never the step's raw output, ending with the standard question: "Fix it in the next round" (recommended) or "Leave it for me to handle", then "Other". A failed acceptance the publisher places SHALL be red. An item the ranking agent wrote about the same cause SHALL become part of the step's item. Once the reviewer answers a failed step's item without asking for work, later pages SHALL leave it out until the step's problems change.

#### Scenario: Finalize failed
- **WHEN** finalize failed because a check on the final head failed
- **THEN** the item's first line names the check and says the merge is blocked until it passes

#### Scenario: Acceptance did not end ready
- **WHEN** acceptance ran 3 rounds and the last was not ready
- **THEN** the item's first line is "Acceptance didn't end ready after 3 rounds."

#### Scenario: Acceptance fix was blocked
- **WHEN** an acceptance fix reported itself blocked on a decision only the user can make
- **THEN** the item is orange, says acceptance stopped on that decision and links to its decision-log entry

#### Scenario: Acceptance stopped by a problem from outside the change
- **WHEN** the last acceptance round's only finding was a stale line the base branch brought in
- **THEN** the item is yellow

#### Scenario: Failed acceptance placed by the publisher
- **WHEN** the ranking has no item for a failed acceptance
- **THEN** the publisher places the acceptance item in red

#### Scenario: Acceptance push failed
- **WHEN** an acceptance round's push still fails after its repair, and the push after the rounds fails too
- **THEN** no item is written for it, because the run fails and writes no page

#### Scenario: Acceptance stopped by a push, then resumed
- **WHEN** the acceptance rounds ended because a push failed, and a resume's push succeeded
- **THEN** the acceptance item's first line says acceptance stopped because the push failed

#### Scenario: Acceptance never tested the change
- **WHEN** acceptance failed because the run's setup kept the tester from testing
- **THEN** the item is red and says nothing was tested and why
- **AND** its options do not offer fixing it in the next round

#### Scenario: Follow-up issue could not be filed
- **WHEN** a feedback round could not file a follow-up issue
- **THEN** the item is orange unless the ranking agent raises it

#### Scenario: Standard question
- **WHEN** the ranking has no valid item for a failed step
- **THEN** the page shows the publisher's plain item, ending with the standard question with "Fix it in the next round" recommended, and no raw output

#### Scenario: Same cause written twice
- **WHEN** the ranking agent wrote an orange item about the cause of a failed finalize
- **THEN** the page shows one red item for both

#### Scenario: Failure left to the reviewer
- **WHEN** the reviewer answers a failed step's item with "Leave it for me to handle" and the next round leaves its problems as they were
- **THEN** the next page does not show the item
- **AND** a later page shows it again if its problems change

#### Scenario: Push failed in a feedback round
- **WHEN** a feedback round's push still fails after its repair
- **THEN** the run fails, and the round writes no page

### Requirement: The fallback keeps the agent's valid questions and picks
When the script places items itself, it SHALL write each one plainly: a title from the entry's heading or the behavior it covers, without its code, a one-line summary saying what is open, and a labeled link to its source, never a code, a file path or a whole log entry in the text. It SHALL give the standard question to each item without a valid one, and to a dispute that needs a spec change an option to make the edit its entry records, worded without quoting it, the follow-up and the drop options, or only the last two when it records no edit. It SHALL remove from a yellow item the agent wrote a question whose every option has the kind accept. It SHALL keep the key evidence that names the run's screenshots or command evidence, at most five, and drop the rest. When no pick is valid, the page SHALL have no key evidence section, and all evidence SHALL still show.

#### Scenario: Item placed by the script
- **WHEN** the script places a required item the ranking left out
- **THEN** the item ends with the standard question

#### Scenario: Decision placed by the script
- **WHEN** the script places a decision-log entry headed `DECIDE-5: Fixture cleanup uses a temporary folder`
- **THEN** the item's title is "Fixture cleanup uses a temporary folder", its text has no `DECIDE-5`, and it links to the entry on GitHub

#### Scenario: Spec-change dispute placed by the script
- **WHEN** the script places a dispute that needs a spec change and its entry records an edit
- **THEN** the item is orange, and its question offers making that edit, filing a follow-up issue, and dropping it

#### Scenario: Spec edit written in bold
- **WHEN** the dispute's entry records its edit on a line written as `**Spec edit:** ...`
- **THEN** the item's question offers making that edit

#### Scenario: Yellow question that asks no work
- **WHEN** the ranking has a yellow item whose only question offers keeping it or leaving it
- **THEN** the script removes the question, and the item has none

#### Scenario: Some picks invalid
- **WHEN** the ranking names two real screenshots and one that does not exist
- **THEN** the page's key evidence shows the two real screenshots

#### Scenario: No valid pick
- **WHEN** none of the ranking's key evidence names real evidence
- **THEN** the page has no key evidence section
- **AND** all evidence still shows

### Requirement: Features only tests checked go on a list
The ranking SHALL list, under "Not tried live", each feature that acceptance never tried live and that only automated tests checked, one line per feature naming the tests that check it, with no question, unless the feature is a concern by area. A checklist row that is not verified but names an existing test, when finalize passed with its checks, SHALL be on the list or in an item. The check SHALL reject a ranking that leaves one out, and the fallback SHALL add it to the list.

#### Scenario: One line per feature
- **WHEN** three behaviors of Retest and two of the screenshot viewer passed only automated tests, acceptance never tried them, and acceptance tried both areas live
- **THEN** the list has one line for Retest and one for the viewer, each naming the tests that check it
- **AND** neither is an item

#### Scenario: Row left out
- **WHEN** a checklist row is not verified, names an existing test, finalize passed with its checks, and the ranking puts the row on neither the list nor an item
- **THEN** the check rejects the ranking, naming the row

#### Scenario: Fallback adds the row
- **WHEN** the ranking leaves out such a row
- **THEN** the script adds the row's behavior to the list

### Requirement: Each item leads with a summary
Each item SHALL have a title, a summary of about 400 characters saying what is wrong or at stake, and optional details. The check SHALL reject a summary longer than 600 characters. When the script places the items, it SHALL keep at most 400 characters of a longer summary, ending at a sentence, or at a word when one sentence is longer, and move the rest into the details.

#### Scenario: Slightly long summary
- **WHEN** an item's summary is 450 characters
- **THEN** the check accepts it

#### Scenario: Summary far too long
- **WHEN** an item's summary is 700 characters
- **THEN** the check rejects the ranking, naming the item

#### Scenario: Fallback trims a summary
- **WHEN** the ranking has a 700-character summary
- **THEN** the item's summary keeps its sentences up to 400 characters, and the rest starts its details

### Requirement: The page review checks each page before it is published
After the ranking's check and placing, a fresh agent on the `@lead` role SHALL review the page's content before the page is published. It SHALL review every page, feedback rounds included, whether or not the run's code review is on. It SHALL read the assembled page data, the run's records, including its artifacts folder and its run log, which records each agent's messages and tool calls, and the list of files the pull request changes. It MUST NOT edit the checkout.

#### Scenario: First page of a run
- **WHEN** the ranking of a run's first page passes its check and placing
- **THEN** the page review reads the assembled page data before the page is published

#### Scenario: Feedback round
- **WHEN** a feedback round's ranking is placed
- **THEN** the page review checks that round's page before it is published

#### Scenario: Code review off
- **WHEN** the run's review strategy is none
- **THEN** the page review still checks the page

#### Scenario: Checkout untouched
- **WHEN** the page review finishes
- **THEN** the checkout has no change from it

### Requirement: Scripts fill the facts they own
After the ranking and again after the page review's edits, a script SHALL set on each item the facts it owns: the type of each record the item covers, its sources, the link of each required record the item covers when the item lacks it, each late commit's link and size from git, and the standard options. The check SHALL NOT reject an item for a missing or different fact that a script fills, and SHALL NOT look in an item's text for a size or a `Tests:` sentence.

#### Scenario: Late commit without its size
- **WHEN** the ranking writes a Late commit item whose details give no size and no `Tests:` sentence
- **THEN** the check accepts it, and the page shows the commit's link and its size as git reports it

#### Scenario: Wrong size in the text
- **WHEN** the ranking's details say a late commit changed two files, and git says it changed three
- **THEN** the page shows the size git reports

#### Scenario: Type left out
- **WHEN** the ranking merges a failed behavior and a dispute into one item and types it only Failure
- **THEN** the page shows the item's type as `Failure, Dispute`

#### Scenario: Required record's link left out
- **WHEN** the ranking writes an item that covers a checklist row and has no link to the row
- **THEN** the check accepts it, the page links the item to the row, and no factory item names the link

## ADDED Requirements

### Requirement: The placement mends a field that breaks a rule
When an item the ranking agent or the page review wrote has a field that breaks a ranking rule, and the fix is clear, the placement SHALL fix or drop that field and keep the rest of the item. It SHALL clear an evidence field that names no recorded command evidence, drop a retest option from an item with no journeys, drop a left-off entry that is not an agent decision, and fill a missing or broken link from the records of the item's sources.

#### Scenario: Evidence that is not an ID
- **WHEN** an item's evidence field holds a sentence or several IDs
- **THEN** the item is placed with its evidence cleared, and keeps its title, summary, links and questions

#### Scenario: Retest with no journeys
- **WHEN** an item that lists no journeys offers a retest option
- **THEN** the item is placed without that option, and keeps its other options

#### Scenario: Left-off entry for a review finding
- **WHEN** the ranking leaves off a review finding with a reason
- **THEN** the left-off entry is dropped, and the finding is placed in its required tier

#### Scenario: Item with no links
- **WHEN** an item covering a checklist row and a decision has no links
- **THEN** the item is placed with links to the row's evidence and the decision's log entry

#### Scenario: Nothing to mend from
- **WHEN** a new finding has no links and no source with a record to link to
- **THEN** the item is dropped, and a factory item names it and says why

### Requirement: A live test gets CI credit only when CI runs it
A checklist row that is not verified and names a test whose plan entry marks it live SHALL count as verified by CI only when that entry says CI runs the test. Naming the test's file, or another test, as well SHALL NOT change that.

#### Scenario: Live test outside CI
- **WHEN** a checklist row is not verified, names a live test whose plan entry does not say CI runs it, and finalize passed CI
- **THEN** the row's item is red

#### Scenario: Live test file named too
- **WHEN** such a row also names the live test's committed file
- **THEN** the row's item is still red

#### Scenario: Live test and a CI test named
- **WHEN** such a row names a live test whose plan entry does not say CI runs it, and also names a test CI runs
- **THEN** the row's item is still red

#### Scenario: Live test CI runs
- **WHEN** a checklist row is not verified, names a live test whose plan entry says CI runs it, and finalize passed CI
- **THEN** the row counts as verified by that test

### Requirement: The ranking reads every round's exploration log
The ranking agent SHALL read the exploration log of each acceptance round, not only the last.

#### Scenario: Problem seen in round 1
- **WHEN** round 1's tester logged a problem in a live trial, and round 3's log does not mention it
- **THEN** the ranking agent reads it in `exploration-log-round-1.md` and can rank it
