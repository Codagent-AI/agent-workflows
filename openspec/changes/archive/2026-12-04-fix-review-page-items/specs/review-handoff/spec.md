# Spec Delta

## ADDED Requirements

### Requirement: The page review checks each page before it is published
After the ranking's check, repair and placing, a fresh agent on the `@lead` role SHALL review the page's content before the page is published. It SHALL review every page, feedback rounds included, whether or not the run's code review is on. It SHALL read the assembled page data, the run's records, including its artifacts folder and its run log, which records each agent's messages and tool calls, and the list of files the pull request changes. It MUST NOT edit the checkout.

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

### Requirement: The page review checks each item against the records
The page review SHALL ask of each item whether it is true against the run's records, judged against the base branch, still a difference the pull request makes, and has options that make sense, and whether each piece of evidence shows what its line says. It SHALL fix what fails through its edits.

#### Scenario: Evidence that does not show its claim
- **WHEN** a key evidence entry's line says single trusted entries are still trusted and its excerpt shows only refusals
- **THEN** the page review takes the entry out of key evidence or raises the gap as a concern

#### Scenario: Item about an earlier round
- **WHEN** an item says checks were removed and then restored within the run, and the pull request's diff against the base branch leaves those checks unchanged
- **THEN** the page review removes the item, or rewrites it to say only what the pull request still changes

#### Scenario: Decision the definition settled
- **WHEN** a decision item records a choice the approved design already made
- **THEN** the page review removes the item and gives that as the reason it is left off

#### Scenario: Item judged against an earlier round
- **WHEN** an item says the product used to fail where it did fail only in an earlier round of this run
- **THEN** the page review rewrites it against the base branch

### Requirement: The page review is not a code review
The page review MUST NOT review the pull request's code. It SHALL read a changed file's diff only when an item points to that file. When it notices a defect in the code anyway, it SHALL add it as a concern of type New finding: red when it breaks a spec behavior, otherwise orange, with a question whose recommended option is "Fix it in the next round", and links to the file and lines.

#### Scenario: Defect noticed while checking an item
- **WHEN** the page review, reading the diff of a file an item points to, notices that a changed function ignores an error
- **THEN** the page has an orange New finding concern about it, linking to the lines, with "Fix it in the next round" recommended

#### Scenario: Defect that breaks a spec behavior
- **WHEN** the defect the page review notices breaks a spec behavior
- **THEN** its New finding concern is red

#### Scenario: Files no item points to
- **WHEN** the pull request changes a file that no item points to
- **THEN** the page review does not read that file's diff

### Requirement: The page review traces factory items to a cause
The page review SHALL trace each factory item the ranker wrote, and each run behavior the records do not explain, to its cause in the run's records, and SHALL add the cause and the evidence for it to the item. When the cause is in the pull request, the item SHALL become a red concern of type Failure. Factory items a script wrote SHALL NOT be traced.

#### Scenario: Unexplained merge
- **WHEN** a trial pull request was merged and no item says why
- **THEN** a factory item names the push that caused it, the step that made it, and the evidence in the run's records

#### Scenario: Cause in the repository's instructions
- **WHEN** a factory item says the pack's rule made an agent remove tests, and the records show the agent followed a rule in the repository's own instructions
- **THEN** the item names that rule and where it is written

#### Scenario: Cause in the pull request
- **WHEN** the page review traces a factory item to code the pull request changes
- **THEN** the item becomes a red Failure concern with a question

#### Scenario: Factory item a script wrote
- **WHEN** a script wrote a factory item for a duplicate evidence record
- **THEN** the page review does not trace it

### Requirement: The page review returns edits that a script applies
The page review SHALL return its fixes as a list of edits, each naming the item it changes: remove an item, move it to another tier, replace its text, options or links, add an item, or put back a decision the ranking left off. Edits MAY also change the key evidence picks and the "Not tried live" lines. A script SHALL apply the edits to the placed ranking, and the ranking's check and placing SHALL then run once more. The page SHALL NOT be reviewed again.

