"use strict";
// The sheets' data (sheets.layout): for the top sheet, its own names under S, made from the State
// and the sheet's data. Ported from the old sheets.js, which drew each one with Preact.
// NOT TESTED, up for refinement (Gtex 2026-11-29: all PP UI on Iske, rushed for the release).

const typed = (state, key, fallback) => PP.typed_get(state, key, fallback);
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const time_format = (iso) =>
  new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });

// What a sheet reads when it opens (the page's models, the history, the log): loaded once into
// ui.loads under a key starting with the sheet's name (opening the sheet again reads it again);
// undefined while it's on its way. ui.loading only stops a second read starting meanwhile.
const load_get = (state, key, load) => {
  const loads = state.ui.loads || {};
  if (!(key in loads) && !(PP.ui_get().loading || []).includes(key)) {
    PP.ui_set((ui) => ({ loading: [...(ui.loading || []), key] }), true);
    Promise.resolve()
      .then(load)
      .catch((e) => ({ error: e.message }))
      .then((value) => {
        PP.ui_set((ui) => ({
          loads: { ...(ui.loads || {}), [key]: value },
          loading: (ui.loading || []).filter((k) => k !== key),
        }));
      });
  }
  return loads[key];
};
const load_clear = (key) =>
  PP.ui_set((ui) => ({
    loads: Object.fromEntries(Object.entries(ui.loads || {}).filter(([k]) => !k.startsWith(key))),
  }));

// ---------- settings ----------

const GROUPS = [
  ["Profiles", "Each profile's blocks, in the order they're sent", "profiles"],
  ["Plugins", "Install, update and remove plugins", "plugins"],
  ["Library", "Prompts, characters, lorebooks and personas you keep", "prompts"],
  ["Provider", "Model, the site page, pages at once, waiting", "provider"],
  ["Appearance", "Theme, accent, quick actions", null],
  ["Chats and Storage", "Chat folder, move chats, storage check", null],
  ["Git", "History and backup", null],
  ["Credentials", "API keys, tokens, passwords", "credentials"],
  ["Import and Export", "Profiles, prompts, name clashes", null],
  ["Local API", "Address, token, folder", null],
  ["Troubleshooting", "Reset, safe mode, logs", null],
  ["Help", "Shortcuts, quick start", null],
];

const choices_get = (state, def) => {
  const tagged = (tag) =>
    state.plugins
      .filter((p) => (p.manifest.tags || []).includes(tag))
      .map((p) => ({ value: p.id, label: p.manifest.name }));
  if (def.key === "appearance.scale")
    return [70, 85, 100, 115, 130].map((v) => ({ value: v, label: `${v}%` }));
  if (def.choices) return def.choices;
  const from = def.choices_from;
  if (from === "profiles")
    return state.config.profiles.map((p) => ({ value: p.id, label: p.name }));
  if (from === "providers") return tagged("provider");
  if (from === "themes") return [{ value: "", label: "None" }, ...tagged("theme")];
  if (from === "screens") return tagged("ui");
  return [];
};

// One setting as a form row, by its type: a toggle, a choice (by its label), a text or number.
const field_get = (state, def, value, key) => {
  const choice = def.type === "choice" || def.key === "appearance.scale";
  const choices = choice ? choices_get(state, def) : [];
  const picked = choices.find((c) => c.value === value);
  return {
    KEY: def.key,
    LABEL: def.label,
    SUB: def.description || "",
    NOTE: def.type === "toggle" ? "" : def.description || "",
    IS_TOGGLE: def.type === "toggle",
    ON: !!value,
    IS_CHOICE: choice,
    CHOICES: choices.map((c) => ({ NAME: c.label })),
    PICK: picked ? picked.label : String(value ?? ""),
    IS_TEXT: !choice && def.type !== "toggle",
    TEXT: typed(state, key, String(value ?? "")),
  };
};

const settings_get = (state) => {
  const updates = ((state.catalogue && state.catalogue.updates) || []).length;
  return {
    TITLE: "Settings",
    ITEMS: GROUPS.map(([name, sub, sheet]) => ({
      NAME: name,
      SUB: sub,
      SHEET: sheet || "section",
      BADGE: name === "Plugins" && updates ? String(updates) : "",
    })),
  };
};

