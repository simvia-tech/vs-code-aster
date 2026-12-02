/* Builds docs-site/pages from ../docs, which stays the source of truth (it is read on GitHub too).
   Each page gets a front matter title from its first heading and its relative links rewritten.
   The settings table of configuration.md is generated from package.json. */
/* eslint-disable security/detect-non-literal-fs-filename -- build script: every path is a folder of this repo */
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("../../", import.meta.url).pathname;
const docs = join(root, "docs");
const pages = join(root, "docs-site", "pages");
const repo = "https://github.com/simvia-tech/vs-code-aster/blob/main";

rmSync(pages, { recursive: true, force: true });
mkdirSync(pages, { recursive: true });
mkdirSync(join(root, "docs-site", "public", "assets"), { recursive: true });
cpSync(join(docs, "assets"), join(root, "docs-site", "public", "assets"), { recursive: true });

cpSync(join(root, "docs-site", "intro"), pages, { recursive: true });

function settingsTable() {
  const { contributes } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  const groups = [contributes.configuration].flat();
  const cell = (s) => s.replace(/\s+/g, " ").replace(/\|/g, "\\|").replace(/#(vs-code-aster\.[\w.]+)#/g, "`$1`").trim();
  const rows = groups.flatMap((g) =>
    Object.entries(g.properties).map(
      ([key, p]) => `| \`${key}\` | \`${JSON.stringify(p.default)}\` | ${cell(p.markdownDescription ?? p.description ?? "")} |`,
    ),
  );
  return ["| Setting | Default | Description |", "| --- | --- | --- |", ...rows].join("\n");
}

const skip = new Set(["README.md"]);

for (const file of readdirSync(docs).filter((f) => f.endsWith(".md") && !skip.has(f))) {
  let text = readFileSync(join(docs, file), "utf8").replace(/^---\n[\s\S]*?\n---\n/, "");
  const heading = text.match(/^# (.+)$/m);
  const title = heading ? heading[1].trim() : file.replace(/\.md$/, "");
  if (heading) text = text.replace(heading[0], "").replace(/^\s+/, "");
  text = text
    .replace(/\]\(\.\/assets\//g, "](/assets/")
    .replace(/\]\(\.\/([a-z-]+)\.md(#[^)]*|)\)/g, (_, name, hash) => `](/${name}${hash})`)
    .replace(/\]\(\.\.\/([^)]+)\)/g, (_, path) => `](${repo}/${path})`);
  if (file === "configuration.md") {
    text = text.replace("<!-- settings -->", settingsTable()).replace(/\nThe settings are declared in[^\n]*\n/, "\n");
  }
  writeFileSync(join(pages, file), `---\ntitle: ${JSON.stringify(title)}\n---\n\n${text}`);
}
