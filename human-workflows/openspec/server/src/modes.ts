export const defineModes = ["interactive", "quick"] as const;
export type DefineMode = (typeof defineModes)[number];

const markerPattern = /\{\{([#/])\s*([^{}]*?)\s*\}\}/;

function sectionFor(line: string, marker: RegExpExecArray, open: DefineMode | undefined): DefineMode | undefined {
  const [literal, delimiter, mode] = marker;
  if (line.trim() !== literal || literal !== `{{${delimiter}${mode}}}`) {
    throw new Error(`mode marker ${literal} must be on its own line and use the exact marker syntax`);
  }
  if (mode !== "interactive" && mode !== "quick") {
    throw new Error(`unknown mode in marker ${literal}`);
  }
  if (delimiter === "/" && open === mode) {
    return undefined;
  }
  if (delimiter === "/") {
    throw new Error(`unexpected closing marker ${literal}; expected ${open ? `{{/${open}}}` : "an opening marker"}`);
  }
  if (open !== undefined) {
    throw new Error(`nested mode section ${literal} inside ${open}`);
  }
  return mode;
}

/** Validates all sections and returns shared text and the requested mode's text. */
export function textForMode(source: string, mode: DefineMode): string {
  if (!markerPattern.test(source)) {
    return source;
  }
  const lines: string[] = [];
  let open: DefineMode | undefined;
  for (const line of source.split(/\r?\n/)) {
    const marker = markerPattern.exec(line);
    if (marker) {
      open = sectionFor(line, marker, open);
    } else if (open === undefined || open === mode) {
      lines.push(line);
    }
  }
  if (open !== undefined) {
    throw new Error(`unclosed ${open} mode section`);
  }
  return lines.join("\n").replace(/\n(?:[^\S\n]*\n)+/g, "\n\n");
}
