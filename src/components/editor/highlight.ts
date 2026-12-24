import { Extension } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import type { HighlighterCore, LanguageInput } from "shiki/core";

// syntax colours in code blocks, the same shiki theme the site uses.
// the engine and each language load the first time they're needed

type Language = { label: string; load: () => Promise<{ default: LanguageInput }>; aliases?: string[] };

export const languages: Record<string, Language> = {
  bash: { label: "Bash", load: () => import("shiki/langs/bash.mjs"), aliases: ["sh", "shell", "zsh", "shellscript"] },
  c: { label: "C", load: () => import("shiki/langs/c.mjs") },
  cpp: { label: "C++", load: () => import("shiki/langs/cpp.mjs"), aliases: ["c++"] },
  csharp: { label: "C#", load: () => import("shiki/langs/csharp.mjs"), aliases: ["cs", "c#"] },
  css: { label: "CSS", load: () => import("shiki/langs/css.mjs") },
  diff: { label: "Diff", load: () => import("shiki/langs/diff.mjs") },
  dockerfile: { label: "Dockerfile", load: () => import("shiki/langs/dockerfile.mjs"), aliases: ["docker"] },
  glsl: { label: "GLSL", load: () => import("shiki/langs/glsl.mjs") },
  go: { label: "Go", load: () => import("shiki/langs/go.mjs") },
  graphql: { label: "GraphQL", load: () => import("shiki/langs/graphql.mjs"), aliases: ["gql"] },
  html: { label: "HTML", load: () => import("shiki/langs/html.mjs") },
  java: { label: "Java", load: () => import("shiki/langs/java.mjs") },
  javascript: { label: "JavaScript", load: () => import("shiki/langs/javascript.mjs"), aliases: ["js", "mjs", "cjs"] },
  json: { label: "JSON", load: () => import("shiki/langs/json.mjs") },
  jsx: { label: "JSX", load: () => import("shiki/langs/jsx.mjs") },
  kotlin: { label: "Kotlin", load: () => import("shiki/langs/kotlin.mjs"), aliases: ["kt"] },
  lua: { label: "Lua", load: () => import("shiki/langs/lua.mjs") },
  markdown: { label: "Markdown", load: () => import("shiki/langs/markdown.mjs"), aliases: ["md"] },
  nix: { label: "Nix", load: () => import("shiki/langs/nix.mjs") },
  php: { label: "PHP", load: () => import("shiki/langs/php.mjs") },
  python: { label: "Python", load: () => import("shiki/langs/python.mjs"), aliases: ["py"] },
  ruby: { label: "Ruby", load: () => import("shiki/langs/ruby.mjs"), aliases: ["rb"] },
  rust: { label: "Rust", load: () => import("shiki/langs/rust.mjs"), aliases: ["rs"] },
  sql: { label: "SQL", load: () => import("shiki/langs/sql.mjs") },
  swift: { label: "Swift", load: () => import("shiki/langs/swift.mjs") },
  terraform: { label: "Terraform", load: () => import("shiki/langs/terraform.mjs"), aliases: ["tf", "hcl"] },
  toml: { label: "TOML", load: () => import("shiki/langs/toml.mjs") },
  tsx: { label: "TSX", load: () => import("shiki/langs/tsx.mjs") },
  typescript: { label: "TypeScript", load: () => import("shiki/langs/typescript.mjs"), aliases: ["ts"] },
  yaml: { label: "YAML", load: () => import("shiki/langs/yaml.mjs"), aliases: ["yml"] },
  zig: { label: "Zig", load: () => import("shiki/langs/zig.mjs") },
};

export function languageId(name: string | null | undefined) {
  const id = name?.toLowerCase();
  if (!id) return null;
  if (id in languages) return id;
  return Object.keys(languages).find((k) => languages[k].aliases?.includes(id)) ?? null;
}

const THEME = "github-light";
const loaded = new Set<string>();
const loading = new Set<string>();
let highlighter: HighlighterCore | null = null;
let starting: Promise<HighlighterCore> | null = null;

function start() {
  return (starting ??= (async () => {
    const [{ createHighlighterCore }, { createJavaScriptRegexEngine }, theme] = await Promise.all([
      import("shiki/core"),
      // no wasm, the site's csp doesn't allow it
      import("shiki/engine/javascript"),
      import("shiki/themes/github-light.mjs"),
    ]);
    return (highlighter = await createHighlighterCore({
      themes: [theme.default],
      langs: [],
      engine: createJavaScriptRegexEngine({ forgiving: true }),
    }));
  })());
}

async function load(id: string, view: EditorView) {
  if (loaded.has(id) || loading.has(id)) return;
  loading.add(id);
  try {
    const [core, language] = await Promise.all([start(), languages[id].load()]);
    await core.loadLanguage(language.default);
    loaded.add(id);
    if (!view.isDestroyed) view.dispatch(view.state.tr.setMeta(key, true));
  } catch (error) {
    console.warn(`[editor] no highlighting for ${id}`, error);
  } finally {
    loading.delete(id);
  }
}

type Token = { from: number; to: number; style: string };
// nodes are immutable, so an unedited block keeps its colours
const cache = new WeakMap<PMNode, Token[]>();
const key = new PluginKey<DecorationSet>("highlighter");

function tokensOf(node: PMNode, id: string): Token[] {
  const known = cache.get(node);
  if (known) return known;
  const tokens = highlighter!
    .codeToTokensBase(node.textContent, { lang: id, theme: THEME })
    .flat()
    .filter((t) => t.color)
    .map((t) => ({ from: t.offset, to: t.offset + t.content.length, style: `color:${t.color}` }));
  cache.set(node, tokens);
  return tokens;
}

function decorate(doc: PMNode) {
  const decorations: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name !== "codeBlock") return !node.isTextblock;
    const id = languageId(node.attrs.language);
    if (!id || !loaded.has(id)) return false;
    for (const { from, to, style } of tokensOf(node, id)) {
      decorations.push(Decoration.inline(pos + 1 + from, pos + 1 + to, { style }));
    }
    return false;
  });
  return DecorationSet.create(doc, decorations);
}

function loadLanguages(view: EditorView) {
  view.state.doc.descendants((node) => {
    if (node.type.name !== "codeBlock") return !node.isTextblock;
    const id = languageId(node.attrs.language);
    if (id) void load(id, view);
    return false;
  });
}

export const Highlighter = Extension.create({
  name: "highlighter",
  addProseMirrorPlugins: () => [
    new Plugin({
      key,
      state: {
        init: (_, state) => decorate(state.doc),
        apply: (tr, old) => (tr.docChanged || tr.getMeta(key) ? decorate(tr.doc) : old),
      },
      props: { decorations: (state) => key.getState(state) },
      view: (view) => {
        loadLanguages(view);
        return {
          update: (next, previous) => {
            if (next.state.doc !== previous.doc) loadLanguages(next);
          },
        };
      },
    }),
  ],
});
