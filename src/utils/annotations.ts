/**
 * Component annotations.
 *
 * ```tsx
 * /**
 *  * @systomic-allow className placement
 *  * @systomic-allow style none
 *  * @systomic-allow tone neutral danger
 *  *\/
 * export function Button(props: ButtonProps) {}
 * ```
 *
 * Each `@systomic-allow <prop> <values...>` line restricts one prop. Props without a line are not checked.
 */
export type Policy = Map<string, string[]>;

const ALLOW = /@systomic-allow\s+([\w:-]+)([^\n]*)/g;

export function parsePolicy(comment: string): Policy {
  const policy: Policy = new Map();
  for (const match of comment.matchAll(ALLOW)) {
    const prop = match[1] as string;
    const values = (match[2] ?? "")
      .replace(/\*\/.*$/, "")
      .split(/[\s,]+/)
      .filter(Boolean);
    policy.set(prop, [...(policy.get(prop) ?? []), ...values]);
  }
  return policy;
}

interface CommentLike {
  type: string;
  value: string;
  start?: number;
  end?: number;
  range?: [number, number];
}

const rangeOf = (comment: CommentLike): [number, number] =>
  comment.range ?? [comment.start ?? 0, comment.end ?? 0];

/** Text of the block comment directly above `offset` (only whitespace in between). */
export function commentAbove(text: string, comments: readonly CommentLike[], offset: number): string | null {
  let best: CommentLike | null = null;
  for (const comment of comments) {
    const [, end] = rangeOf(comment);
    if (end <= offset && (!best || end > rangeOf(best)[1])) best = comment;
  }
  if (!best || best.type !== "Block") return null;
  if (text.slice(rangeOf(best)[1], offset).trim() !== "") return null;
  return best.value;
}

/** Policy from the block comment directly above `offset`. */
export function policyAbove(text: string, comments: readonly CommentLike[], offset: number): Policy | null {
  const comment = commentAbove(text, comments, offset);
  if (comment === null) return null;
  const policy = parsePolicy(comment);
  return policy.size > 0 ? policy : null;
}