#### Scenario: Edits applied
- **WHEN** the page review returns an edit moving an item from orange to yellow and an edit replacing another item's summary
- **THEN** the published page shows both changes

#### Scenario: Decision left off by mistake
- **WHEN** the ranking left a decision off, saying the design settled it, and the design does not mention it
- **THEN** the page review puts the decision back in a tier, and it is no longer left off

#### Scenario: Check runs after the edits
- **WHEN** the edits leave a required item out
- **THEN** the placing puts it back in its tier

#### Scenario: No edits
- **WHEN** the page review finds nothing to fix
- **THEN** the page is published as the ranking was placed

### Requirement: The script limits what an edit can do
The script SHALL NOT apply an edit that removes a failure or an open dispute, or that removes a decision without giving a reason. An edit that names an item the ranking does not have, or that the script cannot apply, SHALL be skipped. When an edit leaves an item below its required tier, the placing SHALL raise it. A removed decision SHALL count as left off, with the edit's reason. An edit SHALL NOT move a ranked item into factory.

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

### Requirement: A failed page review script leaves the page as placed
When the page review's own preparation or the applying of its edits fails, the page SHALL be published from the ranking as it was placed, with a factory item saying that the page was not reviewed, or that its edits were not applied, and why. The run SHALL go on. An error in assembling the page's content, which publish also needs, SHALL fail the publish, as it does today.

#### Scenario: Preparing the review fails
- **WHEN** the script that prepares the page review fails while listing the files the pull request changes
- **THEN** the page review does not run, and the page is published from the placed ranking
- **AND** a factory item says the page was not reviewed and why

#### Scenario: Applying the edits fails
- **WHEN** the script that applies the page review's edits fails
- **THEN** the page is published from the placed ranking
- **AND** a factory item says the edits were not applied and why

### Requirement: A page review agent that fails outright fails the run
The page review SHALL be tried once more when it fails on a transient error or ends without output that fits its schema. When it still fails, the run SHALL fail, and resuming the run SHALL run the page review again.

#### Scenario: Second attempt succeeds
- **WHEN** the page review's first attempt ends without output that fits its schema and the second returns edits
- **THEN** the edits are applied and the page is published

#### Scenario: Both attempts fail
- **WHEN** both attempts of the page review fail
- **THEN** the run fails, naming the page review, and resuming it runs the page review again

### Requirement: Concerns the page review adds have their own source
A concern the page review adds, or a factory item it turns into a concern, SHALL have a source of its own that the check accepts in a tier without a matching required entry. A later round SHALL track that source like any other item's: its answer, whether it changed, and whether it is required again.

#### Scenario: Factory item becomes a concern
- **WHEN** the page review turns a factory item into a red Failure concern
- **THEN** the check accepts it in red

#### Scenario: Added concern answered
- **WHEN** the reviewer answers a New finding concern with "Leave it for me to handle" in round 1 and nothing it covers changes
- **THEN** round 2 does not require it

### Requirement: Only listed late commits are commit sources
After the ranking, a script SHALL remove from each item every commit source that is not on the run's list of commits after the accepted head, and SHALL drop an item left with no source.

#### Scenario: Reviewed commit cited as late
- **WHEN** an item cites a commit that the finalize review already covered and the list of late commits does not include
- **THEN** the script removes that commit from the item's sources
- **AND** drops the item when it has no other source

## MODIFIED Requirements

### Requirement: Every run whose acceptance rounds end writes a review page
At the end of every run whose acceptance rounds end, ready or not, whatever failed before other than a push, and at the end of every feedback round, the workflow SHALL write the review package as that round's review page, unless `stop_after` is `acceptance` or `review_page` is off. The package SHALL surface what went wrong or needs the person's call, and leave out what went right apart from the key evidence. The workflow MUST NOT write a page for a head that is not the pull request's head on GitHub; the run SHALL fail instead.

