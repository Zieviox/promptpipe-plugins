"use strict";
// The persona screens' data and taps (cards.layout; D47 to D50): the Library's Personas section,
// a persona's page, the pick list, the preview of a persona that comes in, Quick edit's persona
// for this chat (above the card), and "You are" at the top of Settings. Bringing personas in: a
// SillyTavern personas file (its backup: `personas`, `persona_descriptions`, `default_persona`)
// with the persona pictures picked with it, by their file names. Export writes the same file.

const BLANK = { name: "New persona", pronouns: "", description: "", picture: "" };

const LABELS = { name: "Name", pronouns: "Pronouns", description: "Description" };

const sheet_data_get = (state) => (PP.sheet_top_get(state) || {}).data || {};

const picture_get = (item) => item.data.picture || item.name.slice(0, 1).toUpperCase();

const excerpt_get = (text) => {
  const one = String(text || "")
    .replace(/\s+/g, " ")
    .trim();
  return one.length > 70 ? `${one.slice(0, 70)}…` : one || "No description";
};

// ---------- the data ----------

const item_build = (state, item) => {
  const chosen = item.id === PP.setting_get(state, "user.persona");
  const head = [item.data.pronouns, chosen && "Every chat"].filter(Boolean).join(" · ");
  return {
    ID: item.id,
    NAME: item.name,
    SUB: head
      ? `${head} · ${excerpt_get(item.data.description)}`
      : excerpt_get(item.data.description),
    PIC: picture_get(item),
  };
};

// Quick edit's persona for this chat: the one it uses, and whether it is the chat's own pick.
const chat_build = (state) => {
  const chat = PP.chat_get(state);
  const item = PP.persona_get(state, chat);
  if (!item) return { NONE: true, NAME: "", PIC: "", SUB: "" };
  const own = !!PP.persona_find(state, PP.chat_persona_id_get(state, chat));
  const sub = own ? "This chat's own persona" : "Your persona in Settings";
  return { NONE: false, NAME: item.name, PIC: picture_get(item), SUB: sub };
};

const page_build = (state, { id }) => {
  const item = PP.persona_find(state, id);
  if (!item) return { GONE: true };
  const mine = id === PP.setting_get(state, "user.persona");
  return {
    GONE: false,
    NAME: item.name,
    PICTURE: item.data.picture || "",
    SUB: [item.data.pronouns, `${PP.words_text_get(PP.words_get(item.data.description))}`]
      .filter(Boolean)
      .join(" · "),
    PRONOUNS: item.data.pronouns || "None",
    DESCRIPTION: excerpt_get(item.data.description),
    MINE: mine,
    MINE_TEXT: "Each chat uses this persona, unless the chat picks another in Quick edit.",
  };
};

const preview_build = (state, { personas }) => {
  const p = personas[0];
  const clash = PP.persona_list(state).some((i) => i.name === p.name);
  return {
    NAME: p.name,
    PICTURE: p.picture || "",
    SUB: [p.pronouns, p.file, p.picture_error && `No picture: ${p.picture_error}.`]
      .filter(Boolean)
      .join(" · "),
    DESCRIPTION: String(p.description || "") || "No description",
    CLASH: clash ? "A persona with this name is in the library. The library keeps both." : "",
    LEFT: personas.length > 1 ? `${personas.length - 1} more after this one` : "",
  };
};

const sheet_build = (state, top) => {
  const name = (top || {}).name;
  if (name === "Persona") return { PAGE: page_build(state, top.data || {}) };
  if (name === "Persona preview") return { PREVIEW: preview_build(state, top.data) };
  return {};
};

// "You are: Akari" at the top of Settings (D47); with no persona, the name {{user}} gets.
const settings_persona_build = (state) => {
  const item = PP.persona_find(state, PP.setting_get(state, "user.persona"));
  return {
    YOU_ARE: `You are: ${item ? item.name : PP.persona_user_name_get(state, null)}`,
    PIC: item ? picture_get(item) : "",
  };
};

const screen_get = (state) => {
  const list = PP.persona_list(state).map((i) => item_build(state, i));
  const top = PP.sheet_top_get(state) || {};
  const for_chat = top.name === "Pick a persona" && !!(top.data || {}).chat;
  return {
    PERSONAS: {
      LIST: list,
      ...settings_persona_build(state),
      CHAT: chat_build(state),
      FOR_CHAT: for_chat,
      PICK_TITLE: for_chat ? "Which persona does this chat use?" : "Which persona is yours?",
      PICK_DEFAULT: `Your persona in Settings (${(PP.persona_get(state, null) || {}).name || "none"})`,
      ...sheet_build(state, top),
    },
  };
};

