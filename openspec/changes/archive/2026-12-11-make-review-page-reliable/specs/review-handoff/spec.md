## ADDED Requirements

### Requirement: Every option has a kind
Every option on the page SHALL carry a kind: accept when choosing it accepts the item as it is, follow-up when it files an issue and changes nothing in the pull request, and work when it asks the next round for work. An option the ranking or the page review writes SHALL carry a kind, and only its kind SHALL say what choosing it does. No script SHALL read meaning from the id of an option the workflow did not write.

#### Scenario: Ranking's own accept option
- **WHEN** the ranking recommends its own option "Keep the earlier answer", with the id `keep-earlier` and the kind accept, on an agent decision
- **THEN** the item can be yellow, and choosing the option asks no work

#### Scenario: Ranking's own work option
- **WHEN** the ranking offers its own option "Try it on a phone" with the kind work
- **THEN** the item's question asks for work, and choosing the option sends it to the next round

#### Scenario: Ranking's own follow-up option
- **WHEN** the ranking offers its own option with the kind follow-up and the id `defer`
- **THEN** the page shows it as "File a follow-up issue" with the workflow's wording, and choosing it files an issue

### Requirement: The workflow writes the standard options
The standard options SHALL come from the workflow, each with its own id and a fixed kind and label: "Fix it in the next round" (work), "Leave it for me to handle" (accept), "File a follow-up issue" (follow-up), "Run a review round" (work), "Keep it without a review" (accept), "Retest" (work), "Continue without retesting" (accept), the spec edit (work) and dropping a dispute (accept). One an agent writes SHALL keep that id, kind and label, and any detail it adds.

#### Scenario: Ranking rewords a standard option
- **WHEN** the ranking offers "Run a review round" with its own wording and the kind accept
- **THEN** the page shows the workflow's wording, and the option asks for work

### Requirement: Scripts fill the facts they own
After the ranking and again after the page review's edits, a script SHALL set on each item the facts it owns: the type of each record the item covers, its sources, each late commit's link and size from git, and the standard options. The check SHALL NOT reject an item for a missing or different fact that a script fills, and SHALL NOT look in an item's text for a size or a `Tests:` sentence.

#### Scenario: Late commit without its size
- **WHEN** the ranking writes a Late commit item whose details give no size and no `Tests:` sentence
- **THEN** the check accepts it, and the page shows the commit's link and its size as git reports it

#### Scenario: Wrong size in the text
- **WHEN** the ranking's details say a late commit changed two files, and git says it changed three
- **THEN** the page shows the size git reports

#### Scenario: Type left out
- **WHEN** the ranking merges a failed behavior and a dispute into one item and types it only Failure
- **THEN** the page shows the item's type as `Failure, Dispute`

## MODIFIED Requirements

### Requirement: A decision log records what the definition did not settle
Each agent SHALL record in the run's `decision-log.md`, as it works, each point the definition did not settle that it settled on its own and that could change behavior, scope or integration. Each entry SHALL give the step, the question, the requirement, the decision, the alternatives, the rationale and what breaks if it is wrong. After the acceptance rounds, a script SHALL number the entries `DECIDE-1`, `DECIDE-2` and so on and commit the log in the change folder. Entries the run's log gains in a later round SHALL be added to the committed log in that round, numbered after its last entry. An entry written while carrying out the reviewer's answer SHALL be named in the round's response. No entry SHALL be marked settled.

#### Scenario: Agent settles an open or ambiguous point
- **WHEN** the implementor, the auditor or the tester makes a choice the definition left open, reads an ambiguous or conflicting requirement one way, finds a planned check cannot work, judges a reproduced violation not to be one, or makes an assumption where a spec was unclear
- **THEN** the decision log has an entry for it

#### Scenario: Agents agree not to fix a defect
- **WHEN** the implementor declines to fix a `high` or `medium` review finding and the reviewer accepts the decline
- **THEN** a script adds an entry to the decision log with the finding and the reason

#### Scenario: Work went as expected
- **WHEN** the reviewer confirms a fix, the audit finds nothing, or a check passes
- **THEN** the decision log has no entry for it

#### Scenario: Logs are committed before the archive
- **WHEN** the acceptance rounds end, converged or not
- **THEN** a script numbers the entries of both logs and commits them in the change folder before the archive runs, so the archive moves them to the change's archive folder and finalize's CI covers the commit

