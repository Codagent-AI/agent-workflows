import { onPath, SETUP_HINT } from "./config.js";
import { output, type RunResult, run, runStatus, tail } from "./proc.js";

type Version = readonly [number, number, number];

export function supportedVersion(versionText: string, minimum: Version): boolean {
  const match = versionText.trim().match(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-[\w.-]+)?(?:\+[\w.-]+)?$/);
  if (!match) {
    return false;
  }
  const [, major, minor, patch, prerelease] = match;
  const difference = Number(major) - minimum[0] || Number(minor) - minimum[1] || Number(patch) - minimum[2];
  return difference > 0 || (difference === 0 && prerelease === undefined);
}

interface VersionRequirement {
  command: string;
  minimum: Version;
  requirement: string;
  hint: string;
  reportStderr?: boolean;
}

export const ACPX_REQUIREMENT: VersionRequirement = {
  command: "acpx",
  minimum: [0, 23, 0],
  requirement: "Crosscheck requires acpx 0.23 or later on PATH.",
  hint: SETUP_HINT,
};

export const OPENSPEC_REQUIREMENT: VersionRequirement = {
  command: "openspec",
  minimum: [1, 17, 0],
  reportStderr: true,
  requirement: "define-openspec-change requires OpenSpec 1.17 or later on PATH.",
  hint: "Install or upgrade it with `npm install -g @fission-ai/openspec@latest`.",
};

export function probeRefusal(result: RunResult, config: VersionRequirement): string | undefined {
  const { command, minimum, requirement, hint } = config;
  if (result.code === 0) {
    if (supportedVersion(result.stdout, minimum)) {
      return undefined;
    }
    const version = tail(result.stdout);
    const detail = version ? `Detected ${command} version: ${version}.` : `${command} --version returned no version.`;
    const stderr = config.reportStderr ? tail(result.stderr) : "";
    return [requirement, detail, stderr, hint].filter(Boolean).join(" ");
  }
  return [requirement, `${command} --version failed (${runStatus(result)}).`, tail(output(result)), hint]
    .filter(Boolean)
    .join(" ");
}

export class VersionCheck {
  private usable = false;

  constructor(private readonly config: VersionRequirement) {}

  async refusal(cwd: string, env: NodeJS.ProcessEnv): Promise<string | undefined> {
    if (this.usable) {
      return undefined;
    }
    const { command, requirement, hint } = this.config;
    if (!onPath(command, env)) {
      return `${requirement} ${hint}`;
    }
    const result = await run(command, ["--version"], { cwd, env, timeoutMs: 5_000 });
    const refusal = probeRefusal(result, this.config);
    this.usable = refusal === undefined;
    return refusal;
  }
}
