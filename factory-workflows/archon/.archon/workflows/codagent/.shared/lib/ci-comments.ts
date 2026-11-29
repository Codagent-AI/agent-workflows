// Review threads and conversation comments for the CI report, read through the forge.
import { type Forge, OPS, type PrRef } from './forge.ts';

export const REPLY_MARKER = '<!-- codagent-reply -->';

export interface Thread extends Comment {
  id: string;
  outdated: boolean;
  file: string;
  line: number | null;
  replies?: Comment[];
}

export interface Comment {
  author: string;
  body: string;
}

export interface PrComments {
  hasComments: boolean;
  unresolvedThreads: Thread[];
  deferredThreads: Thread[];
  issueComments: Comment[];
  informationalBotComments: Comment[];
}

interface Actor {
  id: string;
  login: string | null;
  type?: 'user' | 'bot' | 'organization' | null;
}

interface ForgeComment {
  author: Actor | null;
  body: string;
}

interface ForgeThread {
  id: string;
  resolved: boolean;
  outdated: boolean;
  path: string | null;
  line: number | null;
  comments: ForgeComment[];
}

const isBot = (author: Actor | null | undefined): boolean => author?.type === 'bot';
const authorId = (comment: ForgeComment | undefined): string | undefined => comment?.author?.id;
export const isRunReply = (body: string): boolean => body.trimEnd().endsWith(REPLY_MARKER);

/** The last reply that is not an unmarked acknowledgment from the finding bot. */
function latestSignificant(comments: ForgeComment[]): ForgeComment | undefined {
  const finding = comments[0];
  if (!isBot(finding?.author)) return comments.at(-1);
  let index = comments.length - 1;
  while (index > 0) {
    const reply = comments[index];
    if (!isBot(reply.author) || authorId(reply) !== authorId(finding) || isRunReply(reply.body)) break;
    index -= 1;
  }
  return comments[index];
}

function isDeferred(comments: ForgeComment[]): boolean {
  const latest = latestSignificant(comments);
  if (!latest) return false;
  return isRunReply(latest.body) || (isBot(latest.author) && authorId(latest) !== authorId(comments[0]));
}

const asComment = (comment?: ForgeComment): Comment => ({
  author: comment?.author?.login ?? 'unknown',
  body: comment?.body ?? '',
});

export function classifyComments(threads: ForgeThread[], comments: ForgeComment[]): PrComments {
  const unresolvedThreads: Thread[] = [];
  const deferredThreads: Thread[] = [];
  for (const { id, resolved, outdated, path, line, comments: replies } of threads) {
    if (resolved) continue;
    const list = isDeferred(replies) ? deferredThreads : unresolvedThreads;
    list.push({ id, outdated, file: path ?? '', line, ...asComment(replies[0]), replies: replies.slice(1).map(asComment) });
  }
  const topLevel = comments.filter(comment => !isRunReply(comment.body));
  const issueComments = topLevel.filter(comment => !isBot(comment.author)).map(asComment);
  const informationalBotComments = topLevel.filter(comment => isBot(comment.author)).map(asComment);
  return {
    hasComments: unresolvedThreads.length + issueComments.length > 0,
    unresolvedThreads,
    deferredThreads,
    issueComments,
    informationalBotComments,
  };
}

export const conversationRequest = (ref: PrRef) => ({ subject: { kind: 'pr', ref } });

/** The forge supplies the full collections, including every page of replies. */
export function fetchComments(forge: Forge, ref: PrRef): PrComments | string {
  const threads = forge.call<{ threads: ForgeThread[] }>(OPS.threads, { ref });
  if (!threads.ok) return threads.problem;
  const comments = forge.call<{ comments: ForgeComment[] }>(OPS.comments, conversationRequest(ref));
  if (!comments.ok) return comments.problem;
  return classifyComments(threads.value.threads, comments.value.comments);
}
