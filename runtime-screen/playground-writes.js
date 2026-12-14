"use strict";
// What the playground's layouts write outside S (playground-data.js's names): the chat sheet,
// the drawer's search, Quick edit's toggles, Edit profile, a section's settings by their key
// (APPEARANCE.MODE is appearance.mode), Plugins' tab, filter, profile and sources. mount.js hands each write
// here by its path.
// NOT TESTED, up for refinement (Gtex 2026-11-29: all PP UI on Iske, rushed for the release).

const record_set = (collection, id, fields, message) =>
  PP.apply_try((x) => PP.record_set(x, { collection, id, fields }), message);
const setting_save = (key) => (v) =>
  PP.apply_try((x) => PP.record_set(x, { collection: "settings", fields: { [key]: v } }));

// A setting by its data path, as a toggle, a choice by its label, or a text or number.
const setting_write = (state, [section, name], value, data) => {
  const key = `${section}.${name}`.toLowerCase();
  const def = state.schemas.settings.find((d) => d.key === key);
  if (!def) return false;
  const before = (data[section] || {})[name];
  const which = def.type === "toggle" ? "ON" : def.type === "choice" ? "PICK" : "TEXT";
  const picked = which === "PICK" ? PP.chip_pick(value, before) : value;
  PP.field_write(state, def, which, picked, setting_save(key), `setting:${key}`);
  return true;
};

// The provider is picked before there is a chat (a first start): it is then the setting for new chats.
const site_write = (state, value, data) => {
  const site = data.SITE_LIST.find((x) => x.NAME === PP.chip_pick(value, data.CHAT.SITE));
  if (site) PP.DRAWER_FNS.site_pick(state, site);
};

const chat_write = (state, name, value, data) => {
  if (name === "SITE") return site_write(state, value, data);
  const chat = PP.chat_get(state);
  if (!chat) return;
  if (name === "PINNED") return PP.chat_pin_set(state, chat.id, !!value);
  if (name === "NAME_EDIT") return PP.typed_set("rename", String(value ?? ""));
  const picked = PP.chip_pick(value, data.CHAT[name]);
  if (name === "FOLDER" && picked) {
    const folder = picked === PP.TOP_LEVEL ? "" : picked;
    PP.sheets_close();
    return PP.chats_move([chat.id], { folder }, `moved to ${picked}`);
  }
};

const profile_write = (state, a, data) => {
  const [, name, i] = a.path;
  if (name === "BLOCKS") {
    const item = data.PROFILE.BLOCKS[i];
    return item && PP.block_flip(state, item, !!a.value, null);
  }
  const p = state.config.profiles.find((x) => x.name === a.value);
  if (a.t === "pick" && p) return PP.ui_set(() => ({ plugins_profile: p.id }));
  PP.typed_set("profile_name", String(a.value ?? ""));
};

const plugins_write = (state, name, value, data) => {
  const sheet = PP.sheet_top_get(state);
  const reopen = (change) =>
    PP.ui_set((ui) => ({
      sheets: [...ui.sheets.slice(0, -1), { name: "plugins", data: { ...sheet.data, ...change } }],
    }));
  if (!sheet || sheet.name !== "plugins") return;
  const label = PP.chip_pick(value, data.PLUGINS.FILTER);
  const type = PP.PLAYGROUND_FILTERS.find(([, l]) => l === label);
  if (type) reopen({ filter: type[0] });
};

const list_write = (state, [name, i], value, data) => {
  const item = (data[name] || [])[i];
  if (!item) return;
  if (name === "BLOCKS") return PP.block_flip(state, item, !!value, PP.chat_get(state));
  if (name === "SOURCES") return record_set("sources", item.ID, { on: !!value });
};

// A write by its data path (not under S): true when it was one of these.
const root_write = (state, a, data) => {
  const [name, sub] = a.path;
  if (name === "CHAT") return (chat_write(state, sub, a.value, data), true);
  if (name === "UI" && sub === "QUERY") {
    const text = Array.isArray(a.value) ? PP.chip_pick(a.value, data.UI.QUERY) : a.value;
    return (PP.ui_set(() => ({ query: String(text ?? "") })), true);
  }
  if (name === "PROFILE") return (profile_write(state, a, data), true);
  if (name === "PLUGINS") return (plugins_write(state, sub, a.value, data), true);
  if (name === "BLOCKS" || name === "SOURCES")
    return (list_write(state, a.path, a.value, data), true);
  if (name === "API" && sub === "FOLDER") {
    PP.typed_save("setting:api.folder", a.value, setting_save("api.folder"));
    return true;
  }
  return setting_write(state, a.path, a.value, data);
};

// A chat dragged in the Chats drawer (Iske's "-- m1" lists: by its handle, or held and moved):
// into a folder's chats, into Pinned or out to the loose chats (the top level), placed before
// `before` (the chat it was dropped above; none = the end), or moved within its own list. A picked
// chat brings every picked chat along, in the order they were picked (the wireframe).
const walk = (data, path) => path.reduce((o, k) => (o == null ? o : o[k]), data);
const index_of = (ids_in, ids, before) => {
  const rest = ids_in.filter((x) => !ids.includes(x));
  return before && rest.includes(before) ? rest.indexOf(before) : rest.length;
};
const chat_drop = (item, to_path, data, before) => {
  const last = to_path[to_path.length - 1];
  if (!item || !item.ID) return;
  const state = PP.state_get();
  const sel = state.ui.selection;
  const group = sel.on && sel.ids.includes(item.ID);
  const ids = group ? sel.ids : [item.ID];
  const what = ids.length > 1 ? `${ids.length} chats` : item.NAME;
  const done = () => group && PP.ui_set(() => ({ selection: { on: false, ids: [], folders: [] } }));
  if (last === "PINNED") {
    const pinned = (walk(data, to_path) || []).map((c) => c.ID);
    const at = index_of(pinned, ids, before);
    return PP.chats_move(ids, { pinned: at }, `pinned: ${what}`).then(done);
  }
  const folder =
    last === "LOOSE" ? { PATH: "" } : last === "CHATS" && walk(data, to_path.slice(0, -1));
  if (!folder) return;
  const listed = PP.entries_get(state, folder.PATH).map((e) => e.id);
  const place = { folder: folder.PATH, index: index_of(listed, ids, before) };
  return PP.chats_move(ids, place, `moved to ${folder.PATH || "the top level"}`).then(done);
};

PP.plugin_set({ functions: { root_write, chat_drop } });
