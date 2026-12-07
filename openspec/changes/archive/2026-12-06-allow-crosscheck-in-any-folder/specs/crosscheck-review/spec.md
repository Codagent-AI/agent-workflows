## MODIFIED Requirements

### Requirement: A crosscheck runs only in a folder the session's CLI trusts
The system SHALL, for `crosscheck`, run no acpx process, including its version check, unless the session's CLI already trusts the folder the reviewers run in: the git repository root of the folder the call names (or that folder itself outside a repository), or, when the call names none, the session's git repository root (or the session folder outside a repository). This holds whether or not the folder has an `.acpxrc.json`. The system SHALL use each CLI's own rule for what counts as trusted, comparing real paths, and SHALL add no setting of its own.

- Claude Code: `projects[<path>].hasTrustDialogAccepted` is `true` in `.claude.json`, in `CLAUDE_CONFIG_DIR` or the home folder, for the folder or a parent up to the repository root (any parent outside a repository), or for the main checkout of a linked worktree.
- Codex: `trust_level` in the `[projects."<path>"]` table of `config.toml`, in `CODEX_HOME` or `~/.codex`, for the folder, then the repository root, then the main checkout of a linked worktree. The first one that has a level decides, and only `trusted` counts.

#### Scenario: A trusted folder
- **WHEN** `crosscheck` is called and the session's CLI trusts the folder
- **THEN** the reviewers start as usual

#### Scenario: An untrusted folder
- **WHEN** `crosscheck` is called and the session's CLI does not trust the folder
- **THEN** the call is refused with the code `folder_not_trusted`, acpx is not run at all, and the message says to trust the folder in the CLI first and then run the crosscheck again

#### Scenario: A repository with an .acpxrc.json
- **WHEN** the folder holds an `.acpxrc.json` and the session's CLI does not trust it
- **THEN** the call is refused the same way, and the file is not read

#### Scenario: A trust record that cannot be used
- **WHEN** the CLI's trust record is missing, cannot be read, or is not valid
- **THEN** the call is refused with the code `trust_record_unreadable`, names the record, and no reviewer starts

#### Scenario: A linked worktree
- **WHEN** the folder is a linked git worktree whose own records name the main checkout, and the CLI trusts the main checkout
- **THEN** the folder counts as trusted, and a `.git` file copied from a worktree does not

#### Scenario: A named folder is the one checked
- **WHEN** `crosscheck` names a folder the CLI trusts, and the session's folder is not trusted
- **THEN** the reviewers start

## ADDED Requirements

### Requirement: A crosscheck can review another folder
The system SHALL accept an optional `folder` on `crosscheck`, absolute or relative to the session's folder, and SHALL start every reviewer in that folder's git repository root, or in the folder itself outside a repository. Without `folder`, the reviewers run where they did before.

#### Scenario: Another repository
- **WHEN** `crosscheck` names a folder inside another trusted repository
- **THEN** each reviewer's acpx `--cwd` is that repository's root

#### Scenario: No folder
- **WHEN** `crosscheck` is called without `folder`
- **THEN** the reviewers run in the session's repository, as before

#### Scenario: A folder that does not exist
- **WHEN** `folder` names a path that does not exist or is not a folder
- **THEN** the call is refused with the code `folder_not_found`, and no acpx process runs

### Requirement: A named folder is not recorded in a define
The system SHALL refuse a `crosscheck` call that has both `folder` and `change_name`.

#### Scenario: Both given
- **WHEN** `crosscheck` is called with `folder` and `change_name`
- **THEN** the call is refused with the code `invalid_request`, and no acpx process runs
