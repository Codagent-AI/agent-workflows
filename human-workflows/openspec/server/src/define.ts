import { existsSync } from "node:fs";
import { join } from "node:path";

import { detectLead } from "./acpx.js";
import { isValidChangeName, missingForSteps, nameRuleMessage, needsStrictValidation, specsDeclaration, validateStrict } from "./checks.js";
import { resolveCrosscheck } from "./config.js";
import { type Context, logEvent, repoRoot } from "./context.js";
import type { CrosscheckManager } from "./crosscheck.js";
import { finishDefine, type ToolText } from "./finish.js";
import { fetchGuidance } from "./guidance.js";
import type { DefineMode } from "./modes.js";
import { output, run, tail } from "./proc.js";
import {
  completedSteps,
  type DefineState,
  inProgressChanges,
  newState,
  readState,
  StateError,
  writeState,
} from "./state.js";
import { changeDirFor, firstStepId, nextStepId, type RenderInput, renderStep, type StepId, type Workflow } from "./steps.js";

export interface NextStepArgs {
  change_name?: string | undefined;
  start?: boolean | undefined;
  publish?: boolean | undefined;
  mode?: DefineMode | undefined;
}

function refuse(text: string): ToolText {
  return { text: `Refused: ${text}`, isError: true };
}

function switchMode(state: DefineState, step: StepId, mode: DefineMode): void {
  state.mode = mode;
  state.switched_at = mode === "quick" ? step : undefined;
}

/** next_step: start or resume a define, or complete the current step and return the next one. */
export async function nextStep(context: Context, calls: CrosscheckManager, args: NextStepArgs): Promise<ToolText> {
  const busy = calls.busyId();
  if (busy) {
    return refuse(`Crosscheck ${busy} is starting or running. Collect it with get_crosscheck, or stop it with cancel_crosscheck, before calling next_step.`);
  }
  if (calls.stepGate.held) {
    return refuse("another next_step call is still running. Wait for it to return.");
  }
  return calls.stepGate.hold(() => nextStepIn(context, calls, args));
}

async function nextStepIn(context: Context, calls: CrosscheckManager, args: NextStepArgs): Promise<ToolText> {
  let root: string;
  try {
    root = await repoRoot(context);
  } catch (error) {
    return refuse((error as Error).message);
  }
  const result = await stepIn(context, calls, root, args);
  logEvent(context, root, "next_step", {
    change_name: args.change_name,
    start: args.start === true,
    refused: result.isError === true,
    head: result.text.split("\n")[0],
  });
  return result;
}

/** The change to act on: the named one, or the only define in progress. A refusal when neither works. */
function resolveName(workflow: Workflow, root: string, args: NextStepArgs): string | ToolText {
  const name = args.change_name?.trim() ?? "";
  if (name !== "") {
    return isValidChangeName(name) ? name : refuse(nameRuleMessage(name));
  }
  if (args.start) {
    return refuse("start needs a change_name. Use the name the user gave, or name the change yourself from what it is about. Do not ask the user for one.");
  }
  const active = inProgressChanges(workflow, root);
  const only = active[0];
  if (active.length === 1 && only !== undefined) {
    return isValidChangeName(only) ? only : refuse(nameRuleMessage(only));
  }
  if (active.length === 0) {
    return refuse("no define is in progress in this repository. Start one with change_name and start: true.");
  }
  return refuse(`more than one define is in progress (${active.join(", ")}). Pass change_name.`);
}

/** The change's saved state, or a refusal when its state file cannot be read. */
function loadState(workflow: Workflow, root: string, name: string): { state: DefineState | undefined } | { refusal: ToolText } {
  try {
    return { state: readState(workflow, root, name) };
  } catch (error) {
    if (error instanceof StateError) {
      return { refusal: refuse(error.message) };
    }
    throw error;
  }
}

