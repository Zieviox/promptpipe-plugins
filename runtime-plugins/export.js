"use strict";
// Exporting any plugin (built-in, yours or updated, loaded or not): a zip of its files with the
// plugin guide inside, saved in the app folder's export/, or one text for an AI with the guide, a
// request to change it and its files. With every core plugin too, for an AI to find what's wrong. Either comes back through Make a plugin with AI (a zip, or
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

// What Make a plugin with AI's Include adds: libraries (vendor/) and media (images, fonts, a
// stylesheet carrying one) are left out of the core plugins unless asked for.
const LIBRARY = /^vendor\//;
const MEDIA = /\.(png|jpe?g|gif|webp|svg|woff2?|ttf|otf)$/i;
const MEDIA_IN = /url\(\s*["']?data:(font|image)\//;

// The files to export. One plugin alone: all its files under their names (it installs again from
// them). With `core`: it and every core plugin under <id>/, libraries and media only if asked.
const files_get = async (state, o) => {
  const picked = o.plugin ? await plugin_files_read(state, o.plugin) : null;
  if (!o.core) return { picked, files: picked.files };
  const ids = state.plugins.filter((p) => (p.manifest.tags || []).includes("runtime"));
  const read = await Promise.all(ids.map((p) => plugin_files_read(state, p.id)));
  const files = {};
  const library = (n) => LIBRARY.test(n);
  const media = (n, t) => MEDIA.test(n) || MEDIA_IN.test(t);
  for (const [i, r] of read.entries())
    for (const [n, t] of Object.entries(r.files))
      if ((o.libraries || !library(n)) && (o.media || !media(n, t))) files[`${ids[i].id}/${n}`] = t;
  if (picked) for (const [n, t] of Object.entries(picked.files)) files[`${o.plugin}/${n}`] = t;
  return { picked, files };
};

// The zip in export/: <id>-<version>.zip, or with the core plugins core-plugins-<app version>.zip;
// the path it got.
const plugin_export = async (state, o) => {
  const { picked, files } = await files_get(state, o);
  const data = PP.base64_encode(PP.zip_write({ ...files, [GUIDE_FILE]: await guide_read() }));
  const name = o.core
    ? `core-plugins-${state.app.version}`
    : `${o.plugin}-${picked.manifest.version}`;
  const path = `export/${name}.zip`;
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

// What to ask: change the one plugin, or (with the core plugins) find what's wrong.
const request_build = (picked, o) =>
  o.core
    ? [
        "Using the guide above, find what's wrong in these promptpipe plugins: <say what happens, and when>.",
        "Say which plugin and file it's in. Give each file you change whole, with its folder and name",
        "(as below) on the line before its code block, and raise that plugin's version.",
        "The files, each under its plugin's id:",
      ]
    : [
        `Using the guide above, change this promptpipe plugin, "${picked.manifest.name}": <say what to change>.`,
        `Keep its id "${o.plugin}" so it installs over the old copy, and raise its version.`,
        "Give every file, changed or not, each with its name on the line before its code block.",
        "Its files now:",
      ];

// The guide, what to do, and each file under its name (answer_parse's form).
const plugin_text_build = async (state, o) => {
  const { picked, files } = await files_get(state, o);
  const blocks = Object.entries(files).map(file_format).join("\n\n");
  const request = request_build(picked, o).join("\n");
  return { text: `${await guide_read()}\n\n---\n\n${request}\n\n${blocks}` };
};

PP.plugin_set({
  functions: { plugin_export, plugin_text_build },
  calls: {
    plugin_export: (d, state) => plugin_export(state, d),
    plugin_text_build: (d, state) => plugin_text_build(state, d),
  },
});
