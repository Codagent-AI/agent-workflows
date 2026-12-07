import { z } from "zod";

import { openspecArtifactFor } from "./checks.js";
import { output, type RunOptions, run, runStatus, tail } from "./proc.js";
import type { StepId } from "./steps.js";

const guidanceSchema = z.object({
  context: z.string().nullish(),
  rules: z.array(z.string()).nullish(),
  planningHome: z.object({ root: z.string().nullish() }).nullish(),
  instruction: z.string().nullish(),
  template: z.string().nullish(),
});

type Guidance = z.infer<typeof guidanceSchema>;

export function parseGuidance(stdout: string): Guidance | undefined {
  try {
    const result = guidanceSchema.safeParse(JSON.parse(stdout));
    return result.success ? result.data : undefined;
  } catch {
    return undefined;
  }
}

const tags = ["project_context", "rules", "planning_root", "instruction", "template"] as const;
const closingTag = new RegExp(`</(?:openspec_guidance|${tags.join("|")})\\s*>`, "g");

function section(tag: (typeof tags)[number], text: string): string {
  return `<${tag}>\n${text.replace(closingTag, (match) => `&lt;${match.slice(1, -1)}&gt;`)}\n</${tag}>`;
}

export function renderGuidance(guidance: Guidance, command: string, artifactStep: boolean): string {
  const parts: string[] = [];
  if (guidance.context?.trim()) {
    parts.push(section("project_context", `Background for you. Do not copy it into the artifact.\n\n${guidance.context}`));
  }
  if (artifactStep) {
    parts.push(...artifactSections(guidance));
  }
  return parts.length > 0 ? [`<openspec_guidance command="${command}">`, ...parts, "</openspec_guidance>"].join("\n") : "";
}

function artifactSections({ rules, planningHome, instruction, template }: Guidance): string[] {
  const parts: string[] = [];
  if (rules && rules.length > 0) {
    const list = rules.map((rule) => `- ${rule}`).join("\n");
    parts.push(section("rules", `Constraints for you to follow. Do not copy them into the artifact.\n\n${list}`));
  }
  if (planningHome?.root?.trim()) {
    parts.push(section("planning_root", `The value of planningHome.root, which the instruction refers to: ${planningHome.root}`));
  }
  if (instruction !== undefined && instruction !== null) {
    parts.push(section("instruction", instruction));
  }
  if (template !== undefined && template !== null) {
    parts.push(section("template", template));
  }
  return parts;
}

export async function fetchGuidance(options: RunOptions, name: string, step: StepId): Promise<{ guidance: string } | { failure: string }> {
  const artifact = openspecArtifactFor(step);
  const args = ["instructions", artifact ?? "proposal", "--change", name, "--json"];
  const command = `openspec ${args.join(" ")}`;
  const result = await run("openspec", args, options);
  const guidance = result.code === 0 ? parseGuidance(result.stdout) : undefined;
  if (guidance && (!artifact || (guidance.instruction?.trim() && guidance.template?.trim()))) {
    return { guidance: renderGuidance(guidance, command, artifact !== undefined) };
  }
  return {
    failure: [
      `${command} failed to provide usable guidance (${runStatus(result)}).`,
      tail(output(result), 4000),
      "Nothing was lost. Make the same call again to continue.",
    ].filter(Boolean).join("\n"),
  };
}