async function stepIn(context: Context, calls: CrosscheckManager, root: string, args: NextStepArgs): Promise<ToolText> {
  const name = resolveName(context.workflow, root, args);
  if (typeof name !== "string") {
    return name;
  }
  const loaded = loadState(context.workflow, root, name);
  if ("refusal" in loaded) {
    return loaded.refusal;
  }
  if (!args.start) {
    return completeStep(context, root, loaded.state, { name, publish: args.publish, mode: args.mode });
  }
  const unavailable = (await calls.openspec.refusal(root, context.env)) ?? (await calls.acpx.refusal(root, context.env));
  return unavailable ? refuse(unavailable) : startDefine(context, root, loaded.state, { name, mode: args.mode });
}

/** next_step with start: true. Checks the crosscheck config, then begins a new define or resumes one. */
async function startDefine(context: Context, root: string, state: DefineState | undefined, { name, mode }: { name: string; mode?: DefineMode | undefined }): Promise<ToolText> {
  const leadCli = detectLead(context.clientName(), context.env);
  // Check the crosscheck config before any step, so a missing one is set up before the proposal's review.
  const crosscheck = resolveCrosscheck(leadCli, context.env);
  if (typeof crosscheck === "string") {
    return refuse(crosscheck);
  }
  const lead = leadCli ?? "unknown";
  if (!state) {
    return createDefine(context, root, name, { lead, mode });
  }
  if (state.status === "complete" || state.current_step === null) {
    return refuse(`OpenSpec change "${name}" was already defined (completed ${state.completed_at}). There is nothing left to do.`);
  }
  return resumeDefine(context, root, state, { lead, mode });
}

async function createDefine(context: Context, root: string, name: string, start: { lead: string; mode?: DefineMode | undefined }): Promise<ToolText> {
  const absoluteDir = join(root, changeDirFor(name));
  if (existsSync(absoluteDir)) {
    return refuse(
      `OpenSpec change "${name}" already exists at ${absoluteDir}, and define-openspec-change did not start it. Choose another name.`,
    );
  }
  const created = await run("openspec", ["new", "change", name], { cwd: root, env: context.env });
  if (created.code !== 0 || !existsSync(absoluteDir)) {
    return refuse(`openspec new change ${name} failed: ${output(created)}`);
  }
  const at = context.now().toISOString();
  writeState(root, newState(context.workflow, name, { ...start, at }), at);
  const step = firstStepId(context.workflow);
  return stepWithGuidance(context, root, { changeName: name, step, mode: "new", defineMode: start.mode, completed: [] });
}

/** Records a resume and returns the step the define stopped at. The caller has checked it is not complete. */
async function resumeDefine(context: Context, root: string, state: DefineState, { lead, mode }: { lead: string; mode: DefineMode | undefined }): Promise<ToolText> {
  const step = state.current_step;
  if (step === null) {
    return refuse(`OpenSpec change "${state.change_name}" has no current step.`);
  }
  const handedOver = mode === "quick" && state.mode !== "quick";
  if (handedOver) {
    switchMode(state, step, mode);
  }
  const result = await stepWithGuidance(context, root, {
    changeName: state.change_name,
    step,
    mode: "resume",
    handedOver,
    defineMode: state.mode,
    switchedAt: state.switched_at,
    completed: completedSteps(context.workflow, state),
  });
  if (result.isError) {
    return result;
  }
  const at = context.now().toISOString();
  state.starts.push({ at, lead, mode: "resume", step });
  writeState(root, state, at);
  return result;
}

/** The refusal for next_step without start when the change has no saved state. */
function refuseNoState(root: string, name: string): ToolText {
  if (existsSync(join(root, changeDirFor(name)))) {
    return refuse(`OpenSpec change "${name}" was not started with define-openspec-change, so there is no step to complete.`);
  }
  return refuse(`no define is in progress for "${name}". Start it with change_name "${name}" and start: true.`);
}

