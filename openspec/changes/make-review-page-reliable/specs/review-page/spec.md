## ADDED Requirements

### Requirement: Feedback that asks for no work is held back
A click on "Send feedback" MUST NOT send when no chosen option asks for work and there is no note, Other text, summary comment, screenshot comment or command evidence comment. The page SHALL say that the feedback asks for no work and that Merge files the chosen follow-up and factory issues. When the archive or finalize did not pass, the page SHALL send such feedback, so a round can retry it.

#### Scenario: Every item accepted
- **WHEN** the reviewer leaves every yellow item as preselected, chooses "File a follow-up issue" on an orange item, writes no note and clicks "Send feedback"
- **THEN** nothing is sent
- **AND** the page says the feedback asks for no work and that Merge files the follow-up issue

#### Scenario: A note makes it feedback
- **WHEN** the reviewer accepts every item, writes a note on one, and clicks "Send feedback"
- **THEN** the page sends the feedback

#### Scenario: Retrying a failed finalize
- **WHEN** finalize did not pass, the reviewer accepts every item and clicks "Send feedback"
- **THEN** the page sends the feedback

## MODIFIED Requirements

### Requirement: Key evidence and screenshots
The key evidence section SHALL show the acceptance screenshots and command evidence the ranking picks, at most five in all, each with the title the tester recorded and, leading the entry, the outcome the tester recorded for it with its labeled links, or the line on what it shows when it has no outcome. A command evidence entry in key evidence SHALL also show its command and its excerpt, collapsed until opened. After it, all acceptance evidence SHALL appear, grouped by acceptance round, numbered from Round 1 as the run numbered them: the round's command evidence, each entry showing its title and its outcome or line and opening to its command and excerpt, then the round's screenshots, each of which MUST open in a viewer. Each evidence entry SHALL show once on the page. An entry the ranking picked SHALL show in key evidence, and under its round as a one-line link to it. The viewer's Previous and Next SHALL step through every screenshot, picked ones included. Each command evidence entry SHALL have a "Full output" link that opens its saved output file in a new tab, relative to the page. The viewer SHALL open a screenshot fitted to its width, and a taller one SHALL scroll. It SHALL zoom in and out with buttons, ctrl and the scroll wheel, and a trackpad pinch, and its Fit button SHALL return to the width fit. On the page, the preview of a screenshot more than three times as tall as it is wide SHALL show its top at full width. An excerpt SHALL show its lines and spacing as the command printed them, with two exceptions. A line wider than 100 characters that ends in JSON, alone or after a shorter plain label, SHALL show that JSON indented, one field to a line, when converting it back gives the same JSON apart from its spacing and escaped characters. A line too long for its box SHALL wrap rather than scroll sideways. The command SHALL wrap the same way, and an excerpt taller than its box SHALL scroll down inside it. The page MUST NOT show a command's full output. A run with no screenshots and no command evidence MUST have no key evidence section and no acceptance evidence section.

#### Scenario: Key screenshots shown
- **WHEN** the ranking picks two screenshots and one command evidence entry
- **THEN** the key evidence section shows those three, each with the title and outcome the tester recorded
- **AND** the command evidence entry shows its command and excerpt when opened

#### Scenario: Outcome leads the entry
- **WHEN** a picked command evidence entry's outcome says the tester filed a ticket as a user and the ticket was created, with a link labeled "The ticket"
- **THEN** the entry shows that outcome and the link first, and its command and excerpt are collapsed below them

#### Scenario: Entry without an outcome
- **WHEN** a picked entry was recorded with a line on what it shows and no outcome
- **THEN** the entry shows that line in the outcome's place

#### Scenario: Screenshots grouped by round
- **WHEN** the run recorded evidence in two acceptance rounds
- **THEN** every command evidence entry and screenshot appears under its round, headed Round 1 and Round 2
- **AND** each command evidence entry opens to its command and excerpt, and each screenshot opens in the viewer

#### Scenario: Picked entry shown once
- **WHEN** the ranking picks a command evidence entry from round 1
- **THEN** its command and excerpt show in key evidence only
- **AND** round 1's list shows a one-line link to it

#### Scenario: Viewer steps past a picked screenshot
- **WHEN** the reviewer opens round 1's first screenshot and presses Next, and the second screenshot is in key evidence
- **THEN** the viewer shows the second screenshot

#### Scenario: Full output
- **WHEN** the reviewer clicks a command evidence entry's "Full output" link, from Archon or from a copied artifacts folder
- **THEN** the saved output file opens in a new tab

