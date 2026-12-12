"use strict";
// Lorebooks (D34): the lorebooks you keep, and each card's own, in the Library's Lorebooks
// section; New, Import (a SillyTavern World Info file, or a card spec lorebook) and Export (World
// Info files); a lorebook's entries on its page. A chat uses a lorebook you keep from Quick edit
// (cards-chat.js), the same way as its card.

const sheet_data_get = (state) => PP.card_sheet_data_get(state);

const card_get = (state, id) => PP.card_find(state, id).data;

// ---------- World Info files ----------

// A World Info entry (SillyTavern: `key`, `comment`, `disable`, `order`) as a card spec entry.
const world_info_entry_parse = (e, i) => ({
  name: e.comment || "",
  keys: e.key || e.keys || [],
  content: e.content || "",
  enabled: e.disable !== true && e.enabled !== false,
  constant: e.constant === true,
  insertion_order: e.order ?? e.insertion_order ?? i,
  extensions: { world_info: e },
});

// A card spec entry as a World Info entry.
const world_info_entry_format = (e, i) => ({
  ...((e.extensions || {}).world_info || {}),
  uid: i,
  key: e.keys || [],
  keysecondary: e.secondary_keys || [],
  comment: e.name || e.comment || "",
  content: e.content || "",
  constant: e.constant === true,
  selective: false,
  order: e.insertion_order ?? i,
  position: 0,
  disable: e.enabled === false,
});

// The entries of a lorebook file: World Info (`entries` keyed by number) or a card spec lorebook
// (`entries` a list), alone or inside a card.
const lorebook_parse = (json) => {
  const book = json.entries ? json : (json.data || json).character_book || {};
  if (Array.isArray(book.entries)) return book.entries;
  if (book.entries && typeof book.entries === "object")
    return Object.values(book.entries).map(world_info_entry_parse);
  throw new Error("This is not a lorebook (World Info or a card's lorebook).");
};

const world_info_format = (item) => {
  const entries = PP.lorebook_entry_list(item.data).map(world_info_entry_format);
  return JSON.stringify(
    { entries: Object.fromEntries(entries.map((e, i) => [String(i), e])) },
    null,
    2,
  );
};

const lorebook_write = (item) => {
  const path = `lorebooks/${PP.card_file_name_get(item.name)}.json`;
  return PP.card_export_write(path, new TextEncoder().encode(world_info_format(item)));
};

// ---------- the Lorebooks section ----------

const lorebook_add = () =>
  PP.dialog_open({
    title: "Name of the new lorebook",
    value: "",
    ok: "Create",
    command: "lorebook_create_run",
  });

const lorebook_create_run = async (state, { value }) => {
  const id = await PP.lorebook_create(String(value || "").trim() || "New lorebook", []);
  PP.sheet_open("Card", { id });
};

const lorebook_import = async () => {
  const files = await PP.call_send("picker_open", { types: ["application/json"], many: true });
  for (const file of files || []) {
    const name = file.name.replace(/\.json$/i, "");
    try {
      const json = JSON.parse(new TextDecoder().decode(PP.base64_decode(file.data)));
      await PP.lorebook_create(json.name || name, lorebook_parse(json));
      PP.toast(`Added the lorebook “${json.name || name}”`);
    } catch (error) {
      PP.toast(`${file.name}: ${error.message}`, true);
    }
  }
};

const lorebook_list_export = async (state) => {
  const items = [...PP.lorebook_list(state), ...PP.card_list(state)].filter(
    (i) => PP.lorebook_entry_list(i.data).length,
  );
  try {
    for (const item of items) await lorebook_write(item);
    PP.toast(`Saved ${items.length} lorebooks in the export folder, in lorebooks`);
  } catch (error) {
    PP.toast(`Export: ${error.message}`, true);
  }
};

// On a card's or a lorebook's page: its entries into a World Info file, or a file's entries added.
const lorebook_export = (state) =>
  lorebook_write(PP.card_find(state, sheet_data_get(state).id))
    .then(() => PP.toast("Saved in the export folder, in lorebooks"))
    .catch((error) => PP.toast(`Export: ${error.message}`, true));

