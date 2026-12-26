# Spec Delta

## ADDED Requirements

### Requirement: Claude and Codex reviewers run the installed CLI
The system SHALL have a `claude` or `codex` reviewer run the CLI of that name that is first on `PATH` when the crosscheck starts, and not a copy bundled with the reviewer's acpx adapter. This covers acpx's built-in `claude` and `codex` agents, not a command that the user's acpx config puts in their place.

#### Scenario: Claude reviewer
- **WHEN** a Claude reviewer starts and `claude` is on `PATH`
- **THEN** the review runs on that `claude`, and a model alias such as `opus` means what that version says it means

#### Scenario: Codex reviewer
- **WHEN** a Codex reviewer starts and `codex` is on `PATH`
- **THEN** the review runs on that `codex`

#### Scenario: The CLI was updated
- **WHEN** the user updates the CLI between two crosschecks in one session
- **THEN** the second crosscheck runs the updated CLI

#### Scenario: The CLI on PATH is a link
- **WHEN** the CLI found on `PATH` is a symbolic link
- **THEN** the reviewer is started with the link's own path, not the path of the file it points to

#### Scenario: A relative PATH entry
- **WHEN** the CLI is found through a relative `PATH` entry and the reviewer runs in another folder
- **THEN** the reviewer still runs the CLI that was found

#### Scenario: The CLI disappears while the crosscheck starts
- **WHEN** the CLI that was found is removed before its reviewer starts, and another CLI of that name is later on `PATH`
- **THEN** that reviewer is `failed`, and it runs neither the other CLI nor the bundled one

#### Scenario: A custom agent command
- **WHEN** the user's acpx config replaces the `claude` or `codex` command
- **THEN** acpx runs the user's command, with the CLI file named in its environment

#### Scenario: Other reviewers
- **WHEN** a reviewer for `agy` or another agent starts
- **THEN** it is started as before, and the system names no CLI file for it

### Requirement: The user's own CLI choice wins
The system SHALL keep a non-blank `CLAUDE_CODE_EXECUTABLE` for a Claude reviewer and a non-blank `CODEX_PATH` for a Codex reviewer, unchanged, instead of the CLI on `PATH`.

#### Scenario: An override is set
- **WHEN** `CODEX_PATH` names a file and another `codex` is on `PATH`
- **THEN** the Codex reviewer runs the file `CODEX_PATH` names

#### Scenario: A blank override
- **WHEN** `CLAUDE_CODE_EXECUTABLE` is empty or only spaces
- **THEN** it counts as not set, and the Claude reviewer runs the `claude` on `PATH`

### Requirement: No fallback to the bundled CLI
The system SHALL report a reviewer as `failed`, with its errors, when the CLI it was told to run cannot start or does not work with the adapter, and SHALL NOT run it again on the bundled CLI.

#### Scenario: A wrong override
- **WHEN** `CODEX_PATH` names a file that does not exist
- **THEN** the Codex reviewer is `failed` with its errors, and the other reviewers finish

#### Scenario: A CLI too old for the adapter
- **WHEN** the adapter refuses the installed CLI because it is too old
- **THEN** that reviewer is `failed` with the adapter's message

### Requirement: The log names the CLI a reviewer was told to run
The system SHALL record, in the private log of each Claude and Codex reviewer, the path of the CLI file it was told to run.

#### Scenario: Reading the log
- **WHEN** a Claude or Codex reviewer has started
- **THEN** the record of its command holds the path of the CLI file

## MODIFIED Requirements

### Requirement: A reviewer is available when its CLI is installed
The system SHALL treat a `claude`, `codex`, or `agy` entry as available when its CLI is on `PATH`, a `claude` or `codex` entry also when the user's own CLI choice for it is set, and an entry for any other agent as available.

#### Scenario: agy not installed
- **WHEN** the config lists `agy` and `agy` is not on `PATH`
- **THEN** no agy reviewer runs and the other available reviewers do

#### Scenario: An override without a CLI on PATH
- **WHEN** the config lists `codex`, `codex` is not on `PATH`, and `CODEX_PATH` is set and not blank
- **THEN** the Codex entry counts as available

#### Scenario: A blank override without a CLI on PATH
- **WHEN** the config lists `codex`, `codex` is not on `PATH`, and `CODEX_PATH` is blank
- **THEN** the Codex entry does not count as available

#### Scenario: Another acpx agent
- **WHEN** an entry names an agent other than `claude`, `codex`, and `agy`
- **THEN** it counts as available, and if acpx cannot start it, that reviewer is `failed` with acpx's message
