"use strict";
// The plugin sheets' data (sheets.layout): Plugins (Profile and Catalogue tabs), the Plugin
// Guide, a plugin, its settings, installing, credentials. Ported from the old sheets.js.
// NOT TESTED, up for refinement (Gtex 2026-11-29: all PP UI on Iske, rushed for the release).

const TYPES = [
  ["all", "All"],
  ["provider", "Providers"],
  ["plugin", "Message"],
  ["theme", "Themes"],
  ["passive", "Passive"],
];
const type_get = (tags = []) =>
  tags.includes("runtime")
    ? "runtime"
    : ["provider", "theme", "passive"].find((t) => tags.includes(t)) || "plugin";
// A plugin's type by its tags, in words: Provider, Theme, Passive or Plugin.
const TYPE_NAMES = [
  ["provider", "Provider"],
  ["theme", "Theme"],
  ["passive", "Passive"],
];
const type_format = (tags) =>
  (TYPE_NAMES.find(([tag]) => (tags || []).includes(tag)) || [null, "Plugin"])[1];
const copy_format = (p) => p.copy.replace("_", "-");

const catalogue_get = (state) =>
  state.catalogue || PP.load_get(state, "plugins:catalogue", () => PP.catalogue_load(state));

const installed_item = (p, updates) => ({
  NAME: p.manifest.name,
  SUB: `${type_format(p.manifest.tags)} · ${p.manifest.version} · ${copy_format(p)}${p.status !== "loaded" ? ` · ${p.status.replace("_", " ")}` : ""}`,
  UPDATE: updates.some((u) => u.id === p.id) ? "Update" : "",
  ID: p.id,
});

// The profile you're editing (ui.plugins_profile) and its blocks.
const plugins_profile_get = (state) => {
  const editing =
    state.config.profiles.find((p) => p.id === state.ui.plugins_profile) ||
    PP.profile_get(state, PP.chat_get(state));
  return {
    PROFILES: PP.profiles_list_get(state),
    PROFILE: editing.name,
    PROFILE_ID: editing.id,
    BLOCKS: PP.blocks_get(state, editing, null),
  };
};

const offers_get = (catalogue, shown) =>
  ((catalogue && catalogue.offers) || [])
    .filter((o) => !o.installed && shown(o.tags))
    .map((o, i) => ({
      NAME: o.name,
      SUB: `${type_format(o.tags)} · ${o.version}${o.app_too_old ? ` · needs app ${o.min_app}` : ""}`,
      INDEX: i,
      KEY: `${o.source.id}/${o.id}`,
    }));

const sources_get = (state) =>
  state.config.sources.map((src) => ({
    NAME: src.url.replace("https://github.com/", ""),
    SUB: `Key ${src.key.slice(0, 8)}…`,
    ON: !!src.on,
    ID: src.id,
  }));

const plugins_catalogue_get = (state, filter) => {
  const catalogue = catalogue_get(state);
  const updates = (catalogue && catalogue.updates) || [];
  const shown = (tags) =>
    filter === "all" ? type_get(tags) !== "runtime" : type_get(tags) === filter;
  const runtime = state.plugins.filter((p) => type_get(p.manifest.tags) === "runtime");
  return {
    UPDATES: updates.length ? String(updates.length) : "",
    UPDATES_TEXT: PP.plural(updates.length, "update"),
    TYPES: TYPES.map(([, l]) => ({ NAME: l })),
    FILTER: [(TYPES.find(([k]) => k === filter) || TYPES[0])[1]],
    INSTALLED: state.plugins
      .filter((p) => shown(p.manifest.tags))
      .map((p) => installed_item(p, updates)),
    LOADED: !!catalogue,
    OFFERS: offers_get(catalogue, shown),
    FAILED: ((catalogue && catalogue.failed) || []).map((f) => ({
      NAME: `Couldn't load ${f.source.url}`,
      SUB: f.error.message,
    })),
    SOURCES: sources_get(state),
    RUNTIME: filter === "all" ? runtime.map((p) => installed_item(p, updates)) : [],
  };
};

const plugins_get = (state, { filter = "all" }) => ({
  TITLE: "Plugins",
  ...plugins_profile_get(state),
  ...plugins_catalogue_get(state, filter),
});

const guide_text_get = (state) => {
  const text = PP.load_get(state, "plugin_guide", () =>
    fetch("/docs/PLUGINS.md").then((r) => (r.ok ? r.text() : "Guide not found.")),
  );
  return typeof text === "string" ? text : "Loading…";
};

// Make a plugin with AI: start from a new plugin, or from any plugin (built-in ones too) to
// export it or have an AI change it. `start` in the sheet's data is the picked one's id.
const NEW_PLUGIN = "A new plugin";
// What Copy for AI would paste, in tokens (about 4 characters each), read once per choice.
const size_get = (state, o) => {
  const key = `plugin_guide:size:${[o.plugin, o.core, o.libraries, o.media].join(":")}`;
  const text = PP.load_get(state, key, () =>
    PP.call_send("plugin_text_build", o).then((r) => r.text),
  );
  if (typeof text !== "string") return "Counting…";
  return `About ${Math.max(1, Math.round(text.length / 4000))}k tokens to paste`;
};

