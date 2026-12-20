import { parseReleaseNotes } from "@/lib/release-notes";
import { toJsxRuntime } from "hast-util-to-jsx-runtime";
import defaultMdxComponents from "fumadocs-ui/mdx";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";

/** Release body from GitHub with its tables, links and headings. `heading` is the level below the release title. */
export function ReleaseNotes({ body, heading }: { body: string | null; heading: "h3" | "h4" }) {
  const tree = parseReleaseNotes(body);
  if (!tree) return <p className="text-sm text-fd-muted-foreground">No release notes.</p>;

  return (
    <div className="release-notes prose">
      {toJsxRuntime(tree, {
        Fragment,
        jsx,
        jsxs,
        components: {
          table: defaultMdxComponents.table,
          a: ({ node: _node, ...props }) => <a {...props} target="_blank" rel="noreferrer" />,
          h1: heading,
          h2: heading,
          h3: heading,
          h4: heading,
          h5: heading,
          h6: heading,
        },
      })}
    </div>
  );
}
