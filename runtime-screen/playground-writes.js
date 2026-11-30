"use strict";
// What the playground's layouts write outside S (playground-data.js's names): the chat sheet,
// the drawer's search, Quick edit's switches, Edit profile, a section's settings by their key
// (LOOK.MODE is look.mode), Plugins' tab, filter, profile and sources. mount.js hands each write
// here by its path.
// NOT TESTED, up for refinement (Gtex 2026-11-29: all PP UI on Iske, rushed for the release).

const record_set = (collection, id, fields, message) =>
  PP.apply_try((x) => PP.record_set(x, { collection, id, fields }), message);
const setting_save = (key) => (v) =>
  PP.apply_try((x) => PP.record_set(x, { collection: "settings", fields: { [key]: v } }));

// A setting by its data path, as a switch, a choice by its label, or a text or number.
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

const chat_write = (state, name, value, data) => {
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
  const site = name === "SITE" && data.SITE_LIST.find((x) => x.NAME === picked);
  if (site) PP.SITE_FNS.site_pick(state, site);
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
  if (name === "TAB") return reopen({ tab: value === "Library" ? "catalogue" : "profile" });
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

// A chat dragged by its handle in the Chats drawer (Iske's "+ m1" lists): into a folder's
// chats, into Pinned (at its place) or out to the loose chats (the top level).
const walk = (data, path) => path.reduce((o, k) => (o == null ? o : o[k]), data);
const chat_drop = (data, from_path, pos, to_path, at) => {
  const item = (walk(data, from_path) || [])[pos];
  const last = to_path[to_path.length - 1];
  if (!item || !item.ID) return;
  if (last === "PINNED") return PP.chats_move([item.ID], { pinned: at }, `pinned: ${item.NAME}`);
  if (last === "LOOSE") return PP.chats_move([item.ID], { folder: "" }, `moved to the top level`);
  const folder = last === "CHATS" && walk(data, to_path.slice(0, -1));
  if (folder) PP.chats_move([item.ID], { folder: folder.PATH }, `moved to ${folder.PATH}`);
};

PP.plugin_set({ functions: { root_write, chat_drop } });
