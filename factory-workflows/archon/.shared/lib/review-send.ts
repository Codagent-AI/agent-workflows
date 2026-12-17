export async function sendReview(input: {
  address: string; run: string; round: number; answer: unknown; fetch: (url: string, options?: RequestInit) => Promise<Response>;
}) {
  const page = new URL(input.address);
  const run = /^\/api\/artifacts\/([^/]+)\//.exec(page.pathname)?.[1];
  const text = JSON.stringify(input.answer);
  const quote = (value: string) => `'${value.replaceAll("'", "'\\''")}'`;
  let occurrence = '';
  const fallback = () => {
    const runId = input.run || decodeURIComponent(run ?? '');
    const id = quote(runId);
    const lookup = `$(archon workflow get ${id} --json | jq -er '.metadata.wait.pauseId')`;
    const ref = occurrence ? quote(`${runId}:${occurrence}`) : `${id}:"${lookup}"`;
    return { kind: 'copy' as const, text, command: `archon workflow answer --ref ${ref} --text ${quote(text)}` };
  };
  const stale = { kind: 'stale' as const };
  if (!(run && ['http:', 'https:'].includes(page.protocol))) return fallback();
  const { fetch } = input;
  try {
    const response = await fetch(`${page.origin}/api/runs/${run}/attention`, { credentials: 'omit' });
    if (response.status === 404) return stale;
    if (!response.ok) return fallback();
    const { item } = await response.json() as { item?: { run?: { id?: string; occurrence?: string }; message?: string } | null };
    const held = item?.run;
    if (!held?.occurrence || held.id !== decodeURIComponent(run) || !item || !item.message?.startsWith(`Review round ${input.round}:`)) return stale;
    occurrence = held.occurrence;
    const sent = await fetch(`${page.origin}/api/workflows/runs/${run}/answer`, {
      method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ occurrence, text }),
    });
    if (sent.status === 409) return stale;
    if (!sent.ok) return fallback();
    const result = await sent.json().catch(() => ({})) as { message?: string };
    return { kind: 'sent' as const, message: result.message ?? '' };
  } catch {
    return fallback();
  }
}

export function missingAnswers(rows: { required: boolean; option: string; other: string }[]): number {
  return rows.filter(row => (row.required && !row.option) || (row.option === 'other' && !row.other.trim())).length;
}

export function initialChoice(tier: string, recommended: string, answered: boolean, prior?: string): string {
  if (answered) return prior ?? '';
  return tier === 'yellow' ? recommended : '';
}

interface ExtraChoice { item: string; question: number; option: string; note: string }

export function collectReview(input: {
  action: 'feedback' | 'merge'; round: number; head: string;
  rows: { item: string; question: number; required: boolean; option: string; other: string; note: string; options?: { id: string; label: string; detail?: string }[] }[];
  screenshots: { file: string; round: number }[]; commands?: { file: string; round: number }[]; comments: ReadonlyMap<string, string>;
  note?: string;
  extra?: ExtraChoice[]; filing?: ExtraChoice[];
}) {
  const answer = { action: input.action, round: input.round, head: input.head };
  const filing = input.filing ?? [];
  if (input.action === 'merge') return filing.length > 0 ? { ...answer, answers: filing } : answer;
  const comments = (entries: { file: string; round: number }[]) =>
    [...new Map(entries.map(entry => [entry.file, entry])).values()].flatMap(({ file, round }) => {
      const comment = input.comments.get(file);
      return comment?.trim() ? [{ file, round, comment }] : [];
    });
  const note = input.note?.trim() ? [{ item: 'note', question: 0, option: '', other: '', note: input.note }] : [];
  // The chosen option's label and wording go with its ID, so the next round reads what the option promised.
  const wording = (options: { id: string; label: string; detail?: string }[] = [], id = '') => {
    const chosen = options.find(option => option.id === id);
    return chosen ? { label: chosen.label, detail: chosen.detail ?? '' } : {};
  };
  return { ...answer, answers: [...input.rows.map(({ required, options, ...choice }) => ({ ...choice, ...wording(options, choice.option) })), ...input.extra ?? [], ...filing, ...note],
    screenshotComments: comments(input.screenshots),
    commandComments: comments(input.commands ?? []).map(({ file, round, comment }) => ({ ref: file, round, comment })) };
}

// A line with JSON wider than this is shown indented, since the excerpt box can't show it whole.
const excerptWidth = 100;

// The JSON without the spacing outside its strings, and with escaped non-ASCII characters written out.
function compact(json: string): string {
  let out = '';
  let quoted = false;
  let escaped = false;
  for (const char of json) {
    if (quoted) {
      quoted = escaped || char !== '"';
      escaped = !escaped && char === '\\';
    } else if (/\s/.test(char)) continue;
    else quoted = char === '"';
    out += char;
  }
  return out.replace(/(?<!\\)\\u([0-9a-f]{4})/gi, (written, code: string) => (Number.parseInt(code, 16) < 0x80 ? written : String.fromCharCode(Number.parseInt(code, 16))));
}

// The line's JSON: from its first bracket to the end, after any indent and a plain label shorter than it.
function lineJson(line: string): { head: string; value: object } | undefined {
  const index = line.search(/[{[]/);
  const label = line.slice(0, index).trim();
  if (index < 0 || label.includes('"') || label.length >= line.length - index || !/[}\]]\s*$/.test(line)) return undefined;
  try {
    const value: unknown = JSON.parse(line.slice(index));
    // Only spacing may change: JSON that doesn't convert back to what was printed is shown as printed.
    return value && typeof value === 'object' && JSON.stringify(value) === compact(line.slice(index)) ? { head: line.slice(0, index), value } : undefined;
  } catch {
    return undefined;
  }
}

export function displayExcerpt(excerpt: string): string {
  return excerpt.split('\n').map(line => {
    const json = line.length > excerptWidth ? lineJson(line) : undefined;
    if (!json) return line;
    const indent = /^\s*/.exec(line)?.[0] ?? '';
    return json.head + JSON.stringify(json.value, null, 2).replaceAll('\n', `\n${indent}`);
  }).join('\n');
}

export function sizeTotals(rows: { files: number; added: number; modified: number; removed: number }[]) {
  return rows.reduce((sum, row) => ({
    files: sum.files + row.files, added: sum.added + row.added,
    modified: sum.modified + row.modified, removed: sum.removed + row.removed,
  }), { files: 0, added: 0, modified: 0, removed: 0 });
}

export const noWorkReason = 'This feedback asks for no work. Merge files the chosen follow-up and factory issues.';

export function asksForWork<T extends { note?: string; other?: string }>(
  choices: T[], comments: { comment?: string }[], kindOf: (choice: T) => string,
): boolean {
  return choices.some(choice => kindOf(choice) === 'work' || choice.note?.trim() || choice.other?.trim()) ||
    comments.some(entry => Boolean(entry.comment?.trim()));
}