// ---------- the taps ----------

const persona_open = (state, item) => PP.sheet_open("Persona", { id: item.ID });

const persona_add = async () =>
  PP.sheet_open("Persona", { id: await PP.persona_create({ ...BLANK }) });

const persona_chat_open = (state) => {
  const item = PP.persona_get(state, PP.chat_get(state));
  return item && PP.sheet_open("Persona", { id: item.id });
};

const field_open = (key) => (state) => {
  const { id } = sheet_data_get(state);
  PP.dialog_open({
    title: LABELS[key],
    value: String(PP.persona_find(state, id).data[key] || ""),
    ok: "Save",
    command: "persona_field_save",
    data: { id, key },
  });
};

const field_save = (state, { id, key, value }) =>
  PP.persona_set(id, (d) => ({ ...d, [key]: key === "name" ? value.trim() || d.name : value }));

const picture_import = async (state) => {
  const { id } = sheet_data_get(state);
  const [file] = (await PP.call_send("picker_open", { types: ["image/*"], many: false })) || [];
  if (!file) return;
  try {
    const picture = await PP.card_picture_create(PP.base64_decode(file.data));
    await PP.persona_set(id, (d) => ({ ...d, picture }));
  } catch (error) {
    PP.toast(`${file.name}: no picture could be made (${error.message})`, true);
  }
};

const picture_remove = (state) =>
  PP.persona_set(sheet_data_get(state).id, (d) => ({ ...d, picture: "" }));

const persona_default_save = async (state) => {
  await PP.persona_default_set(sheet_data_get(state).id);
  PP.toast("Each chat uses this persona now, unless it picks another");
};

const persona_chat_save = async (state) => {
  await PP.chat_persona_set(PP.chat_get(state), sheet_data_get(state).id);
  PP.toast("This chat uses this persona now");
};

const persona_copy = async (state) => {
  const item = PP.persona_find(state, sheet_data_get(state).id);
  const id = await PP.persona_create({ ...item.data, name: `${item.name} (copy)` });
  PP.sheet_open("Persona", { id });
};

const delete_open = (state) => {
  const { id } = sheet_data_get(state);
  PP.dialog_open({
    title: `Delete “${PP.persona_find(state, id).name}” from the library?`,
    choices: [["yes", "Delete"]],
    command: "persona_delete_run",
    data: { id },
  });
};

const delete_run = async (state, { id, choice }) => {
  if (choice && choice !== "yes") return;
  await PP.persona_delete(id);
  PP.sheet_close();
};

// The pick list: from Settings it sets your persona; from Quick edit, this chat's.
const persona_list_open = (chat) => () => PP.sheet_open("Pick a persona", { chat });

const persona_value_set = async (state, item) => {
  const { chat } = sheet_data_get(state);
  if (chat) await PP.chat_persona_set(PP.chat_get(state), item.ID);
  else await PP.persona_default_set(item.ID);
  PP.sheet_close();
};

const persona_value_remove = async (state) => {
  await PP.chat_persona_set(PP.chat_get(state), "");
  PP.sheet_close();
};

PP.plugin_set({
  functions: { persona_screen_get: screen_get, persona_sheet_data_get: sheet_data_get },
  screen: {
    data: screen_get,
    functions: {
      persona_open,
      persona_add,
      persona_chat_open,
      persona_name_open: field_open("name"),
      persona_pronouns_open: field_open("pronouns"),
      persona_description_open: field_open("description"),
      persona_picture_pick: picture_import,
      persona_picture_remove: picture_remove,
      persona_default_use: persona_default_save,
      persona_chat_use: persona_chat_save,
      persona_copy,
      persona_delete_open: delete_open,
      persona_pick_default: persona_list_open(false),
      persona_pick_chat: persona_list_open(true),
      persona_pick: persona_value_set,
      persona_pick_clear: persona_value_remove,
    },
  },
  commands: [
    {
      id: "persona_field_save",
      label: "Save a persona's field",
      place: "",
      key: "",
      run: field_save,
    },
    { id: "persona_delete_run", label: "Delete a persona", place: "", key: "", run: delete_run },
  ],
});
