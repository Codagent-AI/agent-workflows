# Spec Delta

## ADDED Requirements

### Requirement: Factory items report what the run did wrong
The ranking agent SHALL write a factory item, of type Factory, for each thing the run itself did wrong while the change was fine, such as a false alarm, a wasted round or bad bookkeeping, saying what happened and what it cost. A factory item SHALL have no tier and no question, and MUST NOT cover the pull request's content. When a factory mistake changed the pull request, the fix it needs SHALL be an ordinary item, and the mistake behind it MAY also be a factory item.

#### Scenario: Wasted round
- **WHEN** an acceptance round was repeated without fixing the merge conflict that stopped it
- **THEN** a factory item says a round was spent without a fix and what that cost
- **AND** it has no tier and no question

#### Scenario: Factory mistake changed the pull request
- **WHEN** an acceptance fix resolved a merge conflict by dropping a line the change added
- **THEN** an ordinary item asks about restoring the line
- **AND** a factory item may also report the mistake

### Requirement: A factory item can stand in for a decision, a dispute or a failed acceptance
A factory item MAY list as its source an open decision, an open dispute or a failed acceptance whose entry is only about what the run did and changed nothing in the pull request. The check SHALL count it as that required item, so the same mistake does not appear twice. The check SHALL reject a factory item that lists any other required item, such as a checklist row, another failed step or a late commit.

#### Scenario: Wasted round recorded as a decision
- **WHEN** a decision records that the first acceptance round was repeated without fixing the conflict that stopped it, and the ranking writes a factory item that lists the decision
- **THEN** the check accepts the ranking, and no other item covers the decision

#### Scenario: Unverified row moved to the factory section
- **WHEN** the ranking writes a factory item that lists a checklist row never verified because the tester's browser could not resize
- **THEN** the check rejects the ranking, naming the row

### Requirement: A script writes factory items for bad evidence and a placed ranking
A script SHALL write a factory item when acceptance evidence cannot be shown, listing each bad or duplicate screenshot, command or journey record and why. The page SHALL leave out each bad record and each duplicate after the first. A script SHALL also write a factory item when the ranking still fails its check after its repair and the script places the items, saying that a script placed them, so their tiers may be off, and listing the check's problems.

#### Scenario: Two records name one output file
- **WHEN** two command evidence records in a round name the same output file
- **THEN** the page shows the first and leaves out the second
- **AND** a factory item lists the second record and why it is not shown, and no failed step is written for it

#### Scenario: Ranking placed by the script
- **WHEN** the repaired ranking still fails its check
- **THEN** a factory item says a script placed the items and lists the check's problems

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
- **WHEN** the repaired ranking still leaves out such a row
- **THEN** the script adds the row's behavior to the list

### Requirement: A gap is a concern only by area
A feature that only tests checked SHALL be an item, not a list line, only when it falls in a known risk area of the test plan that acceptance never tried live, or in a live check the acceptance envelope authorizes that acceptance did not run. Each such area or check SHALL be one Risk item, usually yellow, orange when the ranking agent recommends seeing it run live, and never red. A feature in a risk area that acceptance did try live SHALL go on the list.

#### Scenario: Risk area never tried live
- **WHEN** a known risk area is where OpenSpec's text conflicts with the step's process, and acceptance never ran an agent past the proposal step
- **THEN** one Risk item covers that area

#### Scenario: Risk area tried live
- **WHEN** acceptance ran a strict validation live, and one edge case of it only automated tests checked
- **THEN** the edge case is a line on the list, not an item

#### Scenario: Authorized live check not run
- **WHEN** the acceptance envelope authorizes a live session to check that a define starts its skill, and acceptance did not run it
- **THEN** one Risk item covers that check

### Requirement: Each item leads with a summary
Each item SHALL have a title, a summary of about 400 characters saying what is wrong or at stake, and optional details. The check SHALL reject a summary longer than 600 characters. When the script places the items, it SHALL keep at most 400 characters of a longer summary, ending at a sentence, or at a word when one sentence is longer, and move the rest into the details.

#### Scenario: Slightly long summary
- **WHEN** an item's summary is 450 characters
- **THEN** the check accepts it

#### Scenario: Summary far too long
- **WHEN** an item's summary is 700 characters
- **THEN** the check rejects the ranking, naming the item

#### Scenario: Fallback trims a summary
- **WHEN** the repaired ranking still has a 700-character summary
- **THEN** the item's summary keeps its sentences up to 400 characters, and the rest starts its details