#### Scenario: Run ends after a failed step
- **WHEN** acceptance, the archive or finalize failed, other than by a push
- **THEN** the package is still written, with an item for each failure

#### Scenario: Push still fails
- **WHEN** a push still fails after its repair
- **THEN** the run fails and no page is written for it

#### Scenario: Head is not on GitHub
- **WHEN** the head the page would show is not the pull request's head on GitHub
- **THEN** no page is written and the run fails, saying the head is not on GitHub

#### Scenario: Feedback round ends
- **WHEN** a feedback round finishes its publish
- **THEN** the package is written as that round's page

#### Scenario: Package cannot be written
- **WHEN** the review page cannot be written
- **THEN** the run fails

#### Scenario: Page turned off
- **WHEN** `review_page` is off and the acceptance rounds end
- **THEN** no ranking, page review or page is made

### Requirement: Every item is ranked in one tier
The reviewer, in a fresh session after finalize, SHALL rank every item from the testing evidence, the decision log and the dispute log into exactly one of red, orange and yellow, by the rules below, except a factory item, which has no tier. Every open dispute-log entry SHALL be ranked or covered by a factory item. Every open decision-log entry SHALL be ranked, covered by a factory item, or left off with a reason, which the page does not show. Each item's impact SHALL be judged against the base branch, never against an earlier round of the same run. A decision SHALL be ranked by how costly it would be if it is wrong, whether or not it changes behavior. Items that share one root cause SHALL become one item, in the highest tier any of them reaches, listing each symptom. When finalize passed CI, a checklist row that is not verified but names an automated test a CI suite runs SHALL count as verified by that test. A spec behavior that acceptance tried and saw pass SHALL NOT be an item. A behavior that only automated tests checked, which acceptance never tried, SHALL go on the "Not tried live" list, unless it is a concern by area. A dispute asking for a spec change SHALL be at least orange, since it needs an answer, and red only when its gap should block the merge. An item SHALL be yellow only when it has no question or its recommended option accepts it as it is, with no further work. An item that would otherwise be yellow but recommends a fix, a retest, a review round or any other work SHALL be orange. A red or orange item MAY recommend accepting it as it is.

#### Scenario: Red items
- **WHEN** a spec behavior failed, a checklist row is failed or is not verified with no test that counts for it, a decision departs from the definition, or a dispute asks for a spec change whose gap should block the merge
- **THEN** the item is red

#### Scenario: Orange items
- **WHEN** a decision changes scope, weakens a guarantee, affects other callers, is costly to reverse, or would be costly if wrong in cost, security, performance, test strength or maintainability; a high or medium review finding was declined, is disputed or was never fixed; an audit finding was not fixed; a pull request comment was not fixed and leaving it could change behavior or weaken a guarantee; or commits follow the accepted head
- **THEN** the item is orange, unless a red rule also applies

#### Scenario: Spec change that need not block the merge
- **WHEN** a pull request comment the finalize fixer declined asks for a spec change to cover a narrow edge case
- **THEN** the item is orange, not red

#### Scenario: Decision that changes no behavior
- **WHEN** a decision changes nothing the product does but weakens a test or adds a heavy dependency
- **THEN** the item is orange

#### Scenario: Yellow items
- **WHEN** a decision or dispute meets no red or orange rule
- **THEN** the item is yellow

#### Scenario: Orange item that recommends accepting
- **WHEN** a commit landed after acceptance and the agent recommends keeping it as it is
- **THEN** the item stays orange, with keeping it as its recommended option

#### Scenario: Yellow item that recommends work
- **WHEN** a decision meets no red or orange rule, but the agent recommends fixing it in the next round
- **THEN** the item is orange, with the fix as its recommended option

#### Scenario: Unverified row has a named test
- **WHEN** a checklist row is not verified, names an automated test that a CI suite runs, and finalize passed CI
- **THEN** the row counts as verified by that test: it is not red, and it goes on the "Not tried live" list unless it is a concern by area

