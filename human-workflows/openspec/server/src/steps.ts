import { existsSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";

import { parse } from "yaml";
import { z } from "zod";

import { type DefineMode, defineModes, textForMode } from "./modes.js";
import { check } from "./schema.js";

export type StepId = string;

export interface WorkflowStep {
  id: StepId;
  prompt: string;
}

/** Text written once in the workflow file and added after a step's own prompt. */
export interface SharedPrompts {
  /** Added after every step's prompt. */
  everyStep?: string | undefined;
}

export interface Workflow {
  name: string;
  description: string;
  sharedPrompts: SharedPrompts;
  steps: WorkflowStep[];
  inlineText: Map<string, string>;
  /** The text of `steps/<id>.md`, for each step that has one. */
  stepFiles: Map<StepId, string>;
}

export class WorkflowError extends Error {}

/** The placeholders a step prompt may use. Anything else in double braces is refused. */
const placeholderPattern = /\{\{[^{}]*\}\}/g;
const inlinePattern = /^\{\{review:([^/\\{}]+\.md)\}\}$/;
const STEPS_FOLDER = "steps";

function inlineFile(placeholder: string): string | undefined {
  return placeholder.match(inlinePattern)?.[1];
}

const required = (what: string) => z.string({ error: `needs ${what}` }).refine((value) => value.trim() !== "", { error: `needs ${what}` });

function promptPlaceholders(prompt: string): string[] {
  return defineModes.flatMap((mode) => textForMode(prompt, mode).match(placeholderPattern) ?? []);
}

const promptSchema = required("a prompt").superRefine((prompt, context) => {
  let placeholders: string[];
  try {
    placeholders = promptPlaceholders(prompt);
  } catch (error) {
    context.addIssue({ code: "custom", message: (error as Error).message });
    return;
  }
  const unknown = placeholders.find((placeholder) => placeholder !== "{{change_name}}" && inlineFile(placeholder) === undefined);
  if (unknown !== undefined) {
    context.addIssue({ code: "custom", message: `has an unknown placeholder ${unknown}` });
  }
});

const stepSchema = z
  .object(
    {
      id: required("an id"),
      prompt: promptSchema,
    },
    { error: "must be a mapping with an id and a prompt" },
  );

const sharedPromptsSchema = z
  .strictObject(
    { every_step: promptSchema.optional() },
    {
      error: (issue) =>
        issue.code === "unrecognized_keys"
          ? `has an unknown key ${issue.keys.join(", ")}. Only every_step is supported`
          : "must be a mapping with every_step",
    },
  )
  .transform((shared): SharedPrompts => ({ everyStep: shared.every_step }));

const workflowSchema = z
  .object(
    {
      name: required("a name"),
      description: required("a description"),
      shared_prompts: sharedPromptsSchema.optional(),
      steps: z.array(stepSchema, { error: "needs at least one step" }).min(1, "needs at least one step"),
    },
    { error: "must be a mapping with name, description, and steps" },
  )
  .superRefine((workflow, context) => {
    const seen = new Set<string>();
    for (const [index, step] of workflow.steps.entries()) {
      if (seen.has(step.id)) {
        context.addIssue({ code: "custom", message: `step id "${step.id}" is used twice`, path: ["steps", index, "id"] });
      }
      seen.add(step.id);
    }
  })
  .transform(
    (workflow): Workflow => ({
      name: workflow.name.trim(),
      description: workflow.description.trim(),
      sharedPrompts: workflow.shared_prompts ?? {},
      steps: workflow.steps,
      inlineText: new Map(),
      stepFiles: new Map(),
    }),
  );

/** Checks the shape of a workflow.yaml text and returns it. Throws WorkflowError when it is malformed. */
export function parseWorkflow(source: string): Workflow {
  let raw: unknown;
  try {
    raw = parse(source);
  } catch (error) {
    throw new WorkflowError(`is not valid YAML: ${(error as Error).message}`);
  }
  const checked = check(workflowSchema, raw);
  if ("problem" in checked) {
    throw new WorkflowError(`is not a valid workflow: ${checked.problem}`);
  }
  return checked.value;
}

/** Reads `workflow.yaml` from the plugin folder. The message says what is wrong with it. */
export function loadWorkflow(pluginRoot: string): Workflow {
  const path = join(pluginRoot, "workflow.yaml");
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch (error) {
    throw new WorkflowError(`Cannot read ${path}: ${(error as Error).message}`);
  }
  try {
    const workflow = parseWorkflow(text);
    loadInlineText(workflow, pluginRoot);
    loadStepFiles(workflow, pluginRoot);
    return workflow;
  } catch (error) {
    if (error instanceof WorkflowError) {
      throw new WorkflowError(`${path} ${error.message}`);
    }
    throw error;
  }
}

/** Reads a file from a folder of the plugin, refusing one that resolves outside that folder. */
function readPluginFile(pluginRoot: string, folder: string, file: string): string {
  const base = join(realpathSync(pluginRoot), folder);
  const path = realpathSync(join(base, file));
  if (dirname(path) !== base) {
    throw new WorkflowError(`file must be inside the ${folder} folder`);
  }
  return readFileSync(path, "utf8");
}

function loadInlineText(workflow: Workflow, pluginRoot: string): void {
  const prompts = [...workflow.steps.map((step) => step.prompt), workflow.sharedPrompts.everyStep ?? ""];
  const placeholders = new Set(prompts.flatMap(promptPlaceholders));
  for (const placeholder of placeholders) {
    const file = inlineFile(placeholder);
    if (file === undefined) {
      continue;
    }
    try {
      workflow.inlineText.set(placeholder, readPluginFile(pluginRoot, "reviews", file));
    } catch (error) {
      throw new WorkflowError(`cannot load ${placeholder}: ${(error as Error).message}`);
    }
  }
}

/**
 * Loads `steps/<id>.md` for each step that has one. A file there that names no step is refused;
 * hidden files, such as `.DS_Store`, are skipped.
 */
function loadStepFiles(workflow: Workflow, pluginRoot: string): void {
  const folder = join(pluginRoot, STEPS_FOLDER);
  const files = (existsSync(folder) ? readdirSync(folder) : []).filter((file) => !file.startsWith("."));
  const ids = new Set(stepIds(workflow));
  const stepOf = (file: string) => file.slice(0, -".md".length);
  const stray = files.find((file) => !(file.endsWith(".md") && ids.has(stepOf(file))));
  if (stray !== undefined) {
    throw new WorkflowError(`has ${STEPS_FOLDER}/${stray}, which is not named after a step`);
  }
  for (const file of files) {
    try {
      const text = readPluginFile(pluginRoot, STEPS_FOLDER, file);
      textForMode(text, "interactive");
      workflow.stepFiles.set(stepOf(file), text);
    } catch (error) {
      throw new WorkflowError(`cannot load ${STEPS_FOLDER}/${file}: ${(error as Error).message}`);
    }
  }
}

export function stepIds(workflow: Workflow): StepId[] {
  return workflow.steps.map((step) => step.id);
}

export function firstStepId(workflow: Workflow): StepId {
  return workflow.steps[0]?.id ?? "";
}

export function lastStepId(workflow: Workflow): StepId {
  return workflow.steps[workflow.steps.length - 1]?.id ?? "";
}

export function nextStepId(workflow: Workflow, step: StepId): StepId | undefined {
  return workflow.steps[stepIds(workflow).indexOf(step) + 1]?.id;
}

export function changeDirFor(changeName: string): string {
  return `openspec/changes/${changeName}`;
}

export type StepMode = "new" | "continue" | "resume";

export interface RenderInput {
  workflow: Workflow;
  changeName: string;
  step: StepId;
  mode: StepMode;
  defineMode?: DefineMode | undefined;
  handedOver?: boolean;
  switchedAt?: StepId | undefined;
  completed: StepId[];
  guidance?: string;
}

/**
 * A step's own prompt, its step file, then the shared text that applies to it. Placeholders are filled
 * in the prompt and the shared text, not in the step file.
 */
function stepBody(workflow: Workflow, step: StepId, changeName: string, defineMode: DefineMode): string {
  const fill = (text: string) =>
    textForMode(text, defineMode).trim().replace(placeholderPattern, (placeholder) =>
      placeholder === "{{change_name}}" ? changeName : workflow.inlineText.get(placeholder) ?? placeholder,
    );
  const own = workflow.steps.find((candidate) => candidate.id === step);
  const stepFile = workflow.stepFiles.get(step);
  return [
    own === undefined ? undefined : fill(own.prompt),
    stepFile === undefined ? undefined : `Follow this process:\n\n<step_file>\n${textForMode(stepFile, defineMode).trim()}\n</step_file>`,
    workflow.sharedPrompts.everyStep === undefined ? undefined : fill(workflow.sharedPrompts.everyStep),
  ]
    .filter((part): part is string => part !== undefined)
    .join("\n\n");
}

function switchNote(step: StepId, mode: StepMode, handedOver: boolean | undefined): string {
  const decisions = `This define switched from interactive to quick mode during "${step}". Keep what the person approved or decided in earlier steps and in "${step}" before the switch. If you cannot tell who made a decision in "${step}", treat it as the person's. If a decision makes the change impossible, stop and ask. Otherwise decline findings that would reverse those decisions and give the reasons in the summary. Keep approved live tests and their run allowances in the plan.`;
  const reuse = "If a crosscheck already finished for this step with at least one successful reviewer and its findings are available, use those findings in place of the crosscheck called for below. If this step has no finished crosscheck, no reviewer succeeded on this step, or its findings are unavailable, follow the step's crosscheck instructions.";
  const announce = "If you will not ask for proposal confirmation, say once which remaining documents you will write and review, then proceed without waiting. Skip this announcement only if the message that led to this handover already explained the remaining work and whether implementation will launch. An earlier offer the person did not choose does not count. Check locally for a commit, an origin remote, and a callable implement-on-archon skill. If all are available, say you will commit on a new branch and launch on Archon, which opens a pull request. Otherwise give the reason and say you will commit locally without launching implementation.";
  return [decisions, mode === "resume" && reuse, handedOver && announce].filter(Boolean).join("\n\n");
}

/**
 * The full text next_step returns for a step: a step prefix, the step prompt, and the instruction
 * to call next_step when the step is done.
 */
export function renderStep(input: RenderInput): string {
  const { workflow, changeName, step, mode, defineMode = "interactive" } = input;
  const number = stepIds(workflow).indexOf(step) + 1;
  const position = `(step ${number} of ${workflow.steps.length})`;
  const changeDir = changeDirFor(changeName);
  const parts: string[] = [];

  switch (mode) {
    case "new":
      parts.push(`Created OpenSpec change "${changeName}" at \`${changeDir}/\`.`);
      parts.push(`You are running in the "${workflow.name}" workflow: ${workflow.description}`);
      parts.push(`The current step is "${step}" ${position}.`);
      break;
    case "continue":
      parts.push(`Continuing to step "${step}" ${position}.`);
      break;
    case "resume":
      parts.push(`You are running in the "${workflow.name}" workflow: ${workflow.description}`);
      parts.push(`Resuming step: "${step}" ${position}. If you already started on this step, resume from where you left off.`);
      if (input.completed.length > 0) {
        parts.push(`Completed steps: ${input.completed.join(", ")}. Their artifacts are under \`${changeDir}/\`.`);
      }
      break;
  }

  parts.push(`Define mode: ${defineMode}.`);
  parts.push("Before doing anything else, announce that you are starting this step.");
  if (input.switchedAt !== undefined) {
    parts.push(switchNote(input.switchedAt, mode, input.handedOver));
  }
  parts.push(stepBody(workflow, step, changeName, defineMode));
  if (input.guidance) {
    parts.push(input.guidance);
  }

  const call = `When this step is complete, call the \`next_step\` tool with change_name "${changeName}".`;
  const completion = nextStepId(workflow, step)
    ? "Make that call the final action of the step, and carry out the instructions it returns in this conversation. Do not merely say that the step is complete."
    : "This is the last step. The call validates the change and commits its documents. Pass publish: false if the step calls for skipping publication. Then carry out the rest of the step in this conversation.";
  parts.push(`${call} ${completion}`);
  return parts.join("\n\n");
}
