"use strict";
// What the plugin and reading sheets' @functions do (sheets.layout): Plugins, a plugin,
// installing, credentials, logs, Quick Start, the site's chats, a message's sheet, other plugins'
// sheets. Ported from the old sheets.js.
// NOT TESTED, up for refinement (Gtex 2026-11-29: all PP UI on Iske, rushed for the release).

const cmd = (id, data) => () => PP.command_run(id, data);
const sheet_go = (name, data) => () => PP.sheet_open(name, data);
const sheet_of = (s) => (PP.sheet_top_get(s) || {}).data || {};
const copy = (text) => PP.call_try("clipboard_write", { text }, "Copied");

// The guide with a request to fill in, for an AI to write a plugin from.
const guide_copy = (s) => {
  const guide = (s.ui.loads || {}).plugin_guide;
  const text = typeof guide === "string" ? guide : "";
  const request = `${text}\n\n---\n\nUsing the guide above, write a promptpipe plugin that: <describe what it should do>.\nGive every file, each with its name on the line before its code block.`;
  return PP.call_try(
    "clipboard_write",
    { text: request },
    "Copied: paste it to an AI and describe your plugin",
  );
};

// A catalogue offer, found again by its source and id.
const plugin_get = (s, item) => {
  const offers = (s.catalogue && s.catalogue.offers) || [];
  const offer = item && offers.find((o) => `${o.source.id}/${o.id}` === item.KEY);
  if (offer) return PP.command_run("plugin_install", { entry: offer });
};

// Get a plugin by its id from the catalogue (the Library's Characters section, D45); not in the
// catalogue: Settings › Plugins, to look for it.
const plugin_id_get = (id) => (s) => {
  const offer = ((s.catalogue && s.catalogue.offers) || []).find((o) => o.id === id);
  return offer ? PP.command_run("plugin_install", { entry: offer }) : PP.sheet_open("plugins");
};

const source_remove = (s, item) => {
  const src = item && s.config.sources.find((x) => x.id === item.ID);
  if (!src) return;
  PP.confirm_open(`Remove ${src.url}? Plugins installed from it stay.`, "Remove", "source_remove", {
    id: src.id,
  });
};

const plugin_remove = (s) => {
  const p = s.plugins.find((x) => x.id === sheet_of(s).id);
  if (!p) return;
  PP.confirm_open(
    `Remove ${p.manifest.name}? Restart the app afterwards.`,
    "Remove",
    "plugin_remove",
    {
      plugin: p.id,
      copy: p.copy,
    },
  );
};

// The plugin on its page, or the one picked under Start from on Make a plugin with AI.
// The plugin a page is on (its own, or Make a plugin with AI's pick) and what to include with it.
const plugin_picked_get = (s) => {
  const d = sheet_of(s);
  const core = !!d.core;
  return {
    plugin: d.id || d.start,
    core,
    libraries: core && !!d.libraries,
    media: core && !!d.media,
  };
};

const plugin_export = async (s) => {
  const r = await PP.call_try("plugin_export", plugin_picked_get(s));
  if (r) PP.toast(`Saved: ${(s.app && s.app.app_folder) || "the app folder"}/${r.path}`);
};

const plugin_text_copy = async (s) => {
  const o = plugin_picked_get(s);
  const r = await PP.call_try("plugin_text_build", o);
  const ask = o.core ? "say what happens" : "say what to change";
  if (r) PP.call_try("clipboard_write", { text: r.text }, `Copied: paste it to an AI and ${ask}`);
};

const plugin_guide_open = (s) => {
  const p = s.plugins.find((x) => x.id === sheet_of(s).id);
  if (p && p.manifest.guide)
    PP.sheet_open("text", {
      title: p.manifest.name,
      text: PP.content_read(p.id, p.manifest.guide),
    });
};

// Update (all, or the given ids). Your own copy runs before any update, so it is never replaced
// unasked: the plugins with your own copy are named in a dialog that can replace them.
const update_run = async (data) => {
  const result = await PP.call_try("plugin_update", data);
  if (!result) return;
  if (result.updated.length) PP.toast("Updated. Restart the app to use the new versions.");
  const yours = result.yours || [];
  if (!yours.length) return;
  const names = yours.map((p) => `${p.name} ${p.version}`).join(", ");
  PP.confirm_open(
    `Your own copy runs before an update, so ${names} can't take its place. Replace your copy?`,
    "Replace my copy",
    "plugin_update_replace",
    { ids: yours.map((p) => p.id) },
  );
};

