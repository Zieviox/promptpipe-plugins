"use strict";
// What the taps on a card's page and in the Characters section do (cards.layout), and the
// commands the dialogs run when you save. The chat's card: cards-chat.js. Lorebooks:
// cards-lorebooks.js.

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
  key === "name" ? "Name" : PP.card_fields_get().find((f) => f.key === key).label;

const card_get = (state, id) => PP.card_find(state, id).data;

const command_add = (id, label, run) => ({ id, label, place: "", key: "", run });

// ---------- the Characters section (D34) ----------

const card_open = (state, item) => PP.sheet_open("Card", { id: item.ID || item.CARD });

const card_add = async () => {
  const id = await PP.card_create({ format: "V3", data: structuredClone(BLANK) }, "");
  PP.sheet_open("Card", { id });
};

// The app folder's export folder, as the phone's file manager shows it (Gtex 2026-12-12: the
// toast must say where the file went).
const export_folder_get = (part) => {
  const app = PP.state_get().app || {};
  return `${app.app_folder || "the app folder"}/export/${part}`;
};

// A file in the app's export folder; gives where it went, for the toast.
const export_write = async (path, bytes) => {
  const data = PP.base64_encode(bytes);
  const r = await PP.call_send("file_write", {
    root: "app",
    path: `export/${path}`,
    data,
    encoding: "base64",
  });
  if (!r || !r.revision)
    throw new Error(`export/${path} was changed outside the app. Move it, then export again.`);
  return export_folder_get(path);
};

// The name of a card's file: its name with only letters, digits, spaces, dashes and dots.
const file_name_get = (name) =>
  String(name)
    .replace(/[^\p{L}\p{N} ._-]/gu, "")
    .trim() || "card";

// ---------- export (D40) ----------

// A picture for a PNG card when the card came as JSON: its picture, else a plain square.
const png_create = async (picture) => {
  const canvas = new OffscreenCanvas(384, 384);
  const g = canvas.getContext("2d");
  g.fillStyle = "#3a3a3a";
  g.fillRect(0, 0, 384, 384);
  if (picture)
    g.drawImage(await createImageBitmap(await (await fetch(picture)).blob()), 0, 0, 384, 384);
  return new Uint8Array(await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer());
};

const card_png_get = async (id, card) => {
  const own = await PP.card_file_read(id);
  return PP.card_png_write(own || (await png_create(card.picture)), card);
};

const card_export_run = async (id, card, format) => {
  const name = file_name_get(card.data.name);
  if (format === "PNG") return export_write(`cards/${name}.png`, await card_png_get(id, card));
  const text = PP.card_format(card, format);
  return export_write(`cards/${name}.${format.toLowerCase()}.json`, new TextEncoder().encode(text));
};

const card_export = (format) => async (state) => {
  const { id } = sheet_data_get(state);
  try {
    PP.toast(`Saved: ${await card_export_run(id, card_get(state, id), format)}`);
  } catch (error) {
    PP.toast(`Export: ${error.message}`, true);
  }
};

// The section's Export: every card as a PNG card.
const card_list_export = async (state) => {
  const cards = PP.card_list(state);
  try {
    for (const item of cards) await card_export_run(item.id, item.data, "PNG");
    PP.toast(`Saved ${cards.length} cards in ${export_folder_get("cards")}`);
  } catch (error) {
    PP.toast(`Export: ${error.message}`, true);
  }
};

// ---------- a card's page (D40) ----------

const card_copy = async (state) => {
  const card = card_get(state, sheet_data_get(state).id);
  const data = { ...structuredClone(card.data), name: `${card.data.name} (copy)` };
  const type = PP.card_find(state, sheet_data_get(state).id).type;
  const id = await PP.card_create(
    { format: card.format, data, off: card.off },
    card.picture || "",
    type,
  );
  PP.sheet_open("Card", { id });
};

const card_delete_open = (state) => {
  const { id } = sheet_data_get(state);
  PP.dialog_open({
    title: `Delete “${card_get(state, id).data.name}” from the library?`,
    choices: [["yes", "Delete"]],
    command: "card_delete_run",
    data: { id },
  });
};

const card_delete_run = async (state, { id, choice }) => {
  if (choice && choice !== "yes") return;
  await PP.card_delete(id);
  PP.sheet_close();
};

// A toggle on the card's page sets what the card sends by default (D38).
const card_default_set = (state, item) =>
  PP.card_set(item.CARD, (c) => {
    const off = c.off || [];
    return {
      ...c,
      off: off.includes(item.KEY) ? off.filter((k) => k !== item.KEY) : [...off, item.KEY],
    };
  });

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

// ---------- the openings ----------

const opening_text_get = (data, index) =>
  index ? (data.alternate_greetings || [])[index - 1] : data.first_mes;

const opening_open = (state, item) =>
  PP.dialog_open({
    title: item.INDEX ? `Opening ${item.INDEX + 1}` : "Opening",
    value: String(opening_text_get(card_get(state, item.CARD).data, item.INDEX) ?? ""),
    ok: "Save",
    command: "card_opening_save",
    data: { card: item.CARD, index: item.INDEX },
  });

const opening_save = (state, { card, index, value }) =>
  PP.card_set(card, (c) => {
    if (!index) return { ...c, data: { ...c.data, first_mes: value } };
    const others = [...(c.data.alternate_greetings || [])];
    others[index - 1] = value;
    return { ...c, data: { ...c.data, alternate_greetings: others } };
  });

const opening_add = (state) => {
  const id = sheet_data_get(state).id;
  const data = card_get(state, id).data;
  const index = 1 + (data.alternate_greetings || []).length;
  PP.dialog_open({
    title: `Opening ${index + 1}`,
    value: "",
    ok: "Add",
    command: "card_opening_save",
    data: { card: id, index },
  });
};

// ---------- a card that comes in (D41) ----------

const card_save = async (state) => {
  const [first, ...rest] = sheet_data_get(state).cards;
  const id = await PP.card_create(first.card, first.picture);
  if (first.png) await PP.card_file_write(id, first.png).catch(() => null);
  PP.sheet_close();
  PP.toast(`Added “${first.card.data.name}” to the library`);
  PP.card_preview_open(rest);
};

const card_import_close = (state) => {
  const [, ...rest] = sheet_data_get(state).cards;
  PP.sheet_close();
  PP.card_preview_open(rest);
};

PP.plugin_set({
  functions: {
    card_sheet_data_get: sheet_data_get,
    card_export_write: export_write,
    card_export_folder_get: export_folder_get,
    card_file_name_get: file_name_get,
  },
  screen: {
    data: (state) => PP.card_screen_get(state),
    functions: {
      card_open,
      card_add,
      card_list_export,
      card_import: () => PP.card_import(),
      card_link_open: () => PP.card_link_open(),
      card_copy,
      card_delete_open,
      card_default_set,
      card_field_open,
      card_opening_open: opening_open,
      card_opening_add: opening_add,
      card_export_png: card_export("PNG"),
      card_export_v3: card_export("V3"),
      card_export_v2: card_export("V2"),
      card_save,
      card_import_close,
    },
  },
  commands: [
    command_add("card_field_save", "Save a card's field", field_save),
    command_add("card_opening_save", "Save a card's opening", opening_save),
    command_add("card_delete_run", "Delete a card", card_delete_run),
  ],
});
