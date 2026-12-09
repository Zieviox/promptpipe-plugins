"use strict";
// Exporting any plugin (built-in, yours or updated, loaded or not): a zip of its files with the
// plugin guide inside, saved in the app folder's export/, or one text for an AI with the guide, a
// request to change it and its files. Either comes back through Make a plugin with AI (a zip, or
// the AI's answer); installing keeps only the files the plugin lists, so the guide stays out.

const GUIDE_FILE = "plugin-guide.md";

// A file the core serves (a plugin's own, or a guide in /docs).
const local_read = async (path) => {
  const r = await fetch(path);
  if (!r.ok) throw { code: "not_found", message: `${path} wasn't found` };
  return r.text();
};

// The plugin's files as they run: plugin.json and every file it lists (safe mode serves the
// built-in copy, as the loader does).
const plugin_files_read = async (state, id) => {
  const p = state.plugins.find((x) => x.id === id);
  if (!p) throw { code: "not_found", message: `There's no plugin "${id}"` };
  const names = ["plugin.json", ...(p.manifest.files || [])];
  const safe = PP.safe ? "?safe=1" : "";
  const texts = await Promise.all(names.map((n) => local_read(`/plugins/${id}/${n}${safe}`)));
  return { manifest: p.manifest, files: Object.fromEntries(names.map((n, i) => [n, texts[i]])) };
};

const guide_read = () => local_read("/docs/PLUGINS.md");

// The zip in export/, as <id>-<version>.zip; the path it got.
const plugin_export = async (state, { plugin }) => {
  const { manifest, files } = await plugin_files_read(state, plugin);
  const data = PP.base64_encode(PP.zip_write({ ...files, [GUIDE_FILE]: await guide_read() }));
  const path = `export/${plugin}-${manifest.version}.zip`;
  const r = await PP.call_send("file_write", { root: "app", path, data, encoding: "base64" });
  if (!r || !r.revision)
    throw { code: "aborted", message: `${path} was changed outside the app: move it, then export` };
  return { path };
};

// A file under its name in a code block, its fence longer than any run of backticks in it
// (CommonMark), so the file's own ``` stay inside.
const file_format = ([name, text]) => {
  const fence = "`".repeat(Math.max(3, ...(text.match(/`+/g) || []).map((m) => m.length + 1)));
  return `${name}\n${fence}\n${text.replace(/\n$/, "")}\n${fence}`;
};

// The guide, what to do with this plugin, and each file under its name (answer_parse's form).
const plugin_text_build = async (state, { plugin }) => {
  const { manifest, files } = await plugin_files_read(state, plugin);
  const request = [
    `Using the guide above, change this promptpipe plugin, "${manifest.name}": <say what to change>.`,
    `Keep its id "${plugin}" so it installs over the old copy, and raise its version.`,
    "Give every file, changed or not, each with its name on the line before its code block.",
    "Its files now:",
  ].join("\n");
  const blocks = Object.entries(files).map(file_format).join("\n\n");
  return { text: `${await guide_read()}\n\n---\n\n${request}\n\n${blocks}` };
};

PP.plugin_set({
  functions: { plugin_export, plugin_text_build },
  calls: {
    plugin_export: (d, state) => plugin_export(state, d),
    plugin_text_build: (d, state) => plugin_text_build(state, d),
  },
});
