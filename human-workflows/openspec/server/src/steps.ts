import { readFileSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";

import { parse } from "yaml";
import { z } from "zod";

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
}

export class WorkflowError extends Error {}

/** The placeholders a step prompt may use. Anything else in double braces is refused. */
const placeholderPattern = /\{\{[^{}]*\}\}/g;
const inlineFolders = new Map([["review", "reviews"], ["step", "steps"]]);
const inlinePattern = new RegExp(`^\\{\\{(${[...inlineFolders.keys()].join("|")}):([^/\\\\{}]+\\.md)\\}\\}$`);

function inlineFile(placeholder: string): { folder: string; file: string } | undefined {
  const [, prefix, file] = placeholder.match(inlinePattern) ?? [];
  const folder = inlineFolders.get(prefix ?? "");
  return folder === undefined || file === undefined ? undefined : { folder, file };
}

const required = (what: string) => z.string({ error: `needs ${what}` }).refine((value) => value.trim() !== "", { error: `needs ${what}` });

const promptSchema = required("a prompt").superRefine((prompt, context) => {
  const unknown = (prompt.match(placeholderPattern) ?? []).find((placeholder) => placeholder !== "{{change_name}}" && inlineFile(placeholder) === undefined);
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
    return workflow;
  } catch (error) {
    if (error instanceof WorkflowError) {
      throw new WorkflowError(`${path} ${error.message}`);
    }
    throw error;
  }
}

function loadInlineText(workflow: Workflow, pluginRoot: string): void {
  const prompts = [...workflow.steps.map((step) => step.prompt), workflow.sharedPrompts.everyStep ?? ""];
  const placeholders = new Set(prompts.flatMap((prompt) => prompt.match(placeholderPattern) ?? []));
  for (const placeholder of placeholders) {
    const inline = inlineFile(placeholder);
    if (!inline) {
      continue;
    }
    const { folder, file } = inline;
    try {
      const base = join(realpathSync(pluginRoot), folder);
      const path = realpathSync(join(base, file));
      if (dirname(path) !== base) {
        throw new WorkflowError(`file must be inside the ${folder} folder`);
      }
      workflow.inlineText.set(placeholder, readFileSync(path, "utf8"));
    } catch (error) {
      throw new WorkflowError(`cannot load ${placeholder}: ${(error as Error).message}`);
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

export function stepNumber(workflow: Workflow, step: StepId): number {
  return stepIds(workflow).indexOf(step) + 1;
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
  completed: StepId[];
  guidance?: string;
}

/** A step's own prompt, then the shared text that applies to it, with the placeholders filled. */
function stepBody(workflow: Workflow, step: StepId, changeName: string): string {
  const own = workflow.steps.find((candidate) => candidate.id === step);
  return [own?.prompt, workflow.sharedPrompts.everyStep]
    .filter((part): part is string => part !== undefined)
    .map((part) => part.trim())
    .join("\n\n")
    .replace(placeholderPattern, (placeholder) =>
      placeholder === "{{change_name}}" ? changeName : workflow.inlineText.get(placeholder) ?? placeholder,
    );
}

/**
 * The full text next_step returns for a step: a step prefix, the step prompt, and the instruction
 * to call next_step when the step is done.
 */
export function renderStep(input: RenderInput): string {
  const { workflow, changeName, step, mode } = input;
  const position = `(step ${stepNumber(workflow, step)} of ${workflow.steps.length})`;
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
        parts.push(
          `Completed steps: ${input.completed.join(", ")}. Their artifacts are under \`${changeDir}/\`.`,
        );
      }
      break;
  }

  parts.push("Before doing anything else, announce that you are starting this step.");
  parts.push(stepBody(workflow, step, changeName));
  if (input.guidance) {
    parts.push(input.guidance);
  }

  let completion =
    `When you or the user determine this step is complete, call the \`next_step\` tool with change_name "${changeName}". ` +
    "Make that call the final action of the step, and carry out the instructions it returns in this conversation. " +
    "Do not merely say that the step is complete.";
  if (!nextStepId(workflow, step)) {
    completion += " This is the last step: that call validates the change and commits its documents.";
  }
  parts.push(completion);
  return parts.join("\n\n");
}
