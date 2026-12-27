# define-questions Specification

## Purpose
How the define-openspec-change plugin presents the questions it asks the user during a define, so the user can choose without working out what each option costs.

## Requirements

### Requirement: Options are compared with the recommended one
When the agent asks the user a multiple-choice question about requirements or design in any step of a define, in either mode, it SHALL list its recommended option first. It SHALL end the title of every other option that differs in complexity with "(simpler)" or "(more complex)", compared with the recommended one, and SHALL end its description by saying loosely, in concrete terms, how much.

#### Scenario: Options on both sides of the recommended one
- **WHEN** the agent asks a design question with one option that is less work than the recommended one and one that is more
- **THEN** the recommended option is first, the other titles end with "(simpler)" and "(more complex)", and each of those descriptions ends with the rough difference, such as "one less rule in the wait script"

#### Scenario: An option of about the same complexity
- **WHEN** an option is about as complex as the recommended one, such as a different default value
- **THEN** its title has no complexity label, and its description says the two are about the same

#### Scenario: No question tool
- **WHEN** the agent asks a multiple-choice requirements question in plain text
- **THEN** the options are ordered, labelled and described the same way

#### Scenario: Quick mode stops to ask
- **WHEN** a quick define stops to ask about a material architecture change and offers options
- **THEN** the options are ordered, labelled and described the same way

#### Scenario: A question about neither requirements nor design
- **WHEN** the agent asks how to finish the define
- **THEN** the options need no complexity label
