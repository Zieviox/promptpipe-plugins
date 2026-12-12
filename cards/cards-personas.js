"use strict";
// Personas (Gtex 2026-12-12: "a section in the library called personas ... the player make and
// choose their own personas"; D47 to D50): who you are in a chat. A persona is a `Library_Item` of
// type "persona", its data `{ name, pronouns, description, picture }`. Settings' persona goes
// with every chat (the setting `user.persona`, its id); a chat can use another one from Quick
// edit (`persona` in the chat's data for this plugin; a chat not made yet keeps it in the State,
// `persona_new`). A card's {{user}} becomes the persona's name. Its text goes right above the
// card's text, from this plugin's block (Gtex: "a panel above the card for persona instead of a
// block"). Your messages start with its picture and name.

const ID = "cards";

const persona_list = (state) =>
  (state.library || []).filter((i) => i.plugin === ID && i.type === "persona");

const persona_find = (state, id) => (id && persona_list(state).find((i) => i.id === id)) || null;

// The persona a chat picked ("" when it uses Settings' persona).
const chat_persona_id_get = (state, chat) => {
  const own = chat && PP.chat_data_get(state, chat.id, ID);
  if (own) return own.persona || "";
  const fresh = !chat || !state.turns.some((t) => t.chat === chat.id);
  return fresh ? state.persona_new || "" : "";
};

// The persona a chat uses: its own pick, else Settings' persona; null when there is none.
const persona_get = (state, chat) =>
  persona_find(state, chat_persona_id_get(state, chat)) ||
  persona_find(state, PP.setting_get(state, "user.persona"));

// {{user}}: the chat's persona's name. With no persona, the name set before personas came
// (Settings › Your name, D23), else "User".
const user_name_get = (state, chat) =>
  (persona_get(state, chat) || {}).name || PP.setting_get(state, "user.name") || "User";

// The persona a chat uses from now on ("": Settings' persona), kept with the chat's data (its
// cards stay), or in the State for the chat not made yet.
const chat_persona_set = (chat, id) => {
  if (!chat) return PP.state_set((s) => ({ ...s, persona_new: id }));
  return PP.apply_try((s) => {
    const own = PP.chat_data_get(s, chat.id, ID) || { cards: PP.chat_card_list(s, chat) };
    return PP.chat_data_set(s, chat.id, ID, { ...own, persona: id });
  }, "the chat's persona");
};

// Settings' persona: the one every chat uses unless it picked its own.
const persona_default_set = (id) =>
  PP.apply_try(
    (s) => PP.record_set(s, { collection: "settings", fields: { "user.persona": id } }),
    "your persona",
  );

// What a persona sends: who the user is, then its description, with {{user}} and {{char}}
// filled in (`character`: the chat's card's name, if it has one).
const persona_text_build = (item, character) => {
  const { name, pronouns, description } = item.data;
  const who = pronouns ? `${name} (${pronouns})` : name;
  const text = PP.macro_format(description, character || "the character", name).trim();
  return [`[The user is ${who}]`, text].filter(Boolean).join("\n");
};

// The persona as a detail of this plugin's block: a reminder can send it again (D42).
const persona_detail_build = (state, chat, character) => {
  const item = persona_get(state, chat);
  if (!item) return null;
  return { key: "persona", name: "Persona", text: persona_text_build(item, character), on: true };
};

// Who you are beside your messages: the persona's name and picture (the name's first letter
// when it has none). No persona: none (the screen says "You").
const persona_caption_get = (input, { chat }) => {
  const item = persona_get(PP.state_get(), chat);
  if (!item) return input;
  return { name: item.name, picture: item.data.picture || item.name.slice(0, 1).toUpperCase() };
};

// A persona added to the library; gives its id. `data`: { name, pronouns, description, picture }.
const persona_create = async (data) => {
  const id = PP.id_create();
  const fields = { name: data.name, type: "persona", plugin: ID, data };
  await PP.apply_try(
    (s) => PP.record_create(s, { collection: "library", id, fields }),
    `persona added: ${data.name}`,
  );
  return id;
};

// A persona changed: `change` gets its data and gives the new data.
const persona_set = (id, change) =>
  PP.apply_try((s) => {
    const item = persona_find(s, id);
    const data = change(item.data);
    return PP.record_set(s, { collection: "library", id, fields: { name: data.name, data } });
  }, "persona changed");

const persona_delete = (id) =>
  PP.apply_try((s) => PP.record_delete(s, { collection: "library", id }), "persona deleted");

PP.plugin_set({
  hooks: { persona_get: persona_caption_get },
  functions: {
    persona_list,
    persona_find,
    persona_get,
    persona_user_name_get: user_name_get,
    chat_persona_id_get,
    chat_persona_set,
    persona_default_set,
    persona_detail_build,
    persona_create,
    persona_set,
    persona_delete,
  },
});
