# Design

## Context

See `proposal.md` for the motivation and `specs/` for the behavior. This change is for the Archon pack in `factory-workflows/archon/` and the `codagent-archon` plugin in `human-workflows/archon/`. Paths below are relative to `factory-workflows/archon/.archon/workflows/codagent/` ("the pack") unless they start with another folder.

Facts the design rests on:

- `implement-change/implement-change.yaml` is the one entry workflow. It includes `codagent-setup`, then the blocks `checklist`, `implementation`, `audit`, `review-cycle`, `draft-pr`, `acceptance` and `review-rounds`, then ends through the `finish` script. Most blocks take `change_name` and `change_dir` as `with:` inputs. Archive, finalize, feedback and review-package take `change_name` and `change_folder`. Only setup's validator derives `openspec/changes/<name>` from the name (`.shared/lib/params.ts`, `changeDir`). `.shared/lib/archive.ts` and `.shared/lib/logs.ts` derive the path from the name alone, which works for any name that triage supplies.
- Archon allows three levels of nested includes below an entry workflow, and the review path already uses all three (`review-rounds` includes `feedback`, which includes `review-cycle`). Wrapping the shared chain in a new block would add a fourth level and fail to load.
- A `workflow:` sub-run has no item, and its answers go to the child's run id. The launch skill's item hold and review-page lookup depend on one run per item.
- `.shared/lib/planning.ts` requires `proposal.md`, `design.md`, `test-plan.md` and a non-empty `specs/*/spec.md` after `openspec validate` passes. OpenSpec 1.17 already rejects a change with no deltas unless it declares `skip_specs: true`, rejects `skip_specs` with spec files present, and archives a `skip_specs` change without a spec merge and with no `openspec/specs/` folder. `openspec validate` also works with only `openspec/changes/<name>/` present.
- The review page offers the "Change the spec" option only when a dispute in the change's dispute log carries a `Spec edit:` line (`.shared/lib/review-inventory.ts`, `.shared/lib/review-questions.ts`).
- Lint fails on any repeated block of 50 tokens or more in workflow YAML (fixtures are exempt) and allows no suppression comment. Archon accepts `returns:` per entry workflow.
- Pack tests: `tests/params.test.ts` has wiring tests hard-wired to `implement-change` through `packNodes('implement-change')` and a few that iterate every workflow folder. `tests/run-fixtures.ts` runs every workflow's `fixtures/*.stubs.yaml`, so a new workflow needs its own fixtures folder.

## Goals / Non-Goals

**Goals:**
- Add `codagent-implement-maintenance` with the least new machinery, reusing every shared block as it is.
- Leave `codagent-implement-change` behavior, inputs and fixtures unchanged.
- Keep all new checks as code that can be tested, and keep prompts static.

**Non-Goals:**
- A shared wrapper block, a `workflow:` sub-run or a two-mode entry workflow. See Decision 1.
- A new role alias or a new pack setting.
- Any test of prompt or command text.

## Approach

### Flow

```
codagent-implement-maintenance (own entry YAML, own returns, own end node)
  setup      codagent-setup-maintenance  validate target and settings,
                                         check the forge, read the issue -> work-item.md
  triage     codagent-triage             triage agent -> check-triage script
                                         then codagent-check-definition and
                                         codagent-commit-definition on the folder it wrote
  checklist, implementation, audit, before-pr-review, draft-pr, acceptance,
  review-rounds, end-after-acceptance
                                         the existing blocks, with change_name and
                                         change_dir taken from triage's output
  end-run    finish script               depends on triage and the later blocks; a stop ends the run
                                         as completed, not succeeded
```

### Decision 1: a separate entry YAML that lists the shared blocks

The new entry repeats the include list of `implement-change.yaml` with `change_name` and `change_dir` from `$triage.output.*` and `when: "$triage.output.verdict == 'proceed'"` on the first block after triage. Later blocks depend on earlier ones, so a skipped first block skips the rest.