## MODIFIED Requirements

### Requirement: Every run whose acceptance rounds end writes a review page
At the end of every run whose acceptance rounds end, ready or not, whatever failed before other than a push, and at the end of every feedback round, the workflow SHALL write the review package as that round's review page, unless `stop_after` is `acceptance`. The package SHALL surface what went wrong or needs the person's call, and leave out what went right apart from the key evidence. The workflow MUST NOT write a page for a head that is not the pull request's head on GitHub; the run SHALL fail instead.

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

### Requirement: The testing evidence is gathered for the ranking
The workflow SHALL gather the testing evidence for the ranking: each spec behavior's verdict and evidence from the checklist, what the acceptance tester exercised and did not, text equivalents of its screenshots, its command evidence, the human-only checks the test plan reserves for a person, the test plan's known risk areas and the live checks its acceptance envelope authorizes, and each commit after the accepted head with the tests that cover it. Screenshots and logs SHALL stay in the run's artifacts folder. The page MUST NOT show the testing evidence as a section, and CI results SHALL NOT be repeated.

#### Scenario: Commits follow acceptance
- **WHEN** commits were made after the accepted head, which is the last acceptance round's `READY` revision, else its last tested revision, else the head when the pull request opened, as saved when the acceptance rounds end; a retest does not change it
- **THEN** the evidence lists them, with their size as `git diff --shortstat` reports it and a sentence starting `Tests:` that names the tests covering them or says none do

#### Scenario: Commits touch only the change folder
- **WHEN** a commit after the accepted head changes only files under `openspec/`, such as the logs, the archive or a recorded dispute
- **THEN** it is not listed as a commit after acceptance

#### Scenario: Base branch merged in
- **WHEN** a commit after the accepted head merges in the base branch
- **THEN** the evidence lists only its conflict resolutions, and does not list it when it resolved none
- **AND** the base branch's own commits are not listed

#### Scenario: Test plan reserves a check for a person
- **WHEN** the test plan has human-only checks
- **THEN** the evidence lists each one as left to the person

#### Scenario: Test plan names risk areas
- **WHEN** the test plan's acceptance envelope lists known risk areas and authorized live checks
- **THEN** the evidence lists each of them

#### Scenario: Command evidence
- **WHEN** the tester recorded command evidence in an acceptance round
- **THEN** the evidence lists each entry with its title, what it shows, its command and its excerpt

#### Scenario: Evidence is not a section
- **WHEN** the page is written
- **THEN** it has no testing evidence section

### Requirement: Every item is ranked in one tier
The reviewer, in a fresh session after finalize, SHALL rank every item from the testing evidence, the decision log and the dispute log into exactly one of red, orange and yellow, by the rules below, except a factory item, which has no tier. Every open decision-log and dispute-log entry SHALL be ranked or covered by a factory item. A decision SHALL be ranked by how costly it would be if it is wrong, whether or not it changes behavior. Items that share one root cause SHALL become one item, in the highest tier any of them reaches, listing each symptom. When finalize passed CI, a checklist row that is not verified but names an automated test a CI suite runs SHALL count as verified by that test. A spec behavior that acceptance tried and saw pass SHALL NOT be an item. A behavior that only automated tests checked, which acceptance never tried, SHALL go on the "Not tried live" list, unless it is a concern by area. A dispute asking for a spec change SHALL be at least orange, since it needs an answer, and red only when its gap should block the merge. An item SHALL be yellow only when it has no question or its recommended option accepts it as it is, with no further work. An item that would otherwise be yellow but recommends a fix, a retest, a review round or any other work SHALL be orange. A red or orange item MAY recommend accepting it as it is.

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

### Requirement: Each item has a type
Each ranked item SHALL have a type: Risk for a spec behavior that is not verified, Failure for one that failed or for a failed step, Agent decision for a decision-log entry, Dispute for a dispute-log entry, Late commit for the commits after the accepted head, Human check for a check the test plan leaves to the person, or Factory for a factory item. A merged item SHALL list each type it covers.

#### Scenario: Item merges two kinds
- **WHEN** a failed behavior and a dispute become one item
- **THEN** its type is `Failure, Dispute`

#### Scenario: Behavior not verified
- **WHEN** acceptance did not exercise a behavior and no evidence verifies it
- **THEN** its item's type is Risk

#### Scenario: Factory item covers a decision
- **WHEN** a factory item stands in for a decision-log entry
- **THEN** its type is `Factory, Agent decision`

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
- **WHEN** the repaired ranking still has no item for a failed acceptance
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

