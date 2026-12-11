"use strict";
// What the sheets' toggles, picks and text boxes write (sheets.layout), back through the app:
// Iske writes into S, mount.js hands the write here by its path under S. Typed text is kept as
// you type (ui.typed, so a redraw keeps it) and saved shortly after you stop.
// NOT TESTED, up for refinement (Gtex 2026-11-29: all PP UI on Iske, rushed for the release).

const sheet_of = (s) => (PP.sheet_top_get(s) || {}).data || {};
const apply = (op, message) => PP.apply_try(op, message);
const record_set = (collection, id, fields, message) =>
  apply((x) => PP.record_set(x, { collection, id, fields }), message);

// One timer per box (handles, not data): a save waits until typing stops.
const timers = {};
const later = (key, run) => {
  clearTimeout(timers[key]);
  timers[key] = setTimeout(run, 800);
};
const typed_save = (key, value, save) => {
  PP.typed_set(key, value);
  later(key, () => save(value));
};

// A chip line writes the labels on; one of them is picked: the one that wasn't before.
const chip_pick = (value, before) => {
  const list = [].concat(value || []);
  return list.filter((x) => x !== before).pop() || null;
};

// A setting row's write (a toggle, a choice by its label, a text or number), saved by `save`.
const field_write = (state, def, which, value, save, key) => {
  if (which === "ON") return save(!!value);
  if (which === "PICK") {
    const choice = PP.choices_get(state, def).find((c) => c.label === value);
    return choice && save(choice.value);
  }
  if (which === "TEXT")
    typed_save(key, value, (v) => save(def.type === "number" ? Number(v) : String(v)));
};

const section_write = (state, data, [list, i, which], value, S) => {
  const item = S[list] && S[list][i];
  const def = item && state.schemas.settings.find((d) => d.key === item.KEY);
  if (!def) return;
  const save = (v) =>
    apply((x) => PP.record_set(x, { collection: "settings", fields: { [def.key]: v } }));
  field_write(state, def, which, value, save, `setting:${def.key}`);
};

const plugin_setting_save = (state, id, provider, key, value) =>
  provider
    ? record_set("provider_choices", id, { settings: { [key]: value } })
    : record_set("profiles", PP.profile_get(state, PP.chat_get(state)).id, {
        plugin_settings: { [id]: { [key]: value } },
      });

const plugin_settings_write = (state, { id }, [list, i, which], value, S) => {
  const p = state.plugins.find((x) => x.id === id);
  const item = S[list] && S[list][i];
  const def = p && item && (p.manifest.settings || []).find((d) => d.key === item.KEY);
  if (!def) return;
  const provider = (p.manifest.tags || []).includes("provider");
  const save = (v) => plugin_setting_save(PP.state_get(), id, provider, def.key, v);
  field_write(state, def, which, value, save, `ps:${id}:${def.key}`);
};

// A block switched in a list: in the chat's own toggles (Quick Edit) or the block itself.
const block_flip = (state, item, on, chat) =>
  chat
    ? record_set("chats", chat.id, { own: { toggles: { [item.ID]: on } } }, `toggles: ${chat.name}`)
    : record_set("blocks", item.ID, { on });

const quick_write = (state, data, [name, i], value, S) => {
  const chat = PP.chat_get(state);
  if (name === "USE") return PP.raw_set(state, !value);
  if (name === "NAME_EDIT") return PP.typed_set("quick_rename", value);
  if (name === "PROFILE") {
    const p = state.config.profiles.find((x) => x.name === value);
    return p && PP.profile_pick(chat, p.id);
  }
  if (name === "BLOCKS" && S.BLOCKS[i]) return block_flip(state, S.BLOCKS[i], !!value, chat);
};

const plugins_reopen = (data, change) =>
  PP.ui_set((ui) => ({
    sheets: [...ui.sheets.slice(0, -1), { name: "plugins", data: { ...data, ...change } }],
  }));

const plugins_write = (state, data, [name, i], value, S) => {
  if (name === "FILTER") {
    const label = chip_pick(value, (S.FILTER || [])[0]);
    const type = PP.PLUGIN_TYPES.find(([, l]) => l === label);
    return type && plugins_reopen(data, { filter: type[0] });
  }
  if (name === "PROFILE") {
    const p = state.config.profiles.find((x) => x.name === value);
    return p && PP.ui_set(() => ({ plugins_profile: p.id }));
  }
  if (name === "SOURCES" && S.SOURCES[i])
    return record_set("sources", S.SOURCES[i].ID, { on: !!value });
  if (name === "BLOCKS" && S.BLOCKS[i]) return block_flip(state, S.BLOCKS[i], !!value, null);
};

