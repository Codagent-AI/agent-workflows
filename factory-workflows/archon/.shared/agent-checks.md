# Checks that run an agent

Start a session only when the plan asks for or authorizes one, or the person requests it.
A session uses a live run only if it changes an outside system. Follow the plan's limits.
If the plan's limits prevent a valid session, report the check as not made.

Before starting, confirm any planted fault in the throwaway copy with the one check that
should fail. Adjust the fault if the check passes. This is setup. Name the skill or instructions
when the check is whether the agent follows something a user would ask for by name. Use a
plain request when the agent must find or choose instructions, or when they apply automatically.
Give the agent its usual tools, with no added hints or limits, and let it edit a throwaway copy.

Start a fresh session with the request and ordinary project context, without your conversation,
findings or expectations. Use a built-in launcher only if it starts clean and leaves a full
readable record. Otherwise use the agent's CLI to record every message, command and output.
For skill selection, stop it
from outside at its first choice or when it starts work without a skill. For other checks,
you may stop it from outside once the behavior has shown.

Keep every turn and attempt in `$ARTIFACTS_DIR/evidence/`. A later record never overwrites an
earlier one. Name each record for the step, round where applicable, check and attempt. Use safe
inputs and cite each retained record. Delete records exposing private data and report the discard
by safe attempt identifier and reason. Do not cite the deleted path or count the record as evidence.

Read the deciding passages in full and judge from the session's own record. To confirm skill
access, check that the record shows the copy under test was offered to the agent or picked and
loaded. If another copy could have the same name, look for a path or description that identifies
the tested copy. Without proof of access, the check is inconclusive. If an otherwise valid check
shows the agent passed over the skill it should have chosen, report a defect. A closing summary
alone cannot decide the result. Missing agent-produced evidence is a finding only if the instructions
required it. Report anything you added, removed or changed, even if it could not affect the result.

A session is inconclusive if it inherited your context, lacks evidence that shows what
happened, gave away the answer, omitted instructions it needed to name, used a fault that did
not show, or introduced a difference that could decide the result. It is also inconclusive if
you cannot confirm the agent had access to what was being checked. Look for the full record
first. If it cannot settle the check, correct the method and repeat once before the step ends,
within the plan's limits. Never make a third attempt in the same step. A later round or step
that makes the check again starts its own count.
If it is still inconclusive or no repeat is allowed, report it as not made and explain what was
wrong with each attempt. A valid check that shows the product misbehaving is a finding and
must not be repeated to get a different result.

Following the instructions yourself shows they can be followed. It cannot show that an
agent would find or choose them.