### Requirement: A script checks the ranking
A script SHALL build its own list of required items from files the ranking agent does not write, and SHALL reject a ranking that leaves one out or ranks it lower than its tier:
- the checklist's failed rows, its unverified rows that no test counts for, and each failed step other than acceptance, a follow-up issue and the description must be red;
- a follow-up issue that could not be filed and a failed description update must be at least orange;
- a failed acceptance must be an item, at any tier, or be covered by a factory item;
- each other open dispute-log entry other than a pull request comment, spec-change disputes included, must be at least orange or be covered by a factory item, and the commits after the accepted head must be at least orange;
- each open decision-log entry and each open pull request comment dispute must be at least yellow or be covered by a factory item.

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
- **WHEN** the ranking has no item for an open decision-log entry
- **THEN** the check rejects it, naming the entry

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

### Requirement: Items link to where they show
Each item SHALL end with one or more labeled links to where it shows, on GitHub at the head the page shows: a committed file with the line or range that shows it, an entry in the committed decision or dispute log, or a commit. The ranking agent SHALL name each target and its label, and the publisher SHALL build the link. An item for a failed step, and a factory item, MAY have no link when what shows it is only in the run's files. An item MUST NOT link to a file in the run's artifacts folder or to a local path.

#### Scenario: Item cites a committed file
- **WHEN** an item's evidence is a line range in a committed file
- **THEN** the item links to that file and range on GitHub at the page's head

#### Scenario: Item cites a log entry
- **WHEN** an item is about a decision-log entry
- **THEN** it has a labeled link, such as "How the agent decided", to that entry in the committed log on GitHub

#### Scenario: Item cites a commit
- **WHEN** an item covers a commit after the accepted head
- **THEN** it links to that commit on GitHub

#### Scenario: Item cites a run file
- **WHEN** what shows an item is only in the run's artifacts folder, such as the tester's report
- **THEN** the item has no link to it and says in its own words what matters from it

#### Scenario: Failed step shown only in run files
- **WHEN** a failed step's item has nothing committed that shows it, such as a rejected response file
- **THEN** the item has no links, and the check accepts it

#### Scenario: Factory item shown only in run files
- **WHEN** a factory item reports a wasted round that only the run's files show
- **THEN** the item has no links, and the check accepts it

#### Scenario: Other item without links
- **WHEN** an item that is neither a failed step's item nor a factory item has no links
- **THEN** the check rejects the ranking, naming the item

### Requirement: The ranking asks a question on each item that needs one
The ranking agent SHALL end each red and orange item with one or more questions, each with two to four options, the recommended one first. A yellow item MAY have no question, and so MAY an item that covers only late commits when code review is off and no journey would retest them. Each question SHALL offer at least one option that asks the run for work, which is any option other than keeping, leaving or dropping it. Each question SHALL ask what the reviewer wants for the product or the pull request, not about the agents' process, and each option SHALL say in one line what choosing it does.

#### Scenario: Yellow decision
- **WHEN** the ranking puts an agent decision in yellow and no option would ask the run for work
- **THEN** the item has no question

#### Scenario: Yellow decision with a choice
- **WHEN** the ranking puts an agent decision in yellow and offers filing a follow-up issue
- **THEN** the item ends with a question whose first option is the recommended one

#### Scenario: Option says what it does
- **WHEN** an option starts a follow-up change
- **THEN** its line says what the follow-up will cover

### Requirement: The check covers questions and key evidence
The script SHALL also reject a ranking with:
- a red or orange item without a question, other than an item that covers only late commits when code review is off and no journey would retest them, a question without two to four options, or a question whose every option is keep, leave or drop;
- key evidence that names a screenshot or command evidence entry the run does not have, names more than five, or names none when the run has either;
- an item that names a command evidence entry the run does not have;
- a link whose target is not a file committed at the head, an entry in the committed logs or a commit in the pull request;
- a Late commit item that does not link each commit it covers;
- a Late commit journey that no acceptance round recorded, unless the test plan lists it as an `AT-` case;
- a dispute that needs a spec change whose question does not offer the follow-up and drop options.

#### Scenario: Item without a question
- **WHEN** an orange item has no question
- **THEN** the check rejects the ranking, naming the item

#### Scenario: Yellow item without a question
- **WHEN** a yellow item has no question
- **THEN** the check accepts it

#### Scenario: Late commit without a question
- **WHEN** code review is off, and an orange item covers only a late commit that no journey would retest and has no question
- **THEN** the check accepts it