#### Scenario: Named test outside CI
- **WHEN** a checklist row is not verified and names an automated test that no CI suite runs
- **THEN** the item is red, because no run records that test passing at the final head

#### Scenario: Unfixed comment is a style preference
- **WHEN** the finalize fixer did not fix a pull request comment that asked only for a style preference
- **THEN** the ranking agent may put it in yellow, with its Dispute type

#### Scenario: White items
- **WHEN** acceptance tried a spec behavior and saw it pass
- **THEN** it is not an item, since there is no white tier, and the page's evidence shows what verified it

#### Scenario: Behaviors never tried live
- **WHEN** behaviors passed only automated tests and acceptance never tried them, in an area acceptance tried live
- **THEN** they are not items, and they go on the "Not tried live" list

#### Scenario: Symptoms share a cause
- **WHEN** a failed behavior and a disputed finding come from the same defect
- **THEN** they are one red item that lists both

#### Scenario: Decision left off
- **WHEN** a decision-log entry records a choice the approved design already made, and the ranking leaves it off with that reason
- **THEN** the page has no item for it and does not show the reason

#### Scenario: Dispute cannot be left off
- **WHEN** an open dispute-log entry has no item and no factory item covers it
- **THEN** the ranking does not cover it, whatever reason it gives

#### Scenario: Impact judged against the base branch
- **WHEN** the first round of a run failed a behavior, a later round fixed it, and the base branch never had the behavior
- **THEN** no item says the pull request fixes a failure of that behavior

### Requirement: Each item has a type
Each ranked item SHALL have a type: Risk for a spec behavior that is not verified, Failure for one that failed, for a failed step, or for a cause the page review traced to the pull request, Agent decision for a decision-log entry, Dispute for a dispute-log entry, Late commit for the commits after the accepted head, Human check for a check the test plan leaves to the person, New finding for a defect the page review noticed, or Factory for a factory item. A merged item SHALL list each type it covers.

#### Scenario: Item merges two kinds
- **WHEN** a failed behavior and a dispute become one item
- **THEN** its type is `Failure, Dispute`

#### Scenario: Behavior not verified
- **WHEN** acceptance did not exercise a behavior and no evidence verifies it
- **THEN** its item's type is Risk

#### Scenario: Factory item covers a decision
- **WHEN** a factory item stands in for a decision-log entry
- **THEN** its type is `Factory, Agent decision`

#### Scenario: Defect the page review noticed
- **WHEN** the page review adds a concern for a defect it noticed in the code
- **THEN** its type is New finding

### Requirement: A script checks the ranking
A script SHALL build its own list of required items from files the ranking agent does not write, and SHALL reject a ranking that leaves one out or ranks it lower than its tier:
- the checklist's failed rows, its unverified rows that no test counts for, and each failed step other than acceptance, a follow-up issue and the description must be red;
- a follow-up issue that could not be filed and a failed description update must be at least orange;
- a failed acceptance must be an item, at any tier, or be covered by a factory item;
- each other open dispute-log entry other than a pull request comment, spec-change disputes included, must be at least orange or be covered by a factory item, and the commits after the accepted head must be at least orange;
- each open pull request comment dispute must be at least yellow or be covered by a factory item;
- each open decision-log entry must be at least yellow, be covered by a factory item, or be left off with a reason.

A decision-log or dispute-log entry SHALL be open unless it is marked settled or an earlier round's response record marks it fixed, unchanged or settled, and SHALL be open again once it changes after its latest answer. A response to a question that an item's entries share SHALL settle every entry that shares it. An entry with a question of its own SHALL be settled only by the response to that entry. An item whose latest answer asked for no work SHALL NOT be required until it changes. An item that repeats an earlier answer SHALL be required only at yellow.

#### Scenario: Spec-change dispute in orange
- **WHEN** the ranking puts a dispute that needs a spec change in orange
- **THEN** the check accepts it

#### Scenario: Failed acceptance in yellow
- **WHEN** the ranking puts a failed acceptance in yellow
- **THEN** the check accepts it