#### Scenario: Decision after the logs are committed
- **WHEN** the implementor settles a question after the logs are committed, while repairing the archive's delta, fixing the pull request in finalize, or working in a feedback round, including merging in the base branch
- **THEN** it adds the entry to the committed decision log in the change folder, numbered after the last entry, and commits it with that work

#### Scenario: Tester decides in a retest
- **WHEN** the tester records a decision in the run's log during a feedback round's retest
- **THEN** the entry is added to the committed decision log in that round, numbered after the last entry, before the ranking runs

#### Scenario: Entry records the reviewer's answer
- **WHEN** an agent records in the decision log a choice the reviewer made on a page
- **THEN** the round's response names the entry with the answered item, and the entry has no settled mark

#### Scenario: No pending decision field
- **WHEN** an entry is written
- **THEN** it has no field for a decision pending from the user

#### Scenario: Log commit fails
- **WHEN** the commit of the logs fails
- **THEN** the run goes on, and the archive commit takes the logs along with the archive folder

### Requirement: The testing evidence is gathered for the ranking
The workflow SHALL gather the testing evidence for the ranking: each spec behavior's verdict and evidence from the checklist, what the acceptance tester exercised and did not, text equivalents of its screenshots, its command evidence, the human-only checks the test plan reserves for a person, the test plan's known risk areas and the live checks its acceptance envelope authorizes, and each commit after the accepted head that no code review read. Screenshots and logs SHALL stay in the run's artifacts folder. The page MUST NOT show the testing evidence as a section, and CI results SHALL NOT be repeated.

#### Scenario: Commits follow acceptance
- **WHEN** commits that no code review read were made after the accepted head, which is the last acceptance round's `READY` revision, else its last tested revision, else the head when the pull request opened, as saved when the acceptance rounds end; a retest does not change it
- **THEN** the evidence lists them, each with its link and its size as `git diff --shortstat` reports it

#### Scenario: Reviewed commits follow acceptance
- **WHEN** the only commits after the accepted head are ones a code review read
- **THEN** the evidence lists no commits after acceptance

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
- **THEN** the evidence lists each entry with its title, its outcome or else what it shows, its links, its command and its excerpt

#### Scenario: Evidence is not a section
- **WHEN** the page is written
- **THEN** it has no testing evidence section

### Requirement: Each item has a type
Each ranked item SHALL have a type: Risk for a spec behavior that is not verified, Failure for one that failed, for a failed step, or for a cause the page review traced to the pull request, Agent decision for a decision-log entry, Dispute for a dispute-log entry, Late commit for the commits after the accepted head that no code review read, Human check for a check the test plan leaves to the person, New finding for a defect the page review noticed, or Factory for a factory item. The ranking and the page review SHALL pick types only from this list. A merged item SHALL list each type it covers.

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
- **WHEN** the repaired ranking still fails the check
- **THEN** the script keeps every valid item the ranking agent gave, places each missing or underranked required item in its tier itself, and the package is written

#### Scenario: Ranking agent's judgment
- **WHEN** the ranking agent puts a required item above its minimum, such as an open decision in orange
- **THEN** the check accepts the tier the ranking agent gave it

### Requirement: The ranking asks a question on each item that needs one
The ranking agent SHALL end each red and orange item with one or more questions, each with two to four options, the recommended one first. A yellow item MAY have no question, and so MAY an item that covers only late commits when code review is off and no journey would retest them. Each question SHALL offer at least one option whose kind is work or follow-up. Each question SHALL ask what the reviewer wants for the product or the pull request, not about the agents' process, and each option SHALL say in one line what choosing it does. An item about testing that was not done MUST NOT offer filing a follow-up issue.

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
The ranking agent SHALL pick up to five of the run's acceptance screenshots and command evidence entries as key evidence. Each SHALL show with the title and the outcome that the tester recorded for it, or its one-line note when it has no outcome, and the ranking agent SHALL NOT write its own. It SHALL prefer evidence of the change working as a person would see it, such as full views of the product in a live or real run, over test images and close-ups of one detail. Among equally relevant entries, it SHALL prefer ones with an outcome and a link. When the run has neither screenshots nor command evidence, it SHALL pick none.

#### Scenario: Screenshots picked
- **WHEN** the run has twenty acceptance screenshots and six command evidence entries
- **THEN** the ranking names up to five of them in all, and each shows with the title and outcome the tester recorded for it

#### Scenario: Live views preferred
- **WHEN** the run has screenshots of the live product and screenshots of a test image and of one header at phone width
- **THEN** the key evidence includes the live views before either close-up