#### Scenario: Question that asks no work
- **WHEN** an item's only question offers "Keep it as it is" and "Leave it for me to handle"
- **THEN** the check rejects the ranking, naming the item

#### Scenario: Option the ranking agent names
- **WHEN** a question offers an option the ranking agent named "try it on a phone", and "Keep it as it is"
- **THEN** the check accepts it, since that option asks for work

#### Scenario: Unknown screenshot
- **WHEN** the key evidence names a screenshot that is not in the run's artifacts folder
- **THEN** the check rejects the ranking, naming the screenshot

#### Scenario: Unknown command evidence
- **WHEN** the key evidence names a command evidence entry that no round's manifest has
- **THEN** the check rejects the ranking, naming the entry

#### Scenario: Link to a run file
- **WHEN** an item links to a file in the run's artifacts folder
- **THEN** the check rejects the ranking, naming the item

#### Scenario: Unknown journey
- **WHEN** the Late commit item lists a journey code that no acceptance round recorded
- **THEN** the check rejects the ranking, naming the code

### Requirement: The fallback keeps the agent's valid questions and picks
When the script places items itself, it SHALL write each one plainly: a title from the entry's heading or the behavior it covers, without its code, a one-line summary saying what is open, and a labeled link to its source, never a code, a file path or a whole log entry in the text. It SHALL give the standard question to each item without a valid one, and to a dispute that needs a spec change an option to make the edit its entry records, worded without quoting it, the follow-up and the drop options, or only the last two when it records no edit. It SHALL remove from a yellow item the agent wrote a question whose every option is keep, leave or drop. It SHALL keep the key evidence that names the run's screenshots or command evidence, at most five, and drop the rest. When no pick is valid, the page SHALL have no key evidence section, and all evidence SHALL still show.

#### Scenario: Item placed by the script
- **WHEN** the script places a required item the ranking left out
- **THEN** the item ends with the standard question

#### Scenario: Decision placed by the script
- **WHEN** the script places a decision-log entry headed `DECIDE-5: Fixture cleanup uses a temporary folder`
- **THEN** the item's title is "Fixture cleanup uses a temporary folder", its text has no `DECIDE-5`, and it links to the entry on GitHub

#### Scenario: Spec-change dispute placed by the script
- **WHEN** the script places a dispute that needs a spec change and its entry records an edit
- **THEN** the item is orange, and its question offers making that edit, filing a follow-up issue, and dropping it

#### Scenario: Yellow question that asks no work
- **WHEN** the repaired ranking still has a yellow item whose only question offers keeping it or leaving it
- **THEN** the script removes the question, and the item has none

#### Scenario: Some picks invalid
- **WHEN** the repaired ranking still names two real screenshots and one that does not exist
- **THEN** the page's key evidence shows the two real screenshots

#### Scenario: No valid pick
- **WHEN** none of the ranking's key evidence names real evidence
- **THEN** the page has no key evidence section
- **AND** all evidence still shows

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
- **THEN** the item names the command evidence entry that shows the output, which the page shows in the item

### Requirement: No review round with code review off
When the run's code review is off, a Late commit item SHALL NOT offer "Run a review round". A question that removing it leaves with only keep, leave or drop options SHALL be removed, even from an orange item. A question that removing it leaves with one option that asks for work SHALL also offer leaving it to the person reviewing. A Retest question SHALL stay.

#### Scenario: Code review off
- **WHEN** the run's review strategy is none and a fix lands after acceptance that no journey retests
- **THEN** its Late commit item has no question and no review round

#### Scenario: Code review off with journeys to retest
- **WHEN** the run's review strategy is none and a late commit could affect a journey
- **THEN** its Late commit item keeps its Retest question and offers no review round

## REMOVED Requirements

### Requirement: A reader check reads every page's items
**Reason**: The reader flagged every item on every page it read, including terms the person reviewing knows, and its rewrite put background first and made the page longer.
**Migration**: None. Each item leads with a short summary written for the person reviewing.

### Requirement: Unclear items are flagged
**Reason**: Removed with the reader check.
**Migration**: None.

### Requirement: Flagged items are rewritten once
**Reason**: Removed with the reader check.
**Migration**: None.

### Requirement: The reader check does not stop the page
**Reason**: Removed with the reader check.
**Migration**: None.

## RENAMED Requirements

- FROM: `### Requirement: Each failed step is a red item`
- TO: `### Requirement: Each failed step is an item`