#### Scenario: Ranking leaves out a required item
- **WHEN** the ranking omits a failed checklist row
- **THEN** the check rejects it, naming the row, and the ranking agent repairs the ranking once

#### Scenario: Ranking leaves out an open decision
- **WHEN** the ranking has no item for an open decision-log entry and gives no reason for leaving it off
- **THEN** the check rejects it, naming the entry

#### Scenario: Decision left off with a reason
- **WHEN** the ranking has no item for an open decision-log entry and gives a reason for leaving it off
- **THEN** the check accepts it

#### Scenario: Ranking leaves out a pull request comment dispute
- **WHEN** the ranking has no item for an open pull request comment dispute
- **THEN** the check rejects it, naming the entry

#### Scenario: Decision settled in an earlier round
- **WHEN** the reviewer answered a decision's item in round 1 and the response record marks it unchanged
- **THEN** the round 2 ranking need not include it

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
- **WHEN** the repaired ranking still fails the check
- **THEN** the script keeps every valid item the ranking agent gave, places each missing or underranked required item in its tier itself, and the package is written

#### Scenario: Ranking agent's judgment
- **WHEN** the ranking agent puts a required item above its minimum, such as an open decision in orange
- **THEN** the check accepts the tier the ranking agent gave it

### Requirement: The run's state line
The pull request description SHALL give the run's state as succeeded or needs attention, name the archive or finalize failure that hides Merge when there is one, and say how many red items need the reviewer's call. It MUST NOT say that red items block the merge. The review page SHALL NOT show the run's state. When `review_page` is off, the state line SHALL name each failed step instead and give no count of red items.

#### Scenario: Red items under a succeeded run
- **WHEN** every step passed and the ranking has one red item
- **THEN** the state line says the run succeeded and that 1 red item needs the reviewer's call

#### Scenario: Finalize failed
- **WHEN** finalize failed and the page has three red items
- **THEN** the state line says the run needs attention, that Merge is hidden because finalize failed, and that 3 red items need the reviewer's call

#### Scenario: Page has no state line
- **WHEN** a review page is written
- **THEN** the run's state is in the pull request description and not on the page

#### Scenario: Page turned off and finalize failed
- **WHEN** `review_page` is off and finalize failed
- **THEN** the state line says the run needs attention and names finalize, with no count of red items

### Requirement: The ranking asks a question on each item that needs one
The ranking agent SHALL end each red and orange item with one or more questions, each with two to four options, the recommended one first. A yellow item MAY have no question, and so MAY an item that covers only late commits when code review is off and no journey would retest them. Each question SHALL offer at least one option that asks the run for work, which is any option other than keeping, leaving or dropping it. Each question SHALL ask what the reviewer wants for the product or the pull request, not about the agents' process, and each option SHALL say in one line what choosing it does. An item about testing that was not done MUST NOT offer filing a follow-up issue.

#### Scenario: Yellow decision
- **WHEN** the ranking puts an agent decision in yellow and no option would ask the run for work
- **THEN** the item has no question

#### Scenario: Yellow decision with a choice
- **WHEN** the ranking puts an agent decision in yellow and offers filing a follow-up issue
- **THEN** the item ends with a question whose first option is the recommended one

#### Scenario: Option says what it does
- **WHEN** an option starts a follow-up change
- **THEN** its line says what the follow-up will cover

#### Scenario: Testing that was not done
- **WHEN** an item says a skill was only read and never run
- **THEN** its options include testing it in the next round and do not include filing a follow-up issue

### Requirement: The ranking picks the key evidence
The ranking agent SHALL pick up to five of the run's acceptance screenshots and command evidence entries as key evidence. Each SHALL show with the title and the line on what it shows that the tester recorded for it, and the ranking agent SHALL NOT write its own. It SHALL prefer evidence of the change working as a person would see it, such as full views of the product in a live or real run, over test images and close-ups of one detail. When the run has neither, it SHALL pick none.