/** next_step without start: checks the current step's artifact, then returns the next step or finishes. */
async function completeStep(
  context: Context,
  root: string,
  state: DefineState | undefined,
  { name, publish, mode }: { name: string; publish: boolean | undefined; mode: DefineMode | undefined },
): Promise<ToolText> {
  if (!state) {
    return refuseNoState(root, name);
  }
  const step = state.current_step;
  if (state.status === "complete" || step === null) {
    return {
      text: `OpenSpec change "${name}" is already defined (completed ${state.completed_at}). The define workflow is finished; do not call next_step again.`,
    };
  }
  const switchTo = mode === (state.mode ?? "interactive") ? undefined : mode;
  if (switchTo && step !== "proposal") {
    return switchTo === "quick"
      ? refuse(`To switch OpenSpec change "${name}" to quick mode, call next_step with change_name "${name}", start: true, and mode: "quick" before completing the step.`)
      : refuse("A quick define can switch to interactive only when its proposal completes.");
  }
  return checkAndAdvance(context, root, state, { step, publish, switchTo });
}

function stepSpecsDeclaration(root: string, state: DefineState, step: StepId, following: StepId | undefined) {
  return step === "specs" || (step === "proposal" && following === "specs")
    ? specsDeclaration(root, state.change_name, state.mode)
    : { skipSpecs: false };
}

async function checkAndAdvance(
  context: Context,
  root: string,
  state: DefineState,
  { step, publish, switchTo }: { step: StepId; publish: boolean | undefined; switchTo: DefineMode | undefined },
): Promise<ToolText> {
  let following = nextStepId(context.workflow, step);
  const declaration = stepSpecsDeclaration(root, state, step, following);
  if ("problem" in declaration) return refuse(declaration.problem);
  if (declaration.skipSpecs && switchTo === "interactive") return refuse("An interactive define needs at least one spec.");
  const skipCurrent = step === "specs" && declaration.skipSpecs;
  const refusal = skipCurrent ? undefined : await stepArtifactRefusal(context, root, state.change_name, step);
  if (refusal) {
    return refusal;
  }
  if (following === "specs" && declaration.skipSpecs) {
    following = nextStepId(context.workflow, following);
  }
  if (switchTo) switchMode(state, step, switchTo);
  return following ? advance(context, root, state, { from: step, to: following }) : finishDefine(context, root, state, publish);
}

async function stepArtifactRefusal(context: Context, root: string, name: string, step: StepId): Promise<ToolText | undefined> {
  const missing = await missingForSteps(root, name, [step], context.env);
  if (missing.length > 0) {
    return refuse(
      `step "${step}" of OpenSpec change "${name}" is not complete. Missing: ${missing.join("; ")}. Finish the step, then call next_step again.`,
    );
  }
  if (needsStrictValidation(step)) {
    const { result, command } = await validateStrict(root, name, context.env);
    if (result.code !== 0) {
      return refuse(`${command}:
${tail(output(result), 4000)}

Fix these issues, then call next_step again.`);
    }
  }
}

async function advance(context: Context, root: string, state: DefineState, move: { from: StepId; to: StepId }): Promise<ToolText> {
  const result = await stepWithGuidance(context, root, {
    changeName: state.change_name,
    step: move.to,
    mode: "continue",
    defineMode: state.mode,
    switchedAt: state.switched_at,
    completed: [],
  });
  if (result.isError) {
    return result;
  }
  const at = context.now().toISOString();
  state.steps[move.from] = { started_at: state.steps[move.from]?.started_at ?? at, completed_at: at };
  state.steps[move.to] = { started_at: at };
  state.current_step = move.to;
  writeState(root, state, at);
  return result;
}

async function stepWithGuidance(context: Context, root: string, input: Omit<RenderInput, "workflow" | "guidance">): Promise<ToolText> {
  const result = await fetchGuidance({ cwd: root, env: context.env }, input.changeName, input.step);
  if ("failure" in result) {
    return refuse(result.failure);
  }
  return { text: renderStep({ ...input, workflow: context.workflow, guidance: result.guidance }) };
}
