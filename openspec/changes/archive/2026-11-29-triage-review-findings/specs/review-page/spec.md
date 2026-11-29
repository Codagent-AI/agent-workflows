# Spec Delta

## ADDED Requirements

### Requirement: A "Not tried live" section
The page SHALL show the ranking's "Not tried live" list in its own section after all acceptance evidence: one line per feature, naming the tests that check it, with no question. The section SHALL show even when the run has no screenshots and no command evidence, and SHALL be left out when the list is empty.

#### Scenario: List shown
- **WHEN** the ranking lists two features under "Not tried live"
- **THEN** the page shows a "Not tried live" section after the acceptance evidence with one line for each, naming its tests

#### Scenario: Run with no screenshots
- **WHEN** the run has no screenshots and no command evidence, and the list has one feature
- **THEN** the page has no key evidence or acceptance evidence section, and still shows the "Not tried live" section

#### Scenario: Empty list
- **WHEN** the list is empty
- **THEN** the page has no "Not tried live" section

### Requirement: A "Factory problems" section
The page SHALL show the factory items in a section headed "Factory problems", after the concerns, each shown open with no tier. Each SHALL show its type tags, Factory first, its title, its summary, its details under "More" when it has any, its links, and a "File issue" box, unchecked when the page opens, with an optional note that goes into the issue's body. The section SHALL be left out when there are no factory items.

#### Scenario: Factory item shown
- **WHEN** the ranking has one factory item
- **THEN** the "Factory problems" section after the concerns shows it open, with its tag, title, summary and an unchecked "File issue" box

#### Scenario: No factory items
- **WHEN** the ranking has no factory items
- **THEN** the page has no "Factory problems" section

### Requirement: Plain words for how acceptance ended
The page MUST NOT use the word "converge" or any of its forms. It SHALL say how acceptance ended in plain words.

#### Scenario: Acceptance did not end ready
- **WHEN** acceptance ran 3 rounds and the last was not ready
- **THEN** the page says "Acceptance didn't end ready after 3 rounds." and never says "converge"

## MODIFIED Requirements

### Requirement: Content order
The page SHALL be titled after the pull request. It SHALL show, in this order: the header, the change summary with its size, the key evidence, all acceptance evidence, the "Not tried live" list, the concerns and the factory problems. The page MUST NOT show a preamble, a count line, an index table, a testing evidence section, white items, or the entries of the decision log and dispute log.

#### Scenario: Summary comes first
- **WHEN** the reviewer opens a page from a run with acceptance evidence, features not tried live and factory items
- **THEN** the header comes first, then the change summary, the key evidence, all acceptance evidence, the "Not tried live" list, the concerns: high, then medium, then low, and the factory problems

#### Scenario: No white items or testing evidence
- **WHEN** the run has passing check results
- **THEN** the page shows no white items and no testing evidence section

#### Scenario: Logs are linked, not shown
- **WHEN** the run's decision log and dispute log have entries
- **THEN** the page links to both logs and does not show their entries

### Requirement: Questions
Each red and orange item SHALL have one or more questions, after its text and before its links, except a late commit the ranking left with no question because code review is off. A yellow item MAY have none. An item without a question SHALL show a note box instead, which is optional and never holds back sending. Each question SHALL offer two to four options, the recommended one first, then "Other" for a free-text answer. A yellow item's questions MUST have the recommended option preselected. A red or orange item's questions MUST start with no option chosen. Every question SHALL take an optional note. The page MUST NOT keep answers across a reload.

#### Scenario: Options and Other
- **WHEN** the reviewer reads a question
- **THEN** it shows two to four options with the recommended one first and named as recommended, then "Other"

#### Scenario: Yellow preselected, red and orange blank
- **WHEN** the page opens
- **THEN** each yellow question has its recommended option chosen
- **AND** each red and orange question has no option chosen

#### Scenario: Item without a question
- **WHEN** a yellow item has no question
- **THEN** it shows a note box in place of a question
- **AND** sending does not wait for the note

