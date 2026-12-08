## DECIDE-1: Record format and truncation

Settled in review round 1

- Step: implementation.
- Question: How should the shell write the exact command so the reader can distinguish a truncated command from a complete one?
- Requirement: Store line-based metadata and preserve the command exactly, including trailing newlines. An invalid record must be reported as unrecorded.
- Decision: Put status, tested revision, SHA-1 checksum and command byte count on four header lines. Store the exact command immediately after the header and publish the record after capturing and hashing the output.
- Alternatives: Store the command after a fixed metadata header without a length, or escape it into JSON.
- Rationale: The byte count detects an incomplete command and the shell can write the format directly without an escaping utility. The exact command and the truncated-record rejection are covered by `evidence/CHECK-1.log` and `evidence/CHECK-8.log`.
- What breaks if this is wrong: A valid command containing Unicode or newlines could be dropped, or an incomplete record could reach the page with misleading command text.

## DECIDE-2: Concurrent recordings and name reuse

- Step: implementation.
- Question: How should concurrent recorder calls using the same name preserve existing evidence?
- Requirement: The recorder must refuse occupied names and never overwrite earlier output or records.
- Decision: Reserve each name with a temporary directory in its round folder. Refuse existing output or record files, then stage the record in the reservation and publish it after capture. A normal exit removes the reservation. If capture fails after creating output, the output remains unrecorded and the handoff can use a fresh name.
- Alternatives: Check file presence without reserving the name, or wrap all recordings in a single round-wide lock.
- Rationale: Atomic directory creation serializes contenders for the same name while permitting recordings under different names. Paired and orphaned file protection is verified in `evidence/CHECK-4.log`.
- What breaks if this is wrong: Competing captures could replace each other's output or pair one command's record with another command's output.

## DECIDE-3: Hashing context

- Step: implementation.
- Question: How should the recorder get the specified git SHA-1 blob hash when the command runs in a repository using SHA-256?
- Requirement: The hash must be SHA-1 over the raw output bytes regardless of repository or line-ending configuration.
- Decision: Invoke git hash-object with filters disabled and an invalid Git directory so repository discovery cannot select SHA-256. The TypeScript reader hashes bytes with the Git blob header.
- Alternatives: Inherit the caller's repository or create a separate temporary SHA-1 repository per recording.
- Rationale: The scratch-repository test uses SHA-256, enabled autocrlf, and CRLF plus multibyte output. It confirms agreement between the recorder and the reader in `evidence/CHECK-3.log`.
- What breaks if this is wrong: Valid recordings from scratch repositories could be rejected as changed or unrecorded.

## DECIDE-4: ACCEPT-1 — Resolve the live trial from the checkout's pack

The round 1 acceptance fix investigated whether the maintenance workflow was missing from the pack or missing only from the CLI's default discovery scope. The approved trial must use this branch's pack and stay separate from the shared Archon service and its runs.

Use the existing `bun run live-trial --target …` launcher for the authorized trial. It passes the checkout's pack path as `--workflow-source` and starts a detached CLI worker. The unqualified `archon workflow list` lookup reproduced the reported failure in an isolated Archon home. The same CLI resolved the named maintenance workflow when given the explicit source. Validation initially reported missing provider defaults in the empty scratch home. With a temporary validation-only default, it reported one valid workflow and zero errors. The saved outputs are `evidence/ACCEPT-1-workflow-source.log` and `evidence/ACCEPT-1-explicit-source-validation.log`.

Using an installed pack would test whatever revision was installed. Using the shared service would cross the acceptance envelope. An isolated live trial still needs authorized provider bindings and access to its own review page. The validation-only configuration proves workflow discovery and parsing. It leaves provider authentication and the live review-page handoff to the acceptance round. If an independently configured trial environment cannot be provided with the authorized roles, the decision needed is which separate Archon environment and role bindings may be used. If the live setup differs from the validated source or cannot resolve the roles, the tester could repeat the launch failure without exercising the recorder. The round supplied no CI report or merge conflict to act on.


## DECIDE-5: acceptance-retest-round-2 — independent live environment