#### Scenario: Screenshots picked
- **WHEN** the run has twenty acceptance screenshots and six command evidence entries
- **THEN** the ranking names up to five of them in all, and each shows with the title and line the tester recorded for it

#### Scenario: Live views preferred
- **WHEN** the run has screenshots of the live product and screenshots of a test image and of one header at phone width
- **THEN** the key evidence includes the live views before either close-up

#### Scenario: Only command evidence
- **WHEN** the run has command evidence and no screenshots
- **THEN** the ranking picks from the command evidence

#### Scenario: No screenshots
- **WHEN** the run has no acceptance screenshots and no command evidence
- **THEN** the ranking picks no key evidence

### Requirement: Items are written for a person
The ranking agent SHALL write each item for the person reviewing, who has read the change's proposal, knows the product and knows how this workflow builds a change, but has not read the decision or dispute logs, the code or the run's files, and was not there while the agents worked. Each item SHALL let that person decide from the page alone: what is at stake, what each option would do and what happens if the choice is wrong. Agents SHALL be named by their role, and "you" SHALL mean only the person reviewing. Since answers reach the next round and Merge is a separate button, an option SHALL say what the next round does with it and SHALL NOT say that it merges. Each item has a title saying what happened or what is at stake, and a summary and details in plain words and short lists, in terms of what a user of the product types or sees.

#### Scenario: Item about a decision
- **WHEN** the ranking writes an item for a decision about invalid config files
- **THEN** its title says what the product does with such a file, not what the agent did

#### Scenario: Term from the logs
- **WHEN** a decision-log entry calls a rule the "checker floor"
- **THEN** the item says what the rule does instead, or explains the term where it first appears

#### Scenario: Option to accept the tests
- **WHEN** an item asks whether automated tests are enough for a behavior
- **THEN** its option to accept them says the next round does no extra work for it, not that the pull request merges

#### Scenario: Coverage
- **WHEN** an item's behavior is checked by some tests and not by others
- **THEN** the item need not list them, and when it does, it names no test file paths

#### Scenario: Defect found by acceptance
- **WHEN** acceptance found a defect
- **THEN** the item names the command evidence entry that shows the output, which the item links to on the page

### Requirement: Factory items report what the run did wrong
The ranking agent SHALL write a factory item, of type Factory, for each thing the run itself did wrong while the change was fine, such as a false alarm, a wasted round or bad bookkeeping, saying what happened and what it cost. Run behavior that no step explained, such as a push the pull request did not call for, SHALL also be a factory item. Since its issue is public, a factory item MUST NOT include private details of the run's repository, such as its code, file contents or log output. A factory item SHALL have no tier and no question, and MUST NOT cover the pull request's content. When a factory mistake changed the pull request, the fix it needs SHALL be an ordinary item, and the mistake behind it MAY also be a factory item.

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

### Requirement: A script writes factory items for bad evidence and a placed ranking
A script SHALL write a factory item when acceptance evidence cannot be shown, listing each bad or duplicate screenshot, command or journey record and why. The page SHALL leave out each bad record and each duplicate after the first. A script SHALL also write a factory item when it changes the ranking after the check or after the page review's edits, naming each item it moved, added or changed and what it did, and each edit it skipped or undid. A fix that only adds a missing tag SHALL make no factory item.

#### Scenario: Two records name one output file
- **WHEN** two command evidence records in a round name the same output file
- **THEN** the page shows the first and leaves out the second
- **AND** a factory item lists the second record and why it is not shown, and no failed step is written for it

#### Scenario: Ranking placed by the script
- **WHEN** the repaired ranking still fails its check and the script places a missing decision in yellow
- **THEN** a factory item names that decision and says the script placed it in yellow

#### Scenario: Only a tag added
- **WHEN** the script's only fix is adding a missing type tag to an item
- **THEN** no factory item is written for it

#### Scenario: Edit skipped
- **WHEN** the script skips a page review edit that removes a failure
- **THEN** a factory item names the edit and says it was not applied