const PLUGIN_FNS = {
  plugin_guide: sheet_go("plugin_guide"),
  plugins_reload: () => PP.command_run("plugins_reload"),
  plugins_update: () => update_run({}),
  update_all: () => update_run({}),
  plugin_open: (s, item) => item && PP.sheet_open("plugin", { id: item.ID }),
  plugin_get,
  cards_get: plugin_id_get("cards"),
  source_remove,
  source_add: () =>
    PP.dialog_open({
      title: "GitHub repository of the source",
      label: "Repository link",
      ok: "Check",
      command: "source_add",
    }),
  plugin_file_install: cmd("plugin_file_install"),
  install_open: sheet_go("install"),
  guide_copy,
  plugin_guide_open,
  plugin_update: (s) => update_run({ ids: [sheet_of(s).id] }),
  plugin_previous: (s) =>
    PP.call_try(
      "plugin_update",
      { ids: [sheet_of(s).id], previous: true },
      "Done. Restart the app to use it.",
    ),
  plugin_copy: (s) => PP.call_try("plugin_copy", { plugin: sheet_of(s).id }, "Copied"),
  plugin_export,
  plugin_text_copy,
  plugin_remove,
};

const INSTALL_FNS = {
  install_answer: (s) =>
    PP.command_run("plugin_install", {
      files: PP.answer_parse(PP.typed_get(s, "install:answer", "")),
    }),
  install_link: (s) =>
    PP.command_run("plugin_install", { url: PP.typed_get(s, "install:link", "") }),
  credential_delete: (s, item) => item && PP.credential_delete(item.NAME),
  credential_add: sheet_go("credential_add"),
  credential_save: (s) => PP.credential_create(s.ui.credential_form || PP.CREDENTIAL_NEW),
};

const log_file_open = (root, path, title) => () => PP.sheet_open("log_file", { root, path, title });

const LOG_FNS = {
  log_copy: (s) => copy(PP.log_text_build(PP.log_shown_get(s))),
  log_clear: () => PP.confirm_open("Clear the log?", "Clear", "log_clear"),
  log_core: log_file_open("app", "logs/core.log", "The core's log"),
  log_crash: log_file_open(
    "device",
    "/storage/emulated/0/Download/promptpipe-crash.txt",
    "The crash record",
  ),
  log_file_copy: (s) => copy(PP.sheet_data_get(s).TEXT || ""),
  guide_plugins: sheet_go("guide", { name: "PLUGINS.md" }),
  tour_start: (s, item) => item && PP.tour_start(item.ID),
  guide_quickstart: sheet_go("guide", { name: "QUICKSTART.md" }),
  guides_reset: () =>
    PP.apply_try((x) => PP.record_set(x, { collection: "settings", fields: { "help.seen": [] } })),
  site_chat_open: (s, item) =>
    item && PP.call_try("site_chat_open", { page: s.pages[0], url: item.URL, name: item.NAME }),
  site_chats_reload: () => PP.load_clear("site_chats"),
};

// ---------- a message's sheet ----------

const turn_of = (s) => PP.turn_view_get(s, sheet_of(s).id);

const turn_redo = async (s) => {
  const turn = turn_of(s);
  PP.sheet_close();
  const r = turn && (await PP.call_try("turn_redo", { turn: turn.id }));
  if (!r) return;
  const text = r.status === "updated" ? "Done" : r.status === "same" ? "Nothing changed" : r.why;
  PP.toast(text, r.status === "missing");
};

const turn_delete = (s) => {
  const turn = turn_of(s);
  PP.sheet_close();
  if (!turn) return;
  PP.dialog_open({
    title: "Delete this message and its reply? It stays in the chat's history.",
    choices: [["yes", "Delete"]],
    command: "turn_delete",
    data: { id: turn.id },
  });
};

const TURN_FNS = {
  turn_message_copy: (s) => turn_of(s) && copy(turn_of(s).message),
  turn_edit: (s) => {
    const turn = turn_of(s);
    if (turn) PP.draft_set(turn.message, { replaces: turn.id });
    PP.sheets_close();
  },
  turn_redo,
  turn_check: (s) => {
    PP.sheet_close();
    return PP.turn_check_run(sheet_of(s).id);
  },
  turn_thinking_copy: (s) => turn_of(s) && copy(turn_of(s).thinking),
  turn_tag: (s) =>
    PP.dialog_open({
      title: "Tag this message (name# numbers it)",
      label: "Tag",
      ok: "Add",
      command: "turn_tag_add",
      data: { id: sheet_of(s).id },
    }),
  turn_delete,
  turn_command: (s, item) => item && PP.command_run(item.ID, { turn: turn_of(s) }),
  turn_live_copy: (s) => turn_of(s) && copy(PP.live_build(turn_of(s))),
};

// A saved reply against the site's version (cut short, or doubted), said in a toast. A reply on
// its way takes what the page shows now (D11).
const turn_check_run = async (id) => {
  PP.toast("Checking the site…");
  const send = PP.state_get().sends.find((x) => x.turn === id);
  const result = send
    ? await PP.call_try("failure_resolve", { send: send.id, choice: "check" })
    : await PP.call_try("turn_check", { turn: id });
  if (!result) return;
  if (result.status === "updated") PP.toast("Updated with the site's version");
  else if (result.status === "same") PP.toast("It matches the site");
  else PP.toast(result.why, true);
};

PP.plugin_set({
  functions: {
    turn_check_run,
    plugin_update_run: update_run,
    SHEET_FNS_C: { ...PLUGIN_FNS, ...INSTALL_FNS, ...LOG_FNS, ...TURN_FNS },
  },
});