#### Scenario: Other needs text
- **WHEN** the reviewer chooses "Other" and writes nothing
- **THEN** the page does not count that question as answered

#### Scenario: Reload resets the answers
- **WHEN** the reviewer reloads the page before sending
- **THEN** every question is back to its state when the page first opened

### Requirement: Send feedback
The page SHALL have a "Send feedback" button that can always be clicked. Before a click, the page SHALL say how many concerns have unanswered red or orange questions. A click while any is unanswered MUST NOT send: the page SHALL mark each unanswered question, say which concerns hold them with a link to each, and scroll to the first. An Other answer with no text counts as unanswered. Sending SHALL deliver every answer, note, screenshot comment and "File issue" choice, the page's round and the head it shows, as one answer to the run's wait.

#### Scenario: Unanswered questions block sending
- **WHEN** concerns 1 and 3 have red questions with no answer and the reviewer clicks "Send feedback"
- **THEN** nothing is sent
- **AND** both questions are marked, the page says to answer the questions in concerns 1 and 3, with links to them, and it scrolls to concern 1's question

#### Scenario: Feedback sent
- **WHEN** every red and orange question is answered, one factory item's "File issue" box is checked, and the reviewer clicks "Send feedback"
- **THEN** the run's wait receives one answer with the action feedback, every answer, note and screenshot comment, the "File issue" choice, the page's round and its head

### Requirement: Merge
The page SHALL show a "Merge" button only when the run's archive and finalize passed. When red or orange items are on the page, Merge MUST first warn how many there are, that the answers on the page will not be sent, and how many factory issues will be filed. Merging SHALL send the action merge, the page's round, the head it shows and each "File issue" choice to the run's wait.

#### Scenario: Merge hidden after a failure
- **WHEN** the archive or finalize did not pass
- **THEN** the page has no "Merge" button

#### Scenario: Merge warns about open items
- **WHEN** the page has one red item and two orange items, one factory item's "File issue" box is checked, and the reviewer clicks "Merge"
- **THEN** the page warns that three red or orange items are open, the answers will not be sent, and one factory issue will be filed
- **AND** sends nothing unless the reviewer confirms

#### Scenario: Merge sent
- **WHEN** the reviewer confirms the merge
- **THEN** the run's wait receives one answer with the action merge, the page's round, its head and each "File issue" choice

#### Scenario: Merge with no concerns
- **WHEN** the page has no red or orange items, one factory item's "File issue" box is checked, and the reviewer clicks "Merge"
- **THEN** the page sends the merge with that choice at once, with no warning

### Requirement: An answered page is a read-only record
Once the run receives an answer from a page, that page SHALL show, whenever it is opened, what was sent from it: the options chosen, the notes, the screenshot comments, the "File issue" choices, the action and when it was sent, with every input locked and no buttons. A page the reviewer merged from SHALL say that Merge was chosen and when. The record MUST show when the page is opened as a file too.

#### Scenario: Reopening an answered page
- **WHEN** the reviewer opens round 1's page after sending feedback from it
- **THEN** it shows the options they chose, their notes, screenshot comments and "File issue" choices, and when the feedback was sent
- **AND** nothing on it can be changed or sent

#### Scenario: Merged from the page
- **WHEN** the reviewer opens a page they chose Merge on
- **THEN** it says Merge was chosen and when, shows the "File issue" choices, and has no buttons

#### Scenario: Unanswered page
- **WHEN** a page was never answered
- **THEN** it opens with its questions in their first state

### Requirement: Concerns
The page SHALL call each ranked item other than a factory item a concern, and SHALL label the tiers "High" for red, "Medium" for orange and "Low" for yellow wherever it names them. It SHALL show the concerns in one section headed "Concerns", with a subheading for each tier that has concerns, giving the tier's label and how many concerns it has. Concerns SHALL be numbered in order across the page. When there are no concerns, the section SHALL say so.

