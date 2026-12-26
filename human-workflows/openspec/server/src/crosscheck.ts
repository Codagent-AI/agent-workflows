import { statSync } from "node:fs";
import { isAbsolute, join, resolve as resolvePath } from "node:path";

import { type Cli, detectLead } from "./acpx.js";
import { type Crosscheck, errorText, reviewerEffortApplied, settledStatus, snapshotOf } from "./call.js";
import { newCrosscheckId, reserveLogDir } from "./callchild.js";
import { isValidChangeName } from "./checks.js";
import { type ReviewerChoice, resolveCrosscheck } from "./config.js";
import { type Context, logEvent, RepoError, repoRoot } from "./context.js";
import type { ToolText } from "./finish.js";
import { Gate } from "./gate.js";
import { Reviewer } from "./reviewer.js";
import { readState, StateError, writeState } from "./state.js";
import type { StepId } from "./steps.js";
import { checkFolderTrust } from "./trust.js";
import { compareTrees, snapshotTree, type TreeSnapshot } from "./worktree.js";
import { ACPX_REQUIREMENT, OPENSPEC_REQUIREMENT, VersionCheck } from "./version.js";

/** The folder a review is asked to run in, resolved against the session folder. A refusal comes back as text. */
function chosenFolder(session: string | null, folder: string | undefined, changeName: string | undefined): string | ToolText | null {
  if (folder === undefined) {
    return session;
  }
  if (changeName !== undefined) {
    return errorText("invalid_request", "folder and change_name cannot be used together: a define belongs to the session's project.");
  }
  if (session === null && !isAbsolute(folder)) {
    return errorText("session_folder_unavailable", "A relative folder needs the session's working folder. Give an absolute path.");
  }
  const path = resolvePath(session ?? "/", folder);
  try {
    if (statSync(path).isDirectory()) {
      return path;
    }
  } catch {
    // Falls through to the refusal below.
  }
  return errorText("folder_not_found", `The folder ${JSON.stringify(path)} does not exist or is not a folder.`);
}

export const MAX_CALL_MS = 60 * 60 * 1000;
const SHUTDOWN_GRACE_MS = 3_000;

interface Owner {
  name: string;
  step: StepId;
  createdAt: string;
}

interface FoundFolder {
  root: string;
  owner?: Owner | undefined;
}

interface StartPlan extends FoundFolder {
  choices: ReviewerChoice[];
  lead: Cli | undefined;
}

function findOwner(context: Context, root: string, name: string): Owner | undefined {
  if (isValidChangeName(name)) {
    const state = readState(context.workflow, root, name);
    if (state?.status === "in_progress" && state.current_step !== null) {
      return { name, step: state.current_step, createdAt: state.created_at };
    }
  }
  return undefined;
}

function record(context: Context, plan: StartPlan, call: Crosscheck): void {
  if (!(plan.owner && call.endedAt && call.tree)) {
    return;
  }
  const { name, step, createdAt } = plan.owner;
  try {
    const state = readState(context.workflow, plan.root, name);
    if (!state) {
      throw new StateError(`Define "${name}" no longer has a state file.`);
    }
    if (state.created_at !== createdAt) {
      throw new StateError(`Define "${name}" was replaced while this crosscheck was running.`);
    }
    state.crosschecks.push({
      crosscheck_id: call.id,
      step,
      status: call.status,
      working_tree: call.tree.working_tree,
      started_at: call.startedAt.toISOString(),
      ended_at: call.endedAt.toISOString(),
      reviewers: call.reviewers.map(({ entry, outcome }) => ({
        ...entry,
        effort_applied: reviewerEffortApplied({ entry, outcome }),
        status: outcome?.status ?? "failed",
        ...(outcome?.status === "failed" ? { code: outcome.code } : {}),
      })),
    });
    writeState(plan.root, state, context.now().toISOString());
  } catch (error) {
    logEvent(context, plan.root, "crosscheck_record_failed", { crosscheck_id: call.id, error: String(error) });
  }
}

export class CrosscheckManager {
  private readonly calls = new Map<string, Crosscheck>();
  private active?: Crosscheck;
  private startingId: string | undefined;
  private shuttingDown = false;
  readonly stepGate = new Gate();
  readonly acpx = new VersionCheck(ACPX_REQUIREMENT);
  readonly openspec = new VersionCheck(OPENSPEC_REQUIREMENT);

  constructor(private readonly context: Context) {}

  busyId(): string | undefined {
    return this.startingId ?? this.running()?.id;
  }

  private running(): Crosscheck | undefined {
    return this.active?.status === "running" ? this.active : undefined;
  }

  private startRefusal(prompt: string): ToolText | undefined {
    if (prompt.trim() === "") {
      return errorText("invalid_request", "prompt is required.");
    }
    const busy = this.busyId();
    if (busy) {
      return errorText("crosscheck_in_progress", `Crosscheck ${busy} is starting or running.`, { crosscheck_id: busy });
    }
    if (this.stepGate.held) {
      return errorText("step_in_progress", "next_step is still running. Call crosscheck again after it returns.");
    }
    return this.shuttingDown ? errorText("server_shutting_down", "The server is shutting down.") : undefined;
  }