const entry_import = async (state) => {
  const { id } = sheet_data_get(state);
  const [file] =
    (await PP.call_send("picker_open", { types: ["application/json"], many: false })) || [];
  if (!file) return;
  try {
    const added = lorebook_parse(JSON.parse(new TextDecoder().decode(PP.base64_decode(file.data))));
    await PP.card_set(id, (c) => entry_list_set(c, (list) => [...list, ...added]));
    PP.toast(`Added ${added.length} entries`);
  } catch (error) {
    PP.toast(`${file.name}: ${error.message}`, true);
  }
};

// A lorebook's name, on its page.
const lorebook_rename = (state) => {
  const { id } = sheet_data_get(state);
  const value = card_get(state, id).data.name;
  PP.dialog_open({
    title: "Name of the lorebook",
    value,
    ok: "Save",
    command: "card_field_save",
    data: { card: id, key: "name" },
  });
};

// ---------- entries ----------

const entry_list_set = (c, change) => ({
  ...c,
  data: {
    ...c.data,
    character_book: { ...c.data.character_book, entries: change(PP.lorebook_entry_list(c)) },
  },
});

const entry_add = async (state) => {
  const id = sheet_data_get(state).id;
  const blank = {
    name: "New entry",
    keys: [],
    content: "",
    enabled: true,
    constant: false,
    extensions: {},
  };
  await PP.card_set(id, (c) =>
    entry_list_set(c, (list) => [...list, { ...blank, insertion_order: list.length }]),
  );
  PP.sheet_open("Card entry", {
    id,
    index: PP.lorebook_entry_list(card_get(PP.state_get(), id)).length - 1,
  });
};

const entry_open = (state, item) =>
  PP.sheet_open("Card entry", { id: item.CARD, index: item.INDEX });

const ENTRY_TITLES = {
  name: "Entry name",
  keys: "Keys, with commas between them",
  content: "Text it adds",
};

const entry_field_open = (key) => (state) => {
  const { id, index } = sheet_data_get(state);
  const e = PP.lorebook_entry_list(card_get(state, id))[index];
  const value = key === "keys" ? (e.keys || []).join(", ") : String(e[key] ?? "");
  PP.dialog_open({
    title: ENTRY_TITLES[key],
    value,
    ok: "Save",
    command: "card_entry_save",
    data: { id, index, key },
  });
};

const entry_save = (state, { id, index, key, value }) => {
  const set =
    key === "keys"
      ? value
          .split(",")
          .map((k) => k.trim())
          .filter(Boolean)
      : value;
  const patch = (list) => list.map((e, i) => (i === index ? { ...e, [key]: set } : e));
  return PP.card_set(id, (c) => entry_list_set(c, patch));
};

const entry_toggle_set = (key) => (state) => {
  const { id, index } = sheet_data_get(state);
  const flip = (e) => ({ ...e, [key]: key === "enabled" ? e.enabled === false : !e.constant });
  return PP.card_set(id, (c) =>
    entry_list_set(c, (list) => list.map((e, i) => (i === index ? flip(e) : e))),
  );
};

const entry_delete = async (state) => {
  const { id, index } = sheet_data_get(state);
  await PP.card_set(id, (c) => entry_list_set(c, (list) => list.filter((e, i) => i !== index)));
  PP.sheet_close();
};

PP.plugin_set({
  functions: { lorebook_parse, lorebook_world_info_format: world_info_format },
  screen: {
    functions: {
      lorebook_add,
      lorebook_import,
      lorebook_list_export,
      lorebook_export,
      entry_import,
      lorebook_rename,
      card_entry_add: entry_add,
      card_entry_open: entry_open,
      card_entry_name: entry_field_open("name"),
      card_entry_keys: entry_field_open("keys"),
      card_entry_content: entry_field_open("content"),
      card_entry_always: entry_toggle_set("constant"),
      card_entry_on: entry_toggle_set("enabled"),
      card_entry_delete: entry_delete,
    },
  },
  commands: [
    {
      id: "lorebook_create_run",
      label: "Create a lorebook",
      place: "",
      key: "",
      run: lorebook_create_run,
    },
    { id: "card_entry_save", label: "Save a lorebook entry", place: "", key: "", run: entry_save },
  ],
});
