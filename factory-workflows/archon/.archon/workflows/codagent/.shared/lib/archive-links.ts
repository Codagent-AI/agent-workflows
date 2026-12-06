import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

function markdownFiles(root: string): string[] {
  return readdirSync(root, { withFileTypes: true }).flatMap(entry => {
    const path = join(root, entry.name);
    if (entry.isDirectory()) return markdownFiles(path);
    return entry.isFile() && entry.name.endsWith('.md') ? [path] : [];
  });
}

interface LinkPaths { oldRoot: string; oldFile: string; newFile: string }

function decodeDestinationToken(token: string): string {
  if (token.startsWith('\\')) return token.slice(1);
  // The text callback decodes the entity without escaping it for HTML.
  return token.startsWith('&') ? Bun.markdown.render(token, { text: value => value }) : token;
}

function destinationParts(target: string): { path: string; suffix: string } {
  const tokens = /\\[!-/:-@[-\x60{-~]|&(?:#[0-9]{1,7}|#[xX][a-fA-F0-9]{1,6}|[a-zA-Z][a-zA-Z0-9]*);|[?#]/g;
  let path = '';
  let copied = 0;
  for (const match of target.matchAll(tokens)) {
    const [token] = match;
    const decoded = decodeDestinationToken(token);
    path += target.slice(copied, match.index);
    if (decoded === '?' || decoded === '#') return { path, suffix: target.slice(match.index) };
    path += decoded;
    copied = match.index + token.length;
  }
  return { path: path + target.slice(copied), suffix: '' };
}

function rebaseTarget(target: string, paths: LinkPaths): string {
  const { path, suffix } = destinationParts(target);
  if (!path || /^(?:[a-z][a-z\d+.-]*:|[/])/i.test(path)) return target;
  const destination = resolve(dirname(paths.oldFile), path);
  const fromRoot = relative(resolve(paths.oldRoot), destination);
  if (fromRoot !== '..' && !fromRoot.startsWith(`..${sep}`)) return target;
  const rebased = relative(dirname(paths.newFile), destination).split(sep).join('/');
  return rebased.replace(/[?#<>&\\\s]/gu, encodeURIComponent).replace(/[()]/g, char => `\\${char}`) + suffix;
}

const blankLine = /^[ \t\r\n]*$/;
const indented = /^(?: {4}| {0,3}\t)/;
const fenceStart = /^ {0,3}(?:(\x60{3,})[^\x60\r\n]*|(~{3,})[^\r\n]*)\r?\n?$/;
const thematicBreak = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t\r\n]*$/;
const atxHeading = /^ {0,3}#{1,6}(?:[ \t\r\n]|$)/;
const setextUnderline = /^ {0,3}(?:=+|-+)[ \t\r\n]*$/;

interface ListLevel { indent: number; kind: string }
interface Container { quotes: number; lists: ListLevel[] }
interface MarkdownLine extends Container { raw: string; content: string; listItem: boolean }
const listIndent = (container: Container) => container.lists.at(-1)?.indent ?? 0;

function quotedLine(raw: string, limit = Infinity) {
  let content = raw;
  let quotes = 0;
  while (quotes < limit) {
    const marker = /^ {0,3}>[ \t]?/.exec(content)?.[0];
    if (!marker) break;
    content = content.slice(marker.length);
    quotes++;
  }
  return { content, quotes };
}

function listMarker(content: string, sibling: string, paragraphOpen: boolean) {
  if (thematicBreak.test(content)) return undefined;
  const match = /^ {0,3}(?:([-+*])|(\d{1,9})([.)])) {1,4}/.exec(content);
  if (!match) return undefined;
  const [, bullet, number, delimiter] = match;
  if (number && paragraphOpen && delimiter !== sibling && Number(number) !== 1) return undefined;
  return { width: match[0].length, kind: bullet || delimiter };
}

function containerLine(raw: string, previous: Container, paragraphOpen: boolean): MarkdownLine {
  const { content, quotes } = quotedLine(raw);
  const levels = quotes === previous.quotes ? previous.lists : [];
  const dedent = levels.findIndex(level => !content.startsWith(' '.repeat(level.indent)));
  const depth = dedent < 0 || blankLine.test(content) ? levels.length : dedent;
  const lists = levels.slice(0, depth);
  const indent = lists.at(-1)?.indent ?? 0;
  const inside = content.slice(indent);
  const marker = listMarker(inside, levels[depth]?.kind ?? '', paragraphOpen && quotes <= previous.quotes);
  const width = marker?.width ?? 0;
  if (marker) lists.push({ indent: indent + width, kind: marker.kind });
  return { raw, content: inside.slice(width), quotes, lists, listItem: Boolean(marker) };
}

function blockLine(raw: string, container: Container): string | undefined {
  const { content, quotes } = quotedLine(raw, container.quotes);
  if (quotes !== container.quotes) return undefined;
  if (blankLine.test(content)) return content;
  const indent = listIndent(container);
  return content.startsWith(' '.repeat(indent)) ? content.slice(indent) : undefined;
}

function fencedEnd(lines: string[], start: number, marker: string, container: Container): number {
  const closing = new RegExp(`^ {0,3}${marker[0]}{${marker.length},}[ \\t\\r\\n]*$`);
  let end = start + 1;
  for (; end < lines.length; end++) {
    const content = blockLine(lines[end], container);
    if (content === undefined) break;
    if (closing.test(content)) return end + 1;
  }
  return end;
}

function indentedEnd(lines: string[], start: number, container: Container): number {
  let end = start + 1;
  for (; end < lines.length; end++) {
    const content = blockLine(lines[end], container);
    if (content === undefined || !(blankLine.test(content) || indented.test(content))) break;
  }
  return end;
}

function codeEnd(text: string, start: number, marker: string): number {
  const close = new RegExp(`(?<!\`)${marker}(?!\`)`, 'g');
  close.lastIndex = start + marker.length;
  const match = close.exec(text);
  return match ? match.index + marker.length : start + marker.length;
}

function linkDestination(text: string, label: number, referenceStart: boolean) {
  const reference = text[label] === ':' && referenceStart;
  if (!(reference || text[label] === '(')) return undefined;
  const destination = /[ \t\r\n]*(<(?:\\[^\r\n]|[^\\<>\r\n])*>|(?:\\[!-/:-@[-\x60{-~]|[^ \t\r\n()<>]|\([^()\r\n]*\))+)/y;
  destination.lastIndex = label + 1;
  const match = destination.exec(text);
  if (!match) return undefined;
  const end = destination.lastIndex;
  const closing = /(?:[ \t\r\n]+(?:"(?:\\[^\r\n]|[^"\\])*"|'(?:\\[^\r\n]|[^'\\])*'|\((?:\\[^\r\n]|[^()\\])*\)))?[ \t\r\n]*\)/y;
  closing.lastIndex = end;
  if (!(reference || closing.test(text))) return undefined;
  return { start: end - match[1].length, end, linkEnd: reference ? end : closing.lastIndex, target: match[1], reference };
}

interface Label { start: number; image: boolean; hasLink: boolean }
interface InlineScan { text: string; references: Set<number>; labels: Label[]; tokens: RegExp }

function closeLabel(scan: InlineScan) {
  const label = scan.labels.pop();
  if (!label) return undefined;
  const destination = label.hasLink && !label.image ? undefined :
    linkDestination(scan.text, scan.tokens.lastIndex, scan.references.has(label.start));
  const parent = scan.labels.at(-1);
  const nestedLink = destination && !label.image && !destination.reference;
  if (parent && (label.hasLink || nestedLink)) parent.hasLink = true;
  if (destination) scan.tokens.lastIndex = destination.linkEnd;
  return destination;
}

function scanInlineToken(scan: InlineScan, match: RegExpExecArray) {
  switch (match[0][0]) {
    case '`':
      scan.tokens.lastIndex = codeEnd(scan.text, match.index, match[0]);
      break;
    case '[':
    case '!':
      scan.labels.push({ start: match.index, image: match[0] === '![', hasLink: false });
      break;
    case ']':
      return closeLabel(scan);
  }
  return undefined;
}

function paragraphSource(lines: MarkdownLine[]) {
  const references = new Set<number>();
  const offsets: { end: number; adjustment: number }[] = [];
  let scanned = 0;
  let original = 0;
  for (const { raw, content } of lines) {
    const indent = /^ {0,3}(?=\[)/.exec(content);
    if (indent) references.add(scanned + indent[0].length);
    const adjustment = original + raw.length - content.length - scanned;
    scanned += content.length;
    original += raw.length;
    offsets.push({ end: scanned, adjustment });
  }
  return { references, offsets };
}

function rewriteParagraph(lines: MarkdownLine[], paths: LinkPaths): string {
  const text = lines.map(line => line.content).join('');
  const raw = lines.map(line => line.raw).join('');
  const { references, offsets } = paragraphSource(lines);
  const tokens = /\\[^\r\n]|\x60+|!?\[|\]/g;
  const scan: InlineScan = { text, tokens, references, labels: [] };
  const pieces: string[] = [];
  let copied = 0;
  let sourceLineIndex = 0;
  for (let match = tokens.exec(text); match; match = tokens.exec(text)) {
    const destination = scanInlineToken(scan, match);
    if (!destination) continue;
    const { start, end, target } = destination;
    // Destinations occupy one line. Only their surrounding syntax can wrap.
    while (start >= offsets[sourceLineIndex].end) sourceLineIndex++;
    const { adjustment } = offsets[sourceLineIndex];
    const rebased = target.startsWith('<') ? `<${rebaseTarget(target.slice(1, -1), paths)}>` : rebaseTarget(target, paths);
    pieces.push(raw.slice(copied, start + adjustment), rebased);
    copied = end + adjustment;
  }
  return pieces.join('') + raw.slice(copied);
}

function separateBlockEnd(lines: string[], line: number, paragraphOpen: boolean, block: MarkdownLine): number {
  const { content } = block;
  const fence = fenceStart.exec(content);
  const marker = fence?.[1] ?? fence?.[2];
  if (marker) return fencedEnd(lines, line, marker, block);
  if (blankLine.test(content) || thematicBreak.test(content) || atxHeading.test(content)) return line + 1;
  if (paragraphOpen && setextUnderline.test(content)) return line + 1;
  if (!paragraphOpen && indented.test(content)) return indentedEnd(lines, line, block);
  return line;
}

function lazyContinuation(block: MarkdownLine, container: Container, paragraphOpen: boolean): boolean {
  const { content } = block;
  const indent = listIndent(block);
  const previous = listIndent(container);
  const dropped = block.quotes < container.quotes || indent < previous;
  return paragraphOpen && dropped && block.quotes <= container.quotes && indent <= previous && !block.listItem &&
    !blankLine.test(content) && !fenceStart.test(content) && !thematicBreak.test(content) && !atxHeading.test(content);
}

function startsParagraph(block: MarkdownLine, container: Container): boolean {
  return block.listItem || block.quotes !== container.quotes || listIndent(block) !== listIndent(container);
}

function rewriteMarkdown(text: string, paths: LinkPaths): string {
  const lines = text.match(/[^\n]*\n|[^\n]+$/g) ?? [];
  const pieces: string[] = [];
  const paragraph: MarkdownLine[] = [];
  let container: Container = { quotes: 0, lists: [] };
  const flush = () => {
    pieces.push(rewriteParagraph(paragraph, paths));
    paragraph.length = 0;
  };
  for (let line = 0; line < lines.length;) {
    const block = containerLine(lines[line], container, paragraph.length > 0);
    if (lazyContinuation(block, container, paragraph.length > 0)) {
      paragraph.push(block);
      line++;
      continue;
    }
    if (startsParagraph(block, container)) flush();
    container = block;
    const end = separateBlockEnd(lines, line, paragraph.length > 0, block);
    if (end === line) {
      paragraph.push(block);
      line++;
      continue;
    }
    flush();
    const body = lines.slice(line, end).join('');
    pieces.push(atxHeading.test(block.content) ? rewriteParagraph([block], paths) : body);
    line = end;
  }
  flush();
  return pieces.join('');
}

export function rewriteLinks(oldRoot: string, newRoot: string, write = writeFileSync): string | undefined {
  const written = new Map<string, string>();
  try {
    const changes = markdownFiles(newRoot).flatMap(newFile => {
      const before = readFileSync(newFile, 'utf8');
      const after = rewriteMarkdown(before, { oldRoot, oldFile: join(oldRoot, relative(newRoot, newFile)), newFile });
      return before === after ? [] : [{ newFile, before, after }];
    });
    for (const { newFile, before, after } of changes) {
      if (!(statSync(newFile).mode & 0o222)) throw new Error(`Cannot write ${newFile}`);
      written.set(newFile, before);
      write(newFile, after);
    }
  } catch (error) {
    const problems = [String(error)];
    for (const [file, before] of written) {
      try { write(file, before); }
      catch (restoreError) { problems.push(`Could not restore ${file}: ${String(restoreError)}`); }
    }
    return problems.join('\n');
  }
  return undefined;
}