#### Scenario: Tier subheadings
- **WHEN** the page has one red item, two orange items and no yellow items
- **THEN** the Concerns section has the subheadings "High (1)" and "Medium (2)" and no Low subheading
- **AND** each concern's tag reads High or Medium

#### Scenario: Wording on the page
- **WHEN** two red and orange questions are unanswered, or the reviewer clicks "Merge" with one red and two orange items on the page
- **THEN** the page's status and warning name them as high and medium concerns

#### Scenario: No concerns
- **WHEN** the ranking has no items
- **THEN** the Concerns section says there are no concerns

#### Scenario: Factory items are not concerns
- **WHEN** the ranking has two concerns and one factory item
- **THEN** the Concerns section shows two concerns, and the factory item shows only under "Factory problems"

### Requirement: Page header
Above the title the page SHALL show its round and the repository. Under the title it SHALL show a link to the pull request, the head the page shows, the run, links to the committed decision log and dispute log, and the number of concerns, which leaves out factory items. The number SHALL link to the Concerns section, in the text color of the highest tier present, or neutral when there are none. The header MUST NOT show the run's state.

#### Scenario: Header contents
- **WHEN** the reviewer opens round 2's page
- **THEN** above the title it shows round 2 and the repository
- **AND** under the title it links to the pull request, shows the head and the run, links to both logs and shows the number of concerns

#### Scenario: Number in the highest tier's color
- **WHEN** the page's concerns are orange and yellow
- **THEN** the number of concerns shows in orange text

#### Scenario: A log the change does not have
- **WHEN** the change has no committed dispute log
- **THEN** the header links only to the decision log

#### Scenario: Factory items not counted
- **WHEN** the page has three concerns and two factory items
- **THEN** the header shows 3 concerns

### Requirement: Concern layout
Each concern SHALL show, in this order: its tier and type tags, its title, for a failed step the line saying what failed, its summary, its details and the command evidence entry it names, if any, collapsed under "More", its questions or its note box, and its labeled links under "On GitHub" when it has any. Its title SHALL show inline code as code.

#### Scenario: Failed step
- **WHEN** a concern is a failed acceptance
- **THEN** the line saying what failed shows under its title, set apart from its summary

#### Scenario: Concern names command evidence
- **WHEN** a concern names a command evidence entry
- **THEN** the entry shows under the concern's "More", with its command and excerpt, before the questions

#### Scenario: Details collapsed
- **WHEN** a concern has details
- **THEN** the page shows its title, summary and questions, with the details collapsed under "More"

#### Scenario: Links last
- **WHEN** a concern has two labeled links
- **THEN** they show after its questions under "On GitHub", each with its label

#### Scenario: Concern without links
- **WHEN** a failed step's concern has no links
- **THEN** it ends with its questions and shows no "On GitHub" block

### Requirement: Contents list
Beside its content, the page SHALL list its sections: Description, Key evidence when the page has it, "Not tried live" with its count when the page has it, Concerns, with each tier's subheading and count and, under it, each concern's number and full title, and "Factory problems" with its count when the page has it. A long title SHALL wrap rather than be cut off, and inline code in a title SHALL show as code. On a narrow screen the list SHALL show only the section links.

#### Scenario: Concerns in the list
- **WHEN** the page has two high concerns and one low concern
- **THEN** the list shows Concerns, then "High (2)" with both concerns, then "Low (1)" with its concern, each by number and title

#### Scenario: New sections in the list
- **WHEN** the page has three features not tried live and one factory item
- **THEN** the list shows "Not tried live (3)" before Concerns and "Factory problems (1)" after them

#### Scenario: Long title
- **WHEN** a concern's title is longer than the list is wide
- **THEN** the list shows the whole title over several lines

#### Scenario: Narrow screen
- **WHEN** the page is narrower than the list and the content side by side need
- **THEN** the list shows only the section links, above the content