Alternatives:
- **A wrapper block both entries include.** It fails the three-level include limit.
- **A `workflow:` sub-run of the existing workflow.** The child has no item, and the person's answers go to the child, so the item hold and the review-page lookup break.
- **One entry workflow with two modes.** It changes the existing workflow's required inputs, and the proposal asks for a second workflow.

The cost is repeated wiring. The repeated references differ throughout, so I expect the 50-token lint rule to pass. If it does not, restructure the new entry, for example by moving a run of includes into a new block that stays within the depth limit. Do not suppress the rule. Pack settings pass through as `$INPUTS.<name>` exactly as in the existing entry, which the settings wiring test requires.

### Decision 2: setup-maintenance

A new block `setup-maintenance/` with these nodes:

- `validate-target`: a script that classifies `target` (URL, `#N`, text, empty), checks the pack settings with the same checks `validate-inputs` uses, and reports every problem at once. It prints `extra_operations` (empty for plain text) and the validated settings. Put the target check beside `changeNameProblems` in `.shared/lib/params.ts`, and factor the settings checks so both validators share them. Do not make `changeName` optional in the existing validator.
- `check-forge`: the existing script and `checkForgeAccess` in `.shared/lib/forge.ts` always check the delivery forge, the checkout's remote host, as today, including for plain text, because the run opens a pull request. For an issue, a second check runs the same function against the issue's own host with a list of issue operations: `workitem.view` and `workitem.comments` always, and the `resolve:subject` capability only for a URL, since `#N` resolves through the remote. When the issue's host is the remote's host the two checks combine into one. Keep the list in its own exported constant. Do not add it to `OPS`, which the existing workflow's list derives from.
- `read-work-item`: a script that reads the issue. For a URL it calls `archon forge resolve` with `web: true`. It refuses a result that is not an issue. For `#N` it resolves the checkout's remote and adds the number, and refuses a `workitem.view` result whose kind is not an issue, since a pull request shares the number space. It then calls `workitem.view` and `workitem.comments`, and writes `$ARTIFACTS_DIR/work-item.md` with the title, body, issue author, source URL, state and every comment with its author, oldest first. A missing or null author is written as `unknown`. For text it writes the text and a line saying no issue exists. It writes the file only after every read succeeds. It prints `work_item_file` and `source_url` (empty for text). It also saves `source_url` to `$ARTIFACTS_DIR/work-item-url.txt` (absent for text), which the description builder reads, so no input carries it.

The work item file frames the text as an untrusted problem report, with authors named. Only the triage command reads it. Triage carries what the later agents need into `proposal.md`, `design.md` and `test-plan.md`, so no shared implementor command reads the work item and no shared prompt grows a rule for untrusted text. Anything triage leaves out of those files is lost to the implementor, so the command says to keep the issue's constraints and acceptance details.

### Decision 3: triage

A new block `triage/` with:

- `triage-agent`: an agent node on `['@reviewer', large]` with `context: fresh`. It uses the autonomy preamble, as the pack requires. The command reads `work-item.md` and the repository and returns `{verdict, reason, change_name}`. On proceed it writes `openspec/changes/<change_name>/` with `.openspec.yaml` (`schema: spec-driven`, `skip_specs: true`), `proposal.md`, `design.md` and `test-plan.md`. It uses a plan from the issue when there is one and adds only what is missing. The command carries the scope exclusions and the standard for a forced behavior change. It also has triage write that standard into a "Behavior changes" section of `design.md`, so the implementor reads it with the definition and no shared prompt changes.
- `check-triage`: a script that validates the verdict. On proceed it checks the name against `changeNameProblems`, checks that no open change (in `HEAD`, since triage has just created its own folder in the working tree) and no archived change uses it, checks that `HEAD` did not move, that only the change folder changed, that `.openspec.yaml` declares the marker and that no `tasks.md` exists, and prints `verdict`, `change_name`, `change_dir` and `artifact_validation_instruction` (empty on stop). It writes `$ARTIFACTS_DIR/triage.json` with the verdict and reason in both cases. A failed check fails the run with no repair, because the definition repair only fixes conformance inside a definition.
- On proceed the block includes `codagent-check-definition` and `codagent-commit-definition` with the folder as input. Their repairs and their strict recheck work as they do today.
- A `done` join node at the end of the block depends on `check-triage` and the commit, with `trigger_rule: none_failed_min_one_success`, so the block completes on a stop. The entry's `end-run` depends on `triage` as well as `review-rounds` and `end-after-acceptance`, and so runs after a stop.

