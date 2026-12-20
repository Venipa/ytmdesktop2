import assert from "node:assert/strict";
import test from "node:test";
import { toJsxRuntime } from "hast-util-to-jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { parseReleaseNotes } from "./release-notes.ts";

function html(...lines: string[]): string {
  const tree = parseReleaseNotes(lines.join("\n"));
  return tree ? renderToStaticMarkup(toJsxRuntime(tree, { Fragment, jsx, jsxs })).replace(/\n/g, "") : "";
}

test("tables, bold text and links stay", () => {
  const out = html("## Faster", "", "| | Before | Now |", "|---|---|---|", "| CPU | 12% | 4% |", "", "- **Themes:** see [docs](https://youtube-music.app/docs)");
  assert.match(out, /<table>.*<th>Before<\/th>.*<td>12%<\/td>.*<\/table>/);
  assert.match(out, /<strong>Themes:<\/strong>/);
  assert.match(out, /<a href="https:\/\/youtube-music\.app\/docs">docs<\/a>/);
});

test("links that only work on GitHub get the full address", () => {
  assert.match(html("[plugins](/Venipa/ytmdesktop2/tree/master/src)"), /href="https:\/\/github\.com\/Venipa\/ytmdesktop2\/tree\/master\/src"/);
});

test("commit lists are grouped, hand-written lists stay", () => {
  assert.equal(
    html("## Notice", "", "- fix: by hand", "", "## Changes", "", "- chore: tidy (1254417)", "- fix(#2): pin issue (bad5d96)", "- feat: tray option (7899e39)"),
    "<h2>Notice</h2><ul><li>fix: by hand</li></ul>" +
      "<h2>New</h2><ul><li>Tray option <small>7899e39</small></li></ul>" +
      "<h2>Fixed</h2><ul><li>Pin issue <small>bad5d96</small></li></ul>" +
      "<h2>Other</h2><ul><li>Tidy <small>1254417</small></li></ul>",
  );
  assert.equal(
    html("## New", "", "- Themes", "", "## All changes", "", "- feat: themes (7899e39)"),
    "<h2>New</h2><ul><li>Themes</li></ul><details><summary>All changes</summary><ul><li>Themes <small>7899e39</small></li></ul></details>",
  );
});

test("a release body cannot bring in markup or scripts", () => {
  const out = html("- <b>Log in again</b>", "- [bad](javascript:alert(1)) <script>alert(1)</script>", "- [worse][1]", "", "[1]: javascript:alert(1)", "", '<img src="x" onerror="alert(1)">');
  assert.doesNotMatch(out, /<script|<img|<b>|javascript:/);
  assert.match(out, /<li>Log in again<\/li>/);
  assert.equal(html('<img src="x">'), "");
});
