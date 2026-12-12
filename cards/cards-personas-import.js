"use strict";
// Personas in and out (D49): a SillyTavern personas file (the backup its Persona Management
// saves: `personas` maps a picture's file name to a name, `persona_descriptions` the same file
// name to `{ description, title }`, `default_persona` one file name) with the persona pictures
// picked with it, matched by file name. Each persona goes to the preview ("Persona preview")
// before it is added. Export writes the same file and a PNG picture for each persona, in the
// export folder's `personas`.

const json_read = (bytes) => {
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
};

// A SillyTavern personas file as personas ({ name, pronouns, description, avatar }); null when it
// is not one.
const persona_file_read = (data) => {
  if (!data || typeof data.personas !== "object" || !data.personas) return null;
  const notes = data.persona_descriptions || {};
  return Object.entries(data.personas).map(([avatar, name]) => ({
    name: String(name || avatar),
    pronouns: "",
    description: String((notes[avatar] || {}).description || ""),
    avatar,
  }));
};

// A persona's picture: the picked picture with its file name, made like a card's picture.
const picture_add = async (persona, pictures) => {
  const bytes = pictures[persona.avatar];
  if (!bytes) return persona;
  return PP.card_picture_create(bytes).then(
    (picture) => ({ ...persona, picture }),
    (error) => ({ ...persona, picture_error: String((error && error.message) || error) }),
  );
};

// The personas in the files picked; a JSON file that is not a personas file says so.
const files_read = async (files) => {
  const bytes = files.map((f) => ({ name: f.name, bytes: PP.base64_decode(f.data) }));
  const pictures = Object.fromEntries(
    bytes.filter((f) => !/\.json$/i.test(f.name)).map((f) => [f.name, f.bytes]),
  );
  const found = [];
  for (const f of bytes.filter((x) => /\.json$/i.test(x.name))) {
    const personas = persona_file_read(json_read(f.bytes));
    if (!personas) PP.toast(`${f.name}: not a SillyTavern personas file`, true);
    for (const p of personas || []) found.push(await picture_add({ ...p, file: f.name }, pictures));
  }
  return found;
};

const preview_open = (personas) =>
  personas.length && PP.sheet_open("Persona preview", { personas });

const persona_import = async () => {
  const types = ["application/json", "image/*"];
  const files = await PP.call_send("picker_open", { types, many: true });
  const found = await files_read(files || []);
  if ((files || []).length && !found.length) PP.toast("No personas in the files picked", true);
  preview_open(found);
};

// ---------- the preview ----------

const persona_save = async (state) => {
  const [first, ...rest] = PP.persona_sheet_data_get(state).personas;
  const { name, pronouns, description, picture } = first;
  await PP.persona_create({ name, pronouns, description, picture: picture || "" });
  PP.sheet_close();
  PP.toast(`Added “${name}” to the library`);
  preview_open(rest);
};

const persona_import_close = (state) => {
  const [, ...rest] = PP.persona_sheet_data_get(state).personas;
  PP.sheet_close();
  preview_open(rest);
};

// ---------- export ----------

// A persona's picture as PNG bytes (a data URL drawn on a 384 px square).
const png_get = async (picture) => {
  const canvas = new OffscreenCanvas(384, 384);
  const bitmap = await createImageBitmap(await (await fetch(picture)).blob());
  canvas.getContext("2d").drawImage(bitmap, 0, 0, 384, 384);
  return new Uint8Array(await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer());
};

// Each persona with the file name of its picture, as SillyTavern names a persona.
const persona_picture_list_build = (items) =>
  items.map((item) => ({ item, avatar: `${PP.card_file_name_get(item.name)}-${item.id}.png` }));

// The SillyTavern personas file for these personas.
const persona_file_build = (pairs, chosen) => {
  const mine = pairs.find((p) => p.item.id === chosen);
  return {
    personas: Object.fromEntries(pairs.map((p) => [p.avatar, p.item.name])),
    persona_descriptions: Object.fromEntries(
      pairs.map((p) => [p.avatar, { description: p.item.data.description || "", title: "" }]),
    ),
    default_persona: mine ? mine.avatar : null,
  };
};

const persona_list_export = async (state) => {
  const pairs = persona_picture_list_build(PP.persona_list(state));
  const file = persona_file_build(pairs, PP.setting_get(state, "user.persona"));
  try {
    const text = new TextEncoder().encode(JSON.stringify(file, null, 2));
    const where = await PP.card_export_write("personas/personas.json", text);
    for (const { item, avatar } of pairs.filter((p) => p.item.data.picture))
      await PP.card_export_write(`personas/${avatar}`, await png_get(item.data.picture));
    PP.toast(`Saved ${pairs.length} personas: ${where}`);
  } catch (error) {
    PP.toast(`Export: ${error.message}`, true);
  }
};

PP.plugin_set({
  functions: { persona_preview_open: preview_open },
  screen: {
    functions: { persona_import, persona_save, persona_import_close, persona_list_export },
  },
});