- **Step and round:** Acceptance retest, round 2.
- **Question:** Can the authorized live maintenance trial use a fresh clone and separate Archon home under the acceptance scratch boundary while retaining authorized provider bindings?
- **Requirement:** Run one live maintenance trial from the explicit checkout pack source, without using the shared Archon service, its runs, or its configuration.
- **Reading tested:** The launcher resolved the explicit pack source, but project registration rejected the scratch clone because the same remote was registered at `/Users/paul/.agent-workflows/live-trial/archon-live-trial`. A fresh `ARCHON_HOME` under scratch was independent, but `archon ai list` reported `No AI provider keys connected.` Evidence: `acceptance-commands/round-2/trial-launch.txt` and `acceptance-commands/round-2/isolated-provider-state.txt`.
- **Alternatives:** Reuse the registered clone and default Archon home; copy credentials/config into the isolated home; or leave the live journey unverified.
- **Rationale:** The first option would put the trial in the existing project's shared run/config scope and outside the required scratch-bound working-directory boundary. The second would access/copy protected credentials. The live journey therefore remains blocked under the stated constraints.
- **What breaks if wrong:** The required end-to-end evidence that a real tester uses the recorder and that recorded output reaches an independent review page remains unverified.

## DECIDE-6: ACCEPT-1 — Separate project registration with the existing Codex login

The round 2 acceptance fix investigated the scratch clone's duplicate project registration and the empty provider-key list in an isolated Archon home. The approved trial must use the checkout's pack, an independent environment, and the agents' existing logins.

Prepared a scratch clone and registered it in a new Archon home backed by its own local store. The isolated configuration binds the implementor and lead to the current Codex large-tier model and the tester and reviewer to the current medium-tier model. The reviewer uses the medium default for its explicit trial alias because most reviewer nodes use that fallback and an alias has one binding. This setup leaves the shared configuration and role bindings alone. Archon user provider keys are distinct from the Codex CLI's existing ChatGPT session. The supported Codex CLI status check confirmed its login with API-key environment variables unset. Archon's Codex adapter uses the CLI's own login in the absence of an injected Archon login. No credential files were inspected or copied.

Project registration, all four role bindings, and validation of the explicit pack source succeeded. The saved outputs are `evidence/ACCEPT-1-round-2-codex-login.log` and `evidence/ACCEPT-1-round-2-isolated-preflight.log`. Reusing the shared store would leave the conflict or put this trial in the shared service's run scope. Provisioning a new subscription or copying credentials would exceed the trial's approved inputs. The setup preserves the approved behavior and leaves the live trial to the independent tester. If the detached agent cannot inherit the existing login or lacks access to a configured model, registration can succeed while an agent node fails at runtime. Round 2 supplied no CI report or reproduced product defect.

## DECIDE-7: acceptance-retest-round-3 — live trial target ambiguity

- **Step and round:** Acceptance retest, round 3.
- **Question:** Did the supplied small live-trial target let the real tester identify a concrete change and produce command evidence?
- **Requirement:** The single authorized maintenance trial must have an acceptance that needs at least one command as evidence, and the live tester must run through the checkout's recorder to the first review page.
- **Reading tested:** The tester stopped triage because the greeting already ends with punctuation and several punctuation marks or placements were possible. It requested an exact expected output. Evidence: `acceptance-commands/round-3/run-log.txt` and `run-status.json`; provenance in `trial-launch.txt` shows the target supplied to the live workflow, whose workflow source origin is the checkout pack.
- **Alternatives:** Start another maintenance trial with a more exact target, or stop after the single trial allowed by the envelope.
- **Rationale:** The envelope authorizes one live maintenance trial; that trial has been consumed. Do not silently expand the authorized live effects in this acceptance pass. No conclusion about recorder behavior or review-page projection follows from the run.
- **What breaks if wrong:** The live recorder-to-review-page behavior remains unverified, and the run provides no evidence that a real tester uses the recorder.

## DECIDE-8: Exact greeting target stopped at maintenance triage

In review round 2, the reviewer authorized one additional live maintenance trial with the CLI output `Hello, Ada.`. The trial used the current pack, an isolated Archon home and the requested exact target.

The maintenance workflow ended in triage because its existing greeting specification requires the exclamation point and the maintenance workflow excludes changes to intended behavior. The run produced no acceptance command evidence and no review page. The launch and verdict are in `evidence/review-round-2-live-trial/launcher.log` and `evidence/review-round-2-live-trial/outcome.json`. Cleanup found no remote PR or branch and removed the local trial worktree, branch and server. See `evidence/review-round-2-live-trial/cleanup.log`.

The approved additional trial was used. Another attempt needs the reviewer's authorization and a target that fits maintenance, such as restoring existing specified behavior from a scratch baseline with a reproducible regression. Using the same target again would hit the same scope check, and bypassing that check would test a different workflow. The live recorder-to-review-page journey remains unverified.