const plugin_guide_get = (state, data, title) => {
  const picked = state.plugins.find((x) => x.id === data.start);
  const names = state.plugins.map((x) => x.manifest.name).sort((a, b) => a.localeCompare(b));
  const o = { plugin: picked && picked.id, core: !!data.core };
  const both = { ...o, libraries: o.core && !!data.libraries, media: o.core && !!data.media };
  const exports = !!picked || o.core;
  return {
    TITLE: title,
    HINT: picked
      ? `Copy the plugin guide and ${picked.manifest.name}'s files, paste them into an AI, then say what to change. Or export them as a zip.`
      : "Copy the plugin guide and a request, paste them into an AI, then say what the plugin should do. Claude (claude.ai) writes these well, even on the free plan.",
    STARTS: [NEW_PLUGIN, ...names].map((NAME) => ({ NAME })),
    START: picked ? picked.manifest.name : NEW_PLUGIN,
    PICKED: !!picked,
    CORE: o.core,
    LIBRARIES: both.libraries,
    MEDIA: both.media,
    EXPORTS: exports,
    SIZE: exports ? size_get(state, both) : "",
    GUIDE: guide_text_get(state),
    ANSWER: PP.typed_get(state, "install:answer", ""),
    LINK: PP.typed_get(state, "install:link", ""),
  };
};

const plugin_flags_get = (state, p) => ({
  GUIDE: !!p.manifest.guide,
  SETTINGS: (p.manifest.settings || []).length > 0,
  UPDATE: ((state.catalogue && state.catalogue.updates) || []).some((u) => u.id === p.id),
  PREVIOUS: p.other_copies.length > 0,
  COPYABLE: p.copy === "built_in" && !state.app.safe_mode,
  REMOVABLE: p.copy !== "built_in",
  BUILT_IN: p.copy === "built_in",
});

const plugin_get = (state, { id }) => {
  const p = state.plugins.find((x) => x.id === id);
  if (!p) return { TITLE: "Plugin", HERE: false };
  const m = p.manifest;
  return {
    TITLE: m.name,
    HERE: true,
    NAME: m.name,
    SUB: `${type_format(m.tags)} · version ${m.version} · ${copy_format(p)}`,
    ERROR: p.error || "",
    OUTSIDE: p.status === "changed_outside",
    DESCRIPTION: m.description || "",
    ...plugin_flags_get(state, p),
    ...plugin_offers_get(state, id),
  };
};

// What the plugin adds, on its own page: its settings (for this chat's profile) and its commands.
const plugin_offers_get = (state, id) => {
  const commands = (PP.plugin_commands || []).filter((c) => c.plugin === id && c.place);
  return {
    FIELDS: plugin_settings_get(state, { id }).FIELDS,
    COMMANDS: commands.map((c) => ({ NAME: c.label, ID: c.id })),
    HAS_COMMANDS: commands.length > 0,
  };
};

const plugin_settings_get = (state, { id }) => {
  const p = state.plugins.find((x) => x.id === id);
  if (!p) return { TITLE: "Settings", FIELDS: [] };
  const chat = PP.chat_get(state);
  return {
    TITLE: `${p.manifest.name} · settings`,
    FIELDS: (p.manifest.settings || [])
      .filter((d) => !d.hidden)
      .map((d) =>
        PP.field_get(state, d, PP.plugin_setting_get(state, chat, id, d.key), `ps:${id}:${d.key}`),
      ),
  };
};

const credentials_get = (state) => ({
  TITLE: "Credentials",
  CREDENTIALS: state.credentials.map((c) => ({
    NAME: c.name,
    SUB: [
      c.access === "read_write" ? "read-write" : "write-only",
      (c.hosts || []).join(", "),
      `…${c.last4}`,
      ...(c.tags || []).map((t) => `#${t}`),
    ]
      .filter(Boolean)
      .join(" · "),
  })),
});

const FORM_NEW = { access: "write_only", header: "Authorization", prefix: "Bearer" };
const credential_add_get = (state) => {
  const form = state.ui.credential_form || FORM_NEW;
  const keys = ["name", "value", "hosts", "header", "prefix", "tags"];
  return {
    TITLE: "Add a credential",
    FORM: Object.fromEntries(keys.map((k) => [k.toUpperCase(), form[k] || ""])),
    WRITE_ONLY: form.access !== "read_write",
  };
};

PP.plugin_set({
  functions: {
    PLUGIN_TYPES: TYPES,
    CREDENTIAL_NEW: FORM_NEW,
    sheet_parts_c: {
      plugins: plugins_get,
      plugin_guide: (state, data) => plugin_guide_get(state, data, "Make a plugin with AI"),
      plugin: plugin_get,
      plugin_settings: plugin_settings_get,
      install: (state, data) => plugin_guide_get(state, data, "Install a plugin"),
      credentials: credentials_get,
      credential_add: credential_add_get,
    },
  },
});
