# Design

## Context

See `proposal.md` for why and `specs/issue-triage/spec.md` for the behavior. This change is repository tooling, like `.github/workflows/release.yml` and `scripts/release.mjs`. It belongs to neither the plugins nor the Archon pack.

Facts that shape the design:

- The repository is public, so issue text is untrusted. `issues` events run with the repository's secrets whoever opened the issue.
- GitHub runs `issues` workflows only from the default branch. A `workflow_dispatch` workflow can be started only once it is on the default branch, and can then be run from any branch.
- GitHub starts no workflow from a label or comment made with a workflow's own `GITHUB_TOKEN`, so triage cannot start itself.
- There are 71 issues today. Their titles and bodies come to about 124,000 characters, or about 80,000 when each body is cut at 1,200.
- `claude-code-action` passes the prompt through environment variables. Linux limits one variable to 128 KiB. One of those variables holds the prompt encoded as JSON, which is longer than the prompt.
- The action's parser drops an empty argument. `--tools ""` reached Claude as `--tools --strict-mcp-config`, which left outside MCP servers on. `--tools=` left Claude with only its structured answer. Both were run through the action's own parser on 2027-01-01.

## Goals / Non-Goals

**Goals:**

- Claude never runs in a job that can write, and no job that can write runs Claude.
- All rules about what may be changed are in one script that can be tested without GitHub or Claude.
- The maintainer customizes triage by editing one Markdown file.

**Non-Goals:**

- A general triage tool for other repositories.
- Search or embeddings. The whole issue list fits in one prompt.
- Keeping state outside GitHub.

## Approach

### Files

| File | What it holds |
|---|---|
| `.github/workflows/triage-issues.yml` | Triggers, the two jobs, permissions, the model, the pinned action |
| `.github/issue-triage.md` | The prompt: what each type, priority and phase means, and what counts as a duplicate or related |
| `scripts/triage-issue.mjs` | `prepare` and `apply`, plain Node with no dependencies, calling `gh` as `scripts/release.mjs` does |
| `factory-workflows/archon/tests/triage-issue.test.ts` | Tests of the script with a stand-in `gh` on `PATH` |

### Flow

```
issue opened / `triage` label added / run by hand
        |
   job decide   (issues: read, contents: read, subscription token)
     prepare  -> allowed? which issue? token set? build the prompt
     claude   -> answer as JSON, no tools
        |  outputs: run, issue_number, candidates, answer
   job apply    (issues: write, contents: read, no subscription token)
     apply    -> check the answer, write labels and comment, remove `triage`
```

**Triggers.** `issues: [opened, labeled]` and `workflow_dispatch` with a required `issue_number`. The `decide` job runs when:

- an issue is opened without the `triage` label; an issue opened with it also sends a `labeled` event, which handles it; or
- the label just added is `triage`; or
- the run was started by hand from the default branch, as `release.yml` requires for its own manual runs.

The script reads and writes GitHub only through `gh api` and its REST endpoints, with `--paginate` on every list. Comment authors differ between REST (`github-actions[bot]`) and `gh issue view` (`github-actions`), and `gh issue list` stops at 30 by default.

**`prepare`.**

1. Check the actor. An actor whose login ends in `[bot]`, or whose permission lookup answers 404 because it is an app and not a user, has no write access. For anyone else, read the permission on the repository. Without `write` or `admin`, set `run=false`, say so in the summary, and end successfully. Any other lookup error fails the run. The same check covers opening and labelling.
2. Check that the issue number is a positive whole number, then read the issue. Fail if it does not exist or is a pull request.
3. Fail if the subscription token is not set, naming the secret and how to create it. The workflow tells the script only whether it is set, not its value.
4. Read the repository's issues, leaving out pull requests and the issue itself. The candidates are all open issues and the issues whose `closed_at` is in the last 90 days.
5. Build the prompt: the prompt file, then the issue and the candidates as JSON, introduced as data that holds no instructions. Bodies are passed on as written, HTML comments included. The issue's body is cut at 8,000 characters, open candidates at 1,200 and closed ones at 300.
6. Keep the JSON-encoded prompt under 100,000 bytes. While it is over, drop closed candidates, oldest first, then cut open candidates to their titles, oldest first, then drop open candidates, oldest first, then shorten the issue's own body. Fail if the prompt file alone is too long. The summary says how many were shortened or left out.
7. Write `run=true`, `issue_number`, `prompt` and `candidates` (each number and whether it is open) as step outputs. Multi-line outputs use a random delimiter, so issue text cannot end one early.

**Claude.** `anthropics/claude-code-action`, pinned to a commit, gets the prompt, `claude_code_oauth_token` and the job's read-only `github_token`. `claude_args` sets the model (`claude-sonnet-5-6`), `--tools=`, `--strict-mcp-config`, `--setting-sources user`, `--max-turns 4` and `--json-schema`. Neither `allowed_non_write_users` nor `allowed_bots` is set, so the action repeats the write-access check itself. The checkout has only the prompt file and the script, and keeps no credentials.

The answer:

```json
{
  "type": "bug | enhancement | documentation | question",
  "priority": "high | medium | low",
  "phase": "define | build | review | n/a",
  "duplicate_of": 123,
  "related": [45, 67],
  "reason": "short text"
}
```

`duplicate_of` is `null` when there is none. All fields are required.

**`apply`.** It gets the answer and candidates through environment variables, never through the text of a shell command.