Every output field exists whether or not triage stops, so the entry's references are always valid. `implementation`, `audit` and `acceptance` take their `artifact_validation_instruction` from `$triage.output.*`. After a stop the later blocks are skipped.

### Decision 4: shared pack code that changes

- `.shared/lib/planning.ts`: remove the check for a non-empty spec file. `openspec validate` decides whether specs are needed. Keep the checks for the non-empty proposal, design and test plan.
- `.shared/verify-behavior.md` (static content): when the change has no specs, build the checklist rows from the proposal's outcome, the observation that tells success from nothing having changed, and the test plan's must-keep-working list, and let a row cite those documents in place of a spec.
- `acceptance-test.md` (static content, not tested): in the coverage floor, derive it from the specs when the change has some, and otherwise from the proposal's outcome and the test plan.
- `address-feedback.md` (static content): a spec edit on a change that declares `skip_specs` follows the existing rule for a chosen spec edit. Before the archive passes, remove that line from `.openspec.yaml` and write the delta. After it, which is the normal case since round 1 archives before the first page, edit `openspec/specs/` directly, create the folder if it is missing, leave the archived change alone and record the edit in the archived dispute log.
- The description builder: every generated description, from `publish-draft-pr`, `publish-review.ts` and the merged update in `review-round.ts`, goes through the shared `description()` helper in `review-pages.ts`, which adds an `Issue: <url>` line, with no closing keyword, when `work-item-url.txt` exists. `address-feedback.md` rewrites `pr-body.md`, so the link must not live there. No block input is added.
- `tests/live-trial.ts`: a `--target` mode that launches `codagent-implement-maintenance`, with the same setup and cleanup.
- Both `plugin.json` descriptions name the renamed skill and both workflows.
- `.shared/lib/review-pages.ts`: the guidance line names the renamed skill.
- `.shared/lib/finish-run.ts`: when `triage.json` records a stop, the end node prints `{succeeded: false, reason: "TRIAGE_STOPPED: <reason>"}`. It reads the file, since a skipped node's output is not available. The skill reads the whole reason from the run's saved result (`terminal_record.returns.value.reason`), because the printed `.reason` line is shortened to 200 characters. This is a completed run, not an engine failure, and it does not end the item. Nothing else changes in the end logic.
- `.pack/pack.yaml`: no new setting.

`.shared/lib/archive.ts` and `.shared/lib/archive-local.ts` need no change if their tests pass with no `openspec/specs/` folder. Add a test for that. `commit-plan.ts` stages `openspec/config.yaml` only when it exists and refuses a symlinked `openspec`, which fits a folder that triage creates.

### Decision 5: one skill, renamed

The skill folder `human-workflows/archon/plugin/skills/` is renamed `implement-on-archon/`, with its front matter, `SKILL.md`, `wait-run.sh` and `empty-config.yaml`. Every reference uses only the new name: the plugin's README and `AGENTS.md`, `docs/quickstart.md`, `docs/development.md`, `docs/implementing-a-change.md`, the repository's root `AGENTS.md`, and `review-pages.ts`. Archived changes are left as they are.

`SKILL.md` branches at the launch step on the form of the argument, as `change-launch` specifies:

- A change name: unchanged.
- An issue URL or `#N`: the skill runs `archon forge resolve` with the web URL (or the checkout's remote for `#N`), refuses a result that is not an issue, and builds the item key as `<lowercased host>/<owner>/<repo>#<number>`. Archon accepts any key of 1 to 200 characters, so no number-only fallback is needed. It starts from the remote default branch, skips the check for a committed change, launches `codagent-implement-maintenance` with `--input target=<value>`, `--item <key>` and `--no-wait`, and applies the existing hold rules to the key.
- Text: no item and no resolve. The skill says nothing holds the text.
- The default branch for an issue is `issue-<owner>-<repo>-<number>` in lowercase, so issues of different repositories never share one and a relaunch reuses it. For text it is a short slug with a unique suffix, so the same text launched twice gets two branches. An existing branch follows the skill's existing rule, which never resets it, so a relaunch after a stop reuses it and asks nothing.
- The wait script reports the end of the run as it does today. The skill reads the run's output, and a reason that starts with `TRIAGE_STOPPED:` is reported as a stop with the reason and the advice to edit the issue (or the text) and launch again. It does not look for a pull request or offer a resume. Review pages are found through the item as they are for a change.

### Failure behavior

- A bad target, a missing forge capability or an unreadable issue fails the run before any agent spends, with no `work-item.md`.
- A triage stop ends the run as completed with `succeeded: false` and leaves no commit.
- A triage result that fails `check-triage` fails the run with no repair. A definition that fails OpenSpec validation goes through the existing repair loops, then fails the run as any definition does.
- A product choice found mid-run uses the existing blocked record.

## Risks / Trade-offs

- **The repeated wiring trips the lint.** → Restructure within the depth limit. Do not suppress.
- **Triage stops too often or too rarely.** A stop costs one cheap run. A wrong proceed is bounded by the decision log and the review page. → Accept it, as the design balance asks.
- **A forge plugin lacks the web URL read.** → The forge check refuses the run before any agent spends and names the missing capability. Releases up to v0.14.0 lack it and the fork has it, which `docs/setup.md` says.
- **Issue text is attacker-controlled on public repositories, and agents run unsandboxed.** → Authors are recorded, the text is framed as data, and the setup docs say to inspect public issues before launching. This does not make a hostile issue safe.
- **A chosen spec edit meets an archived change.** → Round 1 archives first, so the edit normally goes to `openspec/specs/` directly under the existing archive rule. Before the archive passes, the instruction removes the marker and the archive's validation and delta repair catch a mistake.
- **The skill's rename breaks anyone with the old command.** → The repository is not released. The plugin is reinstalled for the new name.

## Migration Plan

Nothing migrates. The new workflow and the skill rename ship together with the pack and the plugin. Existing runs and the existing workflow's behavior are unchanged. After the merge, reinstall the plugin and update the workspace `AGENTS.md`, which names the skill. Rollback is a revert.

## Testing

Test code only. No test reads a command, a prompt, a skill file or markdown.

- **Fixtures** in `implement-maintenance/fixtures/`: proceed through to the end after acceptance; proceed through finish, which reaches archive, finalize and the review rounds; a triage stop, whose end node runs; an intake failure; a triage check failure that fails the run; a definition validation failure with its repair. Each lists the nodes it reaches.
- **Bun tests**, added to existing files where they have room, otherwise a new file under `tests/`:
  - the target classifier and the shared settings checks;
  - the work item reader against the fake `archon` forge, including a PR URL, a failed comment read and no file on failure;
  - `check-triage`: name collisions with open and archived changes, a moved `HEAD`, a stray changed file, a `tasks.md`, a missing marker, and the stop case;
  - the forge check with and without extra operations, including an issue on a different host than the remote and a `#N` that is a pull request;
  - `planning.ts` after the spec check is removed, including a change with the marker and no specs;
  - archive and archive-local in a repository with no `openspec/specs/`;
  - the description's issue line, present for a URL and absent for none, with no closing keyword, in the draft, after a review publish and after a rewritten summary;
  - the end node's stop reason read from `triage.json`.
- **Wiring tests**: run the settings, roles, `context` and session-schema checks over both entry workflows.
- **Not tested**: commands, the skill, docs and the acceptance wording.
- **A rename check**: a search outside archived changes finds no reference to the skill's former name.
- A live trial on the fixture repository, run only if the person allows it, would exercise a real issue read and a triage stop.

## Open Questions

None.