  async start(prompt: string, cwd: string | null = this.context.cwd, changeName?: string, folder?: string): Promise<ToolText> {
    const refusal = this.startRefusal(prompt);
    if (refusal) {
      return refusal;
    }
    this.startingId = newCrosscheckId();
    try {
      const where = chosenFolder(cwd, folder, changeName);
      if (typeof where === "object" && where !== null) {
        return where;
      }
      const plan = await this.planStart(where, changeName);
      if ("text" in plan) {
        return plan;
      }
      const reserved = reserveLogDir(this.context, plan.root, this.startingId);
      this.startingId = reserved.id;
      const before = await snapshotTree({ cwd: plan.root, env: this.context.env });
      if (this.shuttingDown) {
        return errorText("server_shutting_down", "The server is shutting down.");
      }
      // The snapshot can take a while, and trust may have been revoked meanwhile.
      const revoked = this.untrusted(plan.root, plan.lead);
      if (revoked) {
        return revoked;
      }
      return this.wait(this.launch(plan, reserved, prompt, before));
    } finally {
      this.startingId = undefined;
    }
  }

  private async planStart(cwd: string | null, changeName?: string): Promise<StartPlan | ToolText> {
    const lead = detectLead(this.context.clientName(), this.context.env);
    if (cwd === null) {
      return errorText("session_folder_unavailable", "Crosscheck needs the session's working folder.");
    }
    const found = await this.resolveFolder(cwd, changeName);
    if ("text" in found) {
      return found;
    }
    // Trust comes first: nothing, not even the acpx version probe, runs in a folder the CLI does not trust.
    const refusal = this.untrusted(found.root, lead);
    if (refusal) {
      return refusal;
    }
    const unavailable = await this.acpx.refusal(found.root, this.context.env);
    if (unavailable) {
      return errorText("crosscheck_not_configured", unavailable);
    }
    const choices = resolveCrosscheck(lead, this.context.env);
    return typeof choices === "string" ? errorText("crosscheck_not_configured", choices) : { ...found, choices, lead };
  }

  private untrusted(root: string, lead: Cli | undefined): ToolText | undefined {
    const trust = checkFolderTrust(root, lead, this.context.env);
    return trust.trusted ? undefined : errorText(trust.code, trust.message);
  }

  private async resolveFolder(cwd: string, changeName?: string): Promise<FoundFolder | ToolText> {
    try {
      const root = await repoRoot({ ...this.context, cwd });
      if (changeName === undefined) {
        return { root };
      }
      const owner = findOwner(this.context, root, changeName.trim());
      if (owner) {
        return { root, owner };
      }
    } catch (error) {
      if (!(error instanceof RepoError || error instanceof StateError)) {
        throw error;
      }
      if (changeName === undefined) {
        return { root: cwd };
      }
      return errorText("define_not_in_progress", error.message);
    }
    return errorText("define_not_in_progress", `No define in progress named ${JSON.stringify(changeName)}.`);
  }

  private launch(
    plan: StartPlan,
    { id, dir }: { id: string; dir: string },
    prompt: string,
    before: TreeSnapshot | undefined,
  ): Crosscheck {
    const startedAt = this.context.now();
    const reviewers = plan.choices.map(({ entry, executable }, index) =>
      new Reviewer(entry, join(dir, `${index + 1}-${entry.cli}`), this.context, { root: plan.root, prompt, executable }),
    );
    const call: Crosscheck = { id, startedAt, status: "running", reviewers, done: Promise.resolve() };
    this.active = call;
    this.calls.set(id, call);
    logEvent(this.context, plan.root, "crosscheck_start", { crosscheck_id: id, change_name: plan.owner?.name });
    const limit = setTimeout(() => {
      for (const reviewer of reviewers) {
        reviewer.stop("timeout");
      }
    }, this.context.maxCallMs ?? MAX_CALL_MS);
    call.done = Promise.all(reviewers.map((reviewer) => reviewer.done)).then(() => {
      clearTimeout(limit);
      return this.settle(plan, call, before);
    });
    return call;
  }

  private async settle(plan: StartPlan, call: Crosscheck, before: TreeSnapshot | undefined): Promise<void> {
    call.endedAt = this.context.now();
    const options = { cwd: plan.root, env: this.context.env };
    call.tree = await compareTrees(before, await snapshotTree(options), options);
    call.status = settledStatus(call.reviewers);
    record(this.context, plan, call);
    logEvent(this.context, plan.root, "crosscheck_end", { crosscheck_id: call.id, status: call.status, working_tree: call.tree.working_tree });
  }

  async get(id: string): Promise<ToolText> {
    const call = this.calls.get(id.trim());
    return call ? this.wait(call) : unknown(id);
  }

  async cancel(id: string): Promise<ToolText> {
    const call = this.calls.get(id.trim());
    if (!call) {
      return unknown(id);
    }
    this.stop(call);
    return this.wait(call);
  }

  private stop(call: Crosscheck, grace?: number): void {
    if (call.status === "running") {
      for (const reviewer of call.reviewers) {
        reviewer.stop("canceled", grace);
      }
    }
  }

  async killAll(grace = SHUTDOWN_GRACE_MS): Promise<void> {
    this.shuttingDown = true;
    const call = this.running();
    if (call) {
      this.stop(call, grace);
      await call.done;
    }
  }

  private async wait(call: Crosscheck): Promise<ToolText> {
    if (call.status === "running") {
      let timer: NodeJS.Timeout | undefined;
      try {
        await Promise.race([call.done, new Promise((resolve) => (timer = setTimeout(resolve, this.context.waitMs)))]);
      } finally {
        clearTimeout(timer);
      }
    }
    return snapshotOf(call, this.context.now());
  }
}

function unknown(id: string): ToolText {
  return errorText("unknown_crosscheck", `No crosscheck with id ${JSON.stringify(id)} was started by this server.`);
}