// The Profile page: a block's toggle, or another profile picked to edit (the page shows it).
const profile_write = (state, data, [name, i], value, S) => {
  if (name === "BLOCKS" && S.BLOCKS[i]) return block_flip(state, S.BLOCKS[i], !!value, null);
  const p = name === "TITLE" && state.config.profiles.find((x) => x.name === value);
  if (p)
    PP.ui_set((ui) => ({
      sheets: [...ui.sheets.slice(0, -1), { name: "profile", data: { id: p.id } }],
    }));
};

const block_write = (state, { id }, [name], value, S) => {
  const save = (fields) => record_set("blocks", id, fields);
  const pair = (pairs, before) => pairs.find(([, l]) => l === chip_pick(value, before));
  if (name === "ON") return save({ on: !!value });
  if (name === "NAME" || name === "TEXT")
    return typed_save(`block:${id}:${name.toLowerCase()}`, value, (v) =>
      save({ [name.toLowerCase()]: v }),
    );
  if (name === "NUMBER")
    return typed_save(`block:${id}:number`, value, (v) => save({ number: Number(v) || 1 }));
  const send = name === "SEND" && pair(PP.SENDS, S.SEND);
  if (send) return save({ send: send[0] });
  const scope = name === "SCOPE" && pair(PP.SCOPES, S.SCOPE);
  if (scope) return save({ scope: scope[0] });
};

const prompt_write = (state, { id }, [name], value) => {
  if (name !== "NAME" && name !== "TEXT") return;
  const field = name.toLowerCase();
  typed_save(`prompt:${id}:${field}`, value, (v) => PP.prompt_save(state, id, { [field]: v }));
};

const credential_write = (state, data, [name, key], value) => {
  const form = state.ui.credential_form || PP.CREDENTIAL_NEW;
  const next =
    name === "WRITE_ONLY"
      ? { ...form, access: value ? "write_only" : "read_write" }
      : { ...form, [String(key).toLowerCase()]: String(value ?? "") };
  PP.ui_set(() => ({ credential_form: next }), name !== "WRITE_ONLY");
};

const log_write = (state, data, [name], value) => {
  const type = name === "TYPE" && PP.LOG_TYPES.find(([, l]) => l === value);
  if (type) PP.ui_set(() => ({ log_type: type[0] }));
};

// Make a plugin with AI: the plugin to start from (by its name) and what to include, in the page's
// own data (it reopens on them); the boxes, the AI's answer and the link, kept as typed.
const INCLUDE = { CORE: "core", LIBRARIES: "libraries", MEDIA: "media" };
const install_write = (state, data, [name], value) => {
  const picked = state.plugins.find((x) => x.manifest.name === value);
  const change =
    name === "START" ? { start: picked ? picked.id : null } : { [INCLUDE[name]]: !!value };
  if (name !== "START" && !INCLUDE[name])
    return PP.typed_set(`install:${String(name).toLowerCase()}`, value);
  PP.ui_set((ui) => {
    const top = ui.sheets[ui.sheets.length - 1];
    return { sheets: [...ui.sheets.slice(0, -1), { ...top, data: { ...data, ...change } }] };
  });
};

const WRITES = {
  section: section_write,
  plugin_settings: plugin_settings_write,
  plugin: plugin_settings_write,
  chat: (state, data, [name], value) =>
    name === "PINNED" && state.ui.chat && PP.chat_pin_set(state, state.ui.chat, !!value),
  folder: (state, { path }, path_in, value) => PP.typed_set(`folder:${path}`, value),
  models: (state, data, [name, i], value, S) =>
    name === "OPTIONS" &&
    S.OPTIONS[i] &&
    PP.model_own(state, { options: { [S.OPTIONS[i].NAME]: !!value } }),
  quick: quick_write,
  profile: profile_write,
  plugins: plugins_write,
  block: block_write,
  prompt: prompt_write,
  install: install_write,
  plugin_guide: install_write,
  credential_add: credential_write,
  log: log_write,
};

// A write under S (path without the S): to the top sheet's writer.
const sheet_write = (state, path, value, S) => {
  const sheet = PP.sheet_top_get(state);
  const write = sheet && WRITES[sheet.name];
  if (write) return write(state, sheet_of(state), path, value, S || {});
};

// A block moved in a list (Quick Edit, a profile, Plugins): the profile's order follows.
const sheet_move = (state, path, to, S) => {
  const list = path.reduce((o, k) => (o ? o[k] : undefined), S);
  const item = list && list[to];
  if (path[path.length - 1] !== "BLOCKS" || !item) return;
  return apply((x) => PP.record_move(x, { collection: "blocks", id: item.ID, index: to }));
};

PP.plugin_set({
  functions: { sheet_write, sheet_move, chip_pick, field_write, block_flip, typed_save },
});