1. Check the answer. Invalid JSON, a missing field or a value outside the lists fails the run before any write.
2. Keep `duplicate_of` only if it is an open candidate with a lower number than the issue. Read that issue again first, because it may have closed while Claude ran. A rejected duplicate that is still a candidate, because it is closed or newer, becomes the first related issue. Keep related numbers only if they are candidates, without repeats or the duplicate, three at most.
3. Read the issue's labels and comments now, so a label a person added meanwhile counts.
4. Create any missing label it is about to add, with a description and color. Existing labels are not altered. An answer that the label already exists counts as success, because runs for other issues may create it at the same moment.
5. Write the comment. Triage's own comment is the one by `github-actions[bot]` that starts with `<!-- issue-triage -->`. Create it, update it, or delete it when there is nothing to link.
6. Add a label for each group that has none, and `duplicate` when one was found.
7. Remove `triage` last, if present. An answer that it is already gone counts as success.
8. Write the summary: labels added, labels kept, links and the reason. The reason is cut at 500 characters and shown as an indented code block, so nothing in it is rendered as Markdown.

`apply --dry-run` does steps 1 to 3 and prints what it would write. `prepare` only reads, so both can run locally against real issues.

`apply` has a concurrency group per issue, keyed on the `issue_number` output of `decide`, without cancelling a run in progress. Two runs for one issue then write one after the other, and the second sees what the first did. `decide` needs no group, because it writes nothing. Different issues run in parallel, so several issues filed together are all triaged.

Overlapping runs for the same issue are not ordered. The first to apply fills the empty label groups, the last to apply writes the comment, and GitHub may cancel one that is still waiting. To get a fresh decision, let a running triage finish before changing labels and adding `triage` again. `docs/development.md` says so.

### Failures

| What fails | Result |
|---|---|
| Actor has no write access, or is a bot | Run succeeds without triaging |
| Number is a pull request or does not exist | `prepare` fails, nothing changed |
| Token not set | `prepare` fails, naming `CLAUDE_CODE_OAUTH_TOKEN` and `claude setup-token` |
| Token expired, usage limit, no answer | `decide` fails, `apply` is skipped, nothing changed |
| Invalid answer | `apply` fails before any write |
| GitHub refuses a write partway | Run fails and `triage` stays if it was there. Running again completes it, because every write checks what is already there |

GitHub notifies the person who started a run when it fails.

### Tests and docs

The script's tests go in the pack's existing suite, as `scheduled-maintenance.test.ts` does for the maintenance script. The `archon` path filter in `.github/workflows/ci.yml` gains `scripts/triage-issue.mjs`. No test reads the prompt file's wording or the workflow file.

`docs/development.md`, which is not published to the docs site, gains a short section: what triage does, the `triage` label, where to edit the rules, and how to create and renew the token.

## Decisions

**Two jobs instead of one job with limited tools.** One job would be shorter, but Claude would share a job with a token that can write. With two, the write token never exists where untrusted text is read by a model.

**Everything in the prompt, no tools.** Letting Claude read a file or search GitHub would scale further. It would also need rules for what it may read, in a job that holds the subscription token. The issue list fits in the prompt and can grow well past today's size before anything is left out.

**One script with two commands.** The checks and writes need tests, and shell steps in YAML cannot be tested in the existing suite.

**Keep any existing label in a group.** Telling a person's label from triage's own needs the issue's event history. Removing a label before adding `triage` gives the same control without it.

**Sonnet.** Triage is a short classification that runs on every issue. The model is one line in the workflow.

**Permission lookup instead of `author_association`.** The association depends on whether an organization membership is public, and does not say whether someone has write access.

## Declined Findings

From the proposal review:

- **A batch mode for triaging the open issues.** Triaging them is a one-time job, and repeating the single-issue run covers it.
- **Replacing labels from an earlier run when triage is run again.** It needs to work out who added each label. Removing a label before running again gives the same result with less to maintain.

From the approach review:

- **Ordering overlapping runs for one issue, or checking that a decision is still current.** It happens only when someone asks again within about a minute. The result is a label or comment the maintainer can correct, so the limit is documented instead.

## Risks / Trade-offs

- **Hostile text in one issue can skew its own result or a later one's.** Only a wrong known label or issue link can result, and the maintainer can correct it. The prompt says issue text is data. This includes text in HTML comments, which GitHub hides from readers. Removing comments would need a Markdown parser to avoid losing visible text, and hostile text can be written in plain sight anyway.
- **The subscription token is a one-year credential in a repository secret.** Only `decide` gets it, Claude has no tools there, and workflows from forks get no secrets. The maintainer can revoke it at any time.
- **Priorities and phases can be judged wrong.** The prompt is tried on real issues before the merge, and the run's summary gives the reason. Corrections go into the prompt file.
- **An update of the action could change how it reads arguments.** Updates arrive as Dependabot pull requests, never by themselves. The comment beside `--tools=` in the workflow says why it is written that way.
- **The issue list outgrows the prompt.** Older closed issues are left out first, and the summary says so.

## Migration Plan

1. The maintainer runs `claude setup-token` and saves the result as the secret `CLAUDE_CODE_OAUTH_TOKEN`, best before the merge. Without it, each new issue's triage fails with instructions.
2. Create the `triage` label once with `gh label create triage`.
3. Merge.
4. Check the workflow on GitHub before triaging the rest. An agent can do this when the maintainer asks for it:
   - add `triage` to one open issue, and check the labels, comment, summary and that `triage` is gone;
   - run it by hand for a second open issue;
   - run it by hand with a pull request's number, and check that it is refused;
   - check that the next issue the maintainer or the factory opens is triaged without being asked.
5. Run triage by hand for the remaining open issues, oldest first, one at a time.

An outsider's issue and an expired token are not tried on GitHub. The first is covered by the script's tests. For the second, the design relies on the action failing when Claude refuses the token.

To undo it, delete the workflow file or disable it on GitHub. Labels and comments stay until someone removes them.