const section_get = (state, { name }) => ({
  TITLE: name,
  FIELDS: state.schemas.settings
    .filter((d) => d.section === name && !d.hidden)
    .map((d) => field_get(state, d, PP.setting_get(state, d.key), `setting:${d.key}`)),
  EXTRAS: [
    ...PP.section_extras_get(state, name),
    ...(PP.plugin_commands || [])
      .filter((c) => c.place === `Settings › ${name}`)
      .map((c) => ({ NAME: c.label, SUB: "", ID: `command:${c.id}` })),
  ],
});

// ---------- the chat, folders, moving ----------

const folder_of = (file) => (file.includes("/") ? file.slice(0, file.lastIndexOf("/")) : "");
const commands_at = (place) =>
  (PP.plugin_commands || [])
    .filter((c) => c.place === place)
    .map((c) => ({ NAME: c.label, ID: c.id }));

const chat_sheet_get = (state) => {
  const chat = PP.chat_get(state);
  if (!chat) return { TITLE: "Chat", NONE: true };
  const pinned = ((state.folders.find((f) => f.id === "") || {}).pinned || []).includes(chat.id);
  const count = state.turns.filter((t) => t.chat === chat.id).length;
  const folder = folder_of(chat.file);
  return {
    TITLE: "Chat",
    NONE: false,
    NAME: chat.name,
    TAGS: (chat.tags || []).map((t) => ({ NAME: `#${t}`, TAG: t })),
    PINNED: pinned,
    FOLDER_TEXT: folder ? `In ${folder}` : "Top level",
    COMMANDS: commands_at("Chat"),
    SAVED_TEXT: `Saved ${time_format(chat.updated || chat.created || PP.time_get())} · ${plural(count, "message")}`,
  };
};

const folder_sheet_get = (state, { path }) => {
  const count = state.chats.filter((c) => c.file.startsWith(`${path}/`)).length;
  const name = path.split("/").pop();
  return {
    TITLE: name,
    NAME_EDIT: typed(state, `folder:${path}`, name),
    COUNT_TEXT: count ? `Its ${plural(count, "chat")} move to the top level` : "It's empty",
  };
};

const move_get = (state) => ({
  TITLE: "Move to folder",
  FOLDERS: [
    { NAME: "Top level (no folder)", PATH: "" },
    ...PP.folder_list(state).map((f) => ({ NAME: f, PATH: f })),
  ],
});

// ---------- the site's model, the provider ----------

const models_list_get = (read, model) =>
  read.models.map((m) => ({
    NAME: m,
    SUB: m === read.model ? "On the page now" : "",
    ON: m === (model || read.model),
  }));

const models_get = (state) => {
  const chat = PP.chat_get(state);
  const read = load_get(state, "models", () => PP.call_send("model_list", { chat }));
  const base = { TITLE: "Model and Options", MODELS: [], OPTIONS: [], FAILED: false };
  if (!read) return { ...base, STATUS: "Reading the site's model list…" };
  if (read.error) return { ...base, STATUS: `Couldn't read the page: ${read.error}`, FAILED: true };
  const options = PP.options_get(state, chat);
  const none = `Couldn't read the model list. Pick it on the site itself. On the page now: ${read.model || "?"}`;
  return {
    ...base,
    STATUS: read.models.length ? "" : none,
    MODELS: models_list_get(read, PP.model_get(state, chat)),
    OPTIONS: read.options.map((o) => ({
      NAME: o.name,
      SUB: o.found ? "" : "Not found on the page",
      ON: !!(options[o.name] ?? o.on),
    })),
  };
};

const provider_get = (state) => ({
  TITLE: "Provider settings",
  PROFILE: PP.profile_get(state, PP.chat_get(state)).name,
  MODEL: PP.model_get(state, PP.chat_get(state)) || "As the site has it",
  COMMANDS: ["site_link", "site_import", "site_newest", "site_decode"].map((id) => ({
    NAME: PP.COMMANDS.find((c) => c.id === id).label,
    ID: id,
  })),
});

PP.plugin_set({
  functions: {
    load_get,
    load_clear,
    field_get,
    choices_get,
    plural,
    sheet_parts_a: {
      settings: settings_get,
      section: section_get,
      chat: chat_sheet_get,
      folder: folder_sheet_get,
      move: move_get,
      models: models_get,
      provider: provider_get,
    },
  },
});