#### Scenario: Tall screenshot
- **WHEN** a screenshot is 500 pixels wide and 8,600 tall
- **THEN** its preview shows its top at full width
- **AND** the viewer opens it at the viewer's width, scrolling down its length

#### Scenario: Zoom
- **WHEN** the reviewer zooms in on a screenshot and then presses Fit
- **THEN** the screenshot grows past the viewer's width, scrolling both ways, and Fit returns it to the viewer's width

#### Scenario: Only command evidence
- **WHEN** the run recorded command evidence and no screenshots
- **THEN** the page shows the key evidence and acceptance evidence sections with its command evidence

#### Scenario: No screenshots
- **WHEN** the run recorded no acceptance screenshots and no command evidence
- **THEN** the page has no key evidence section and no acceptance evidence section

#### Scenario: Wide JSON line
- **WHEN** an excerpt is one line of compact JSON, 1,671 characters long
- **THEN** the page shows it indented, one field to a line, with long values wrapping in the box
- **AND** the box scrolls down to the rest of it

#### Scenario: Labelled JSON line
- **WHEN** an excerpt has a 140-character line that is a label, then JSON with a space after each colon
- **THEN** the page shows the label, then the JSON indented, one field to a line

#### Scenario: Line kept as printed
- **WHEN** an excerpt has a 140-character line of plain text
- **THEN** the page shows that line as printed, wrapping it in the box

#### Scenario: Long command
- **WHEN** a command evidence entry's command is 300 characters long
- **THEN** the command wraps in its box rather than scrolling sideways

#### Scenario: Run started before rounds counted from 1
- **WHEN** a run whose first acceptance round was saved as round 0 publishes a page
- **THEN** that round is headed Round 0

### Requirement: Merge
The page SHALL show a "Merge" button only when the run's archive and finalize passed. When red or orange items are on the page, Merge MUST first warn how many there are, that the other answers on the page will not be sent, and how many follow-up and factory issues will be filed. Merging SHALL send the action merge, the page's round, the head it shows, each follow-up choice and each "File issue" choice to the run's wait.

#### Scenario: Merge hidden after a failure
- **WHEN** the archive or finalize did not pass
- **THEN** the page has no "Merge" button

#### Scenario: Merge warns about open items
- **WHEN** the page has one red item and two orange items, one orange item has "File a follow-up issue" chosen, one factory item's "File issue" box is checked, and the reviewer clicks "Merge"
- **THEN** the page warns that three red or orange items are open, the other answers will not be sent, and one follow-up issue and one factory issue will be filed
- **AND** sends nothing unless the reviewer confirms

#### Scenario: Merge sent
- **WHEN** the reviewer confirms the merge
- **THEN** the run's wait receives one answer with the action merge, the page's round, its head, each follow-up choice and each "File issue" choice

#### Scenario: Merge with no concerns
- **WHEN** the page has no red or orange items, one factory item's "File issue" box is checked, and the reviewer clicks "Merge"
- **THEN** the page sends the merge with that choice at once, with no warning

### Requirement: Links go to GitHub
Every link that leaves the page SHALL go to GitHub: the pull request, a committed file and its line range at the page's head, the committed decision or dispute log at that head, or a commit. There SHALL be two exceptions: a command evidence entry's "Full output" link, and the links the tester recorded with an evidence entry's outcome, which MAY go to any web address. Apart from the "Full output" link, the page MUST NOT link to or name a file in the run's artifacts folder or on the machine that ran it. A link in agent text to anywhere else SHALL show as its label only. Every link that leaves the page SHALL open in a new tab. A link to a section or item on the page SHALL stay in the same tab.

#### Scenario: Link to a committed file
- **WHEN** an item links to a range in a committed file
- **THEN** the link opens that file and range on GitHub at the page's head, in a new tab

#### Scenario: Link outside GitHub in agent text
- **WHEN** an item's text has a link to a page outside GitHub
- **THEN** the page shows the link's label as text, with no link

#### Scenario: Outcome link outside GitHub
- **WHEN** an evidence entry's outcome has a link labeled "The deployed preview" to a web address outside GitHub
- **THEN** the page shows it as a link that opens in a new tab

#### Scenario: Header links
- **WHEN** the reviewer clicks the pull request link or a log link in the page's header
- **THEN** it opens in a new tab

#### Scenario: Link within the page
- **WHEN** the reviewer clicks a concern in the contents list
- **THEN** the page scrolls to it in the same tab
