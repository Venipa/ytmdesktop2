import type { Root as HastRoot } from "hast";
import type { List, Root, RootContent } from "mdast";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import { visit } from "unist-util-visit";

const SAFE_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

/** The full address, or null for "javascript:" and the like. "/owner/repo" only works on GitHub, so it is completed. */
function safeUrl(url: string): string | null {
  try {
    const { href, protocol } = new URL(url, "https://github.com");
    return SAFE_PROTOCOLS.has(protocol) ? href : null;
  } catch {
    return null;
  }
}

const textOf = (node: RootContent): string => ("value" in node ? String(node.value) : "children" in node ? node.children.map(textOf).join("") : "");

const isEmpty = (node: RootContent): boolean => (node.type === "text" ? node.value.trim() === "" : "children" in node && node.children.every(isEmpty));

/** Drops raw HTML, unsafe links and whatever is empty after that. */
function cleanTree(tree: Root) {
  visit(tree, (node, index, parent) => {
    if (!parent || index === undefined) return;
    if (node.type === "html") {
      parent.children.splice(index, 1);
      return index;
    }
    if (node.type === "link" || node.type === "definition") {
      const url = safeUrl(node.url);
      if (url === null) {
        parent.children.splice(index, 1, ...(node.type === "link" ? node.children : []));
        return index;
      }
      node.url = url;
    }
  });
  let changed = true;
  while (changed) {
    changed = false;
    visit(tree, (node, index, parent) => {
      if (!parent || index === undefined) return;
      if (["paragraph", "listItem", "list", "heading", "blockquote"].includes(node.type) && isEmpty(node as RootContent)) {
        parent.children.splice(index, 1);
        changed = true;
        return index;
      }
    });
  }
}

const COMMIT_TYPE = /^(feat|fix|chore|docs|perf|test|ci|build|refactor|style|revert)(?:\([^)]*\))?!?:\s+/;
const COMMIT_HASH = /\s*\(([0-9a-f]{7,10})\)/;

type CommitGroup = "New" | "Fixed" | "Other";

/** Takes "fix: " off a commit line, marks its hash as small print and returns the group it belongs to. */
function cleanCommitLine(item: List["children"][number]): CommitGroup {
  const line = item.children[0];
  const first = line?.type === "paragraph" ? line.children[0] : undefined;
  if (line?.type !== "paragraph" || first?.type !== "text") return "Other";

  const type = COMMIT_TYPE.exec(first.value)?.[1];
  const text = first.value.replace(COMMIT_TYPE, "");
  first.value = text.charAt(0).toUpperCase() + text.slice(1);

  const at = line.children.findIndex((node) => node.type === "text" && COMMIT_HASH.test(node.value));
  const node = line.children[at];
  const match = node?.type === "text" ? COMMIT_HASH.exec(node.value) : null;
  if (node?.type === "text" && match) {
    line.children.splice(
      at,
      1,
      { type: "text", value: `${node.value.slice(0, match.index)} ` },
      { type: "emphasis", data: { hName: "small" }, children: [{ type: "text", value: match[1] ?? "" }] },
      { type: "text", value: node.value.slice(match.index + match[0].length) },
    );
  }
  return type === "feat" ? "New" : type === "fix" ? "Fixed" : "Other";
}

const heading = (text: string): RootContent => ({ type: "heading", depth: 2, children: [{ type: "text", value: text }] });

/** Commit lists become New, Fixed and Other. "All changes" comes after hand-written notes, so it is folded instead. */
function groupCommits(tree: Root) {
  for (let at = tree.children.length - 1; at >= 0; at--) {
    const list = tree.children[at];
    if (list?.type !== "list" || !list.children.some((item) => COMMIT_TYPE.test(textOf(item)))) continue;

    const before = tree.children[at - 1];
    const title = before?.type === "heading" ? textOf(before) : "";
    // Other headings were written by hand, and so was the list below them.
    if (title && !/change/i.test(title)) continue;

    const groups: Record<CommitGroup, List["children"]> = { New: [], Fixed: [], Other: [] };
    for (const item of list.children) groups[cleanCommitLine(item)].push(item);

    const start = title ? at - 1 : at;
    if (/^all changes$/i.test(title)) {
      const summary: RootContent = { type: "paragraph", data: { hName: "summary" }, children: [{ type: "text", value: title }] };
      tree.children.splice(start, 2, { type: "blockquote", data: { hName: "details" }, children: [summary, list] } as RootContent);
      continue;
    }
    tree.children.splice(
      start,
      at - start + 1,
      ...Object.entries(groups)
        .filter(([, items]) => items.length > 0)
        .flatMap(([name, items]): RootContent[] => [heading(name), { ...list, children: items }]),
    );
  }
}

const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(() => cleanTree)
  .use(() => groupCommits)
  .use(remarkRehype);

/** GitHub-flavoured release body as an HTML tree, or null when nothing is left to show. */
export function parseReleaseNotes(body: string | null): HastRoot | null {
  if (!body?.trim()) return null;
  const tree = processor.runSync(processor.parse(body)) as HastRoot;
  return tree.children.length > 0 ? tree : null;
}