#### Scenario: Outcome and link preferred
- **WHEN** two command evidence entries show the same behavior, and only one has an outcome and a link to the ticket it made
- **THEN** the key evidence includes the one with the outcome and link

#### Scenario: Only command evidence
- **WHEN** the run has command evidence and no screenshots
- **THEN** the ranking picks from the command evidence

#### Scenario: No screenshots
- **WHEN** the run has no acceptance screenshots and no command evidence
- **THEN** the ranking picks no key evidence

### Requirement: The check covers questions and key evidence
The script SHALL also reject a ranking with:
- a red or orange item without a question, other than an item that covers only late commits when code review is off and no journey would retest them, a question without two to four options, or a question whose every option has the kind accept;
- key evidence that names a screenshot or command evidence entry the run does not have, names more than five, or names none when the run has either;
- an item that names a command evidence entry the run does not have;
- a link whose target is not a file committed at the head, an entry in the committed logs or a commit in the pull request;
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
- **WHEN** an item's only question offers "Keep it as it is" and "Leave it for me to handle", both with the kind accept
- **THEN** the check rejects the ranking, naming the item

#### Scenario: Option the ranking agent names
- **WHEN** a question offers an option the ranking agent named "try it on a phone", with the kind work, and "Keep it as it is"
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
- **WHEN** the repaired ranking still has a yellow item whose only question offers keeping it or leaving it
- **THEN** the script removes the question, and the item has none

#### Scenario: Some picks invalid
- **WHEN** the repaired ranking still names two real screenshots and one that does not exist
- **THEN** the page's key evidence shows the two real screenshots

#### Scenario: No valid pick
- **WHEN** none of the ranking's key evidence names real evidence
- **THEN** the page has no key evidence section
- **AND** all evidence still shows

### Requirement: The page review returns edits that a script applies
The page review SHALL return its fixes as a list of edits, each naming by its id the item it changes: remove an item, move it to another tier, change the fields it names among its title, summary, details, options and links while keeping the rest, add an item, or put back a decision the ranking left off. Edits MAY also change the key evidence picks and the "Not tried live" lines. A script SHALL apply the edits to the placed ranking, and the ranking's check and placing SHALL then run once more. The page SHALL NOT be reviewed again.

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

#### Scenario: No edits
- **WHEN** the page review finds nothing to fix
- **THEN** the page is published as the ranking was placed

### Requirement: The script limits what an edit can do
The script SHALL NOT apply an edit that removes a failure or an open dispute, or that removes a decision without giving a reason. An edit that names an item the ranking does not have, or that the script cannot apply, SHALL be skipped. An edit SHALL NOT be skipped for a fact a script fills, such as an item's type, a commit link or a size. When an edit leaves an item below its required tier, the placing SHALL raise it. A removed decision SHALL count as left off, with the edit's reason. An edit SHALL NOT move a ranked item into factory.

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

### Requirement: Concerns the page review adds have their own source
A concern the page review adds, or a factory item it turns into a concern, SHALL have a source of its own that the check accepts in a tier without a matching required entry. A later round SHALL track that source like any other item's: its answer, and whether that answer closed it.

#### Scenario: Factory item becomes a concern
- **WHEN** the page review turns a factory item into a red Failure concern
- **THEN** the check accepts it in red

#### Scenario: Added concern answered
- **WHEN** the reviewer answers a New finding concern with "Leave it for me to handle" in round 1
- **THEN** round 2 does not require it

### Requirement: No review round with code review off
When the run's code review is off, a Late commit item SHALL NOT offer "Run a review round". A question that removing it leaves with only options of the kind accept SHALL be removed, even from an orange item. A question that removing it leaves with one option that asks for work SHALL also offer leaving it to the person reviewing. A Retest question SHALL stay.

#### Scenario: Code review off
- **WHEN** the run's review strategy is none and a fix lands after acceptance that no journey retests
- **THEN** its Late commit item has no question and no review round

#### Scenario: Code review off with journeys to retest
- **WHEN** the run's review strategy is none and a late commit could affect a journey
- **THEN** its Late commit item keeps its Retest question and offers no review round

## REMOVED Requirements

### Requirement: A repeat of an answered item shows the earlier answer
**Reason**: An answered decision or dispute no longer comes back, and a new problem is logged as a new entry and asked on its own, so there is nothing for the ranking to match to an earlier answer.
**Migration**: None. Pages no longer show "You answered this in round <n>" on an item; the earlier answer stays on the earlier page.
