"use strict";
// Folders: every folder, and a folder's entries in your order (what the chats' moves fill in).
// Moved from the old lists.js; the Chats drawer's data is in screen-data.js.

// Every folder: those holding chats, and the Folder records (made empty, or holding your order).
const folder_list = (state) =>
  [
    ...new Set([
      ...state.chats.map((c) => c.file.slice(0, Math.max(0, c.file.lastIndexOf("/")))),
      ...state.folders.map((f) => f.id),
    ]),
  ]
    .filter(Boolean)
    .sort();

// A folder's order filled in from what's shown (leaving out `ids`), so an index into the shown
// list is an index into the order.
const order_fill = (state, path, ids = []) => {
  const order = entries_get(state, path)
    .map((e) => e.id)
    .filter((id) => !ids.includes(id));
  const record = state.folders.find((f) => f.id === path) || { id: path, order: [], pinned: [] };
  return {
    ...state,
    folders: [...state.folders.filter((f) => f.id !== path), { ...record, order }],
  };
};

// A folder's entries in your order; what you never placed: folders by name, then chats newest first.
const entries_get = (state, path) => {
  const record = state.folders.find((f) => f.id === path) || { order: [] };
  const pinned = (state.folders.find((f) => f.id === "") || { pinned: [] }).pinned || [];
  const in_folder = (file) =>
    (file.includes("/") ? file.slice(0, file.lastIndexOf("/")) : "") === path;
  const chats = state.chats.filter((c) => in_folder(c.file) && !pinned.includes(c.id));
  const prefix = path ? `${path}/` : "";
  const folders = folder_list(state)
    .filter((f) => f.startsWith(prefix) && f !== path)
    .map((f) => prefix + f.slice(prefix.length).split("/")[0]);
  const all = [...new Set(folders)]
    .map((f) => ({ folder: f, id: f }))
    .concat(chats.map((c) => ({ chat: c, id: c.id })));
  const known = record.order
    .map((id) => all.find((e) => e.id === id || e.folder === `${path ? `${path}/` : ""}${id}`))
    .filter(Boolean);
  const rest = all
    .filter((e) => !known.includes(e))
    .sort((a, b) =>
      a.folder && b.folder
        ? a.folder.localeCompare(b.folder)
        : a.folder
          ? -1
          : b.folder
            ? 1
            : (b.chat.updated || "").localeCompare(a.chat.updated || ""),
    );
  return [...known, ...rest];
};

PP.plugin_set({ functions: { folder_list, order_fill, entries_get } });
