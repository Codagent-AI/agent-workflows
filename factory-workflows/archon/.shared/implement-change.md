# Implement Change

Implement the approved change (its proposal, specs, design, and test plan) in this session. Even if
it is a very large task, you must finish all of it yourself. Keep working until it is finished. You
may use sub-agents if they would help, but you are not required to.

## Building

- Get a working, integrated path through the main interacting deliverables early, before polishing
  any one of them.
- Work in increments you choose, writing each increment's code and tests together in whatever order
  suits it. Do not follow test-driven development as a method unless the project's instructions
  require it.
- Keep tests fast. Prefer unit and component tests, and write integration or end-to-end tests only
  where the test plan or checklist calls for them. In those, share expensive setup, such as a
  production build, a server, or a browser, across a file's cases instead of repeating it per test.
- Keep live tests opt-in and invoke them by name as directed in `verify-behavior.md`. Use a separate command or explicit
  opt-in so the ordinary suite, hooks and CI skip them, with the plan's explicit `Live in CI: yes`
  exception for CI. Follow `$PACK_DIR/.shared/verify-behavior.md` for setup, evidence and allowance
  accounting before each live run, including retries.
- Write automated tests for code only, never for prompts. Do not write a test that checks whether a
  prompt, such as a `SKILL.md`, contains certain text.

For maintenance changes that declare `skip_specs: true`, follow the outcome in the proposal.
When that outcome forces an observable change and the definition and repository evidence point
to one reasonable result, make it and record the decision in `$ARTIFACTS_DIR/decision-log.md`.
Consider the proposal, design, test plan, tests, docs, code comments and any existing specs. Leave
specs alone. If multiple reasonable results remain, write the question and options in
`$ARTIFACTS_DIR/implementation-blocked.md`, return blocked and stop.

## Running tests

Use three tiers for local checks, each kept inside its time limit with a timeout (for example
`timeout 180 <command>`). The limits are defaults the user may change. A tool call may stop after
10 minutes, so start any run that may take longer detached, with its output going to a log file,
then wait for it and read the log. Never restart a run only because a call timed out, and reuse a result when
nothing relevant has changed since it ran. Live tests follow the timing and cleanup rules in
`verify-behavior.md`.

1. Unit tests your change affects: run these while you work, as often as you need, within 3
   minutes. If a run times out, run a smaller set.
2. A broader run: the whole suite, or a subset you choose that includes the integration and
   end-to-end tests relevant to the change. Run it once, when the work is ready, within 15 minutes.
   If it times out, run a smaller set. If tests fail, fix them and rerun only the failing tests and
   those covering what you changed; do not repeat the broader run.
3. Anything beyond that is left to CI. Do not run it, even if project instructions ask for the full
   suite, and name the tests you left unrun.

## Before finishing

- Do a maintainability pass yourself, without a /simplify skill or reviewer sub-agents: remove
  duplication and logic at the wrong layer. Cleanups must preserve behavior exactly and must not
  grow the code; commit them separately.
- Commit following the project's commit message conventions.
