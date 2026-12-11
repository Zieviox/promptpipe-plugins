"use strict";
// What the card screens' taps do (cards.layout), and the commands the dialogs run when saved.

const sheet_data_get = (state) => (PP.sheet_top_get(state) || {}).data || {};

const BLANK = {
  name: "New card",
  description: "",
  personality: "",
  scenario: "",
  first_mes: "",
  mes_example: "",
  creator_notes: "",
  system_prompt: "",
  post_history_instructions: "",
  alternate_greetings: [],
  tags: [],
  creator: "",
  character_version: "",
  extensions: {},
  character_book: { extensions: {}, entries: [] },
};

const label_get = (key) =>
  (({ name: { label: "Name" }, first_mes: { label: "Opening" } })[key] || {}).label ||
  PP.card_fields_get().find((f) => f.key === key).label;

const card_get = (state, id) => PP.card_find(state, id).data;

// ---------- the library ----------

const card_open = (state, item) => PP.sheet_open("Card", { id: item.ID });

const card_add = async () => {
  const id = await PP.card_create({ format: "V3", data: structuredClone(BLANK) }, "");
  PP.sheet_open("Card", { id });
};

const card_copy = async (state) => {
  const card = card_get(state, sheet_data_get(state).id);
  const data = { ...structuredClone(card.data), name: `${card.data.name} (copy)` };
  const id = await PP.card_create({ format: card.format, data }, card.picture || "");
  PP.sheet_open("Card", { id });
};

const card_delete_open = (state) => {
  const card = card_get(state, sheet_data_get(state).id);
  PP.dialog_open({
    title: `Delete “${card.data.name}” from the library?`,
    choices: [["yes", "Delete"]],
    command: "card_delete_run",
    data: { id: sheet_data_get(state).id },
  });
};

const card_export = (format) => async (state) => {
  const card = card_get(state, sheet_data_get(state).id);
  await PP.call_send("clipboard_write", { text: PP.card_format(card, format) });
  PP.toast(`Copied the card as ${format} JSON`);
};

// ---------- a card's fields and lorebook ----------

const card_field_open = (state, item) =>
  PP.dialog_open({
    title: label_get(item.KEY),
    value: String(card_get(state, item.CARD).data[item.KEY] ?? ""),
    ok: "Save",
    command: "card_field_save",
    data: { card: item.CARD, key: item.KEY },
  });

const field_save = (state, { card, key, value }) =>
  PP.card_set(card, (c) => ({ ...c, data: { ...c.data, [key]: value } }));

const entry_list_set = (c, change) => ({
  ...c,
  data: { ...c.data, character_book: { ...c.data.character_book, entries: change(PP.lorebook_entry_list(c)) } },
});

const entry_add = async (state) => {
  const id = sheet_data_get(state).id;
  const blank = { name: "New entry", keys: [], content: "", enabled: true, constant: false, extensions: {} };
  await PP.card_set(id, (c) => entry_list_set(c, (list) => [...list, { ...blank, insertion_order: list.length }]));
  PP.sheet_open("Card entry", { id, index: PP.lorebook_entry_list(card_get(PP.state_get(), id)).length - 1 });
};

const entry_open = (state, item) => PP.sheet_open("Card entry", { id: item.CARD, index: item.INDEX });

const entry_field_open = (key) => (state) => {
  const { id, index } = sheet_data_get(state);
  const e = PP.lorebook_entry_list(card_get(state, id))[index];
  const value = key === "keys" ? (e.keys || []).join(", ") : String(e[key] ?? "");
  PP.dialog_open({
    title: { name: "Entry name", keys: "Keys, separated by commas", content: "Text it adds" }[key],
    value,
    ok: "Save",
    command: "card_entry_save",
    data: { id, index, key },
  });
};

const entry_save = (state, { id, index, key, value }) => {
  const set = key === "keys" ? value.split(",").map((k) => k.trim()).filter(Boolean) : value;
  const patch = (list) => list.map((e, i) => (i === index ? { ...e, [key]: set } : e));
  return PP.card_set(id, (c) => entry_list_set(c, patch));
};

const entry_toggle_set = (key) => (state) => {
  const { id, index } = sheet_data_get(state);
  const flip = (e) => ({ ...e, [key]: key === "enabled" ? e.enabled === false : !e.constant });
  return PP.card_set(id, (c) => entry_list_set(c, (list) => list.map((e, i) => (i === index ? flip(e) : e))));
};

const entry_delete = async (state) => {
  const { id, index } = sheet_data_get(state);
  await PP.card_set(id, (c) => entry_list_set(c, (list) => list.filter((e, i) => i !== index)));
  PP.sheet_close();
};

// ---------- this chat's card ----------

const chat_card_build = (card) => ({ card, fields_off: [], lorebook_off: false });

const chat_card_list_open = () => PP.sheet_open("Pick a card");

const chat_card_add = async (state, item) => {
  await PP.chat_card_set(PP.chat_get(state), [chat_card_build(item.ID)]);
  PP.sheet_close();
};

const chat_card_remove = async (state) => {
  await PP.chat_card_set(PP.chat_get(state), []);
  PP.sheet_close();
};

const card_chat_add = (state) => PP.chat_card_set(PP.chat_get(state), [chat_card_build(sheet_data_get(state).id)]).then(() => PP.toast("This chat uses it now"));

const chat_card_toggle_set = (key) => (u) =>
  key === "lorebook"
    ? { ...u, lorebook_off: !u.lorebook_off }
    : { ...u, fields_off: (u.fields_off || []).includes(key) ? u.fields_off.filter((k) => k !== key) : [...(u.fields_off || []), key] };

const card_field_set = (state, item) =>
  PP.chat_card_item_set(state, PP.chat_get(state), item.CARD, chat_card_toggle_set(item.KEY));

// ---------- adding cards from files ----------

const card_save = async (state) => {
  const [first, ...rest] = sheet_data_get(state).cards;
  await PP.card_create(first.card, first.picture);
  PP.sheet_close();
  PP.toast(`Added “${first.card.data.name}” to the library`);
  if (rest.length) PP.sheet_open("Card preview", { cards: rest });
};

const card_import_close = (state) => {
  const [, ...rest] = sheet_data_get(state).cards;
  PP.sheet_close();
  if (rest.length) PP.sheet_open("Card preview", { cards: rest });
};

PP.plugin_set({
  screen: {
    data: (state) => PP.card_screen_get(state),
    functions: {
      card_open,
      card_add,
      card_copy,
      card_delete_open,
      card_export_v3: card_export("V3"),
      card_export_v2: card_export("V2"),
      card_field_open,
      card_entry_add: entry_add,
      card_entry_open: entry_open,
      card_entry_name: entry_field_open("name"),
      card_entry_keys: entry_field_open("keys"),
      card_entry_content: entry_field_open("content"),
      card_entry_always: entry_toggle_set("constant"),
      card_entry_on: entry_toggle_set("enabled"),
      card_entry_delete: entry_delete,
      chat_card_list_open,
      chat_card_add,
      chat_card_remove,
      card_chat_add,
      card_field_set,
      card_save,
      card_import_close,
      card_import: () => PP.card_import(),
    },
  },
  commands: [
    { id: "card_field_save", label: "Save a card's field", place: "", key: "", run: field_save },
    { id: "card_entry_save", label: "Save a lorebook entry", place: "", key: "", run: entry_save },
    {
      id: "card_delete_run",
      label: "Delete a card",
      place: "",
      key: "",
      run: async (state, { id }) => {
        await PP.card_delete(id);
        PP.sheet_close();
      },
    },
  ],
});
