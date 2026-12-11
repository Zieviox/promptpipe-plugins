"use strict";
// The cards, kept in the app's library (one `Library_Item` of type "card" each), and which cards a
// chat uses: the chat's own list (its data for this plugin), or, for a chat not made yet and the
// first message of a new one, the list picked in the blank chat (a library item of type "default").
// A use is { card, fields_off, lorebook_off }.

const ID = "cards";

const items_get = (state, type) =>
  (state.library || []).filter((i) => i.plugin === ID && i.type === type);

const card_list = (state) => items_get(state, "card");

const card_find = (state, id) => card_list(state).find((i) => i.id === id) || null;

const library_run = (operation, message) => PP.apply_try(operation, message);

// A card read from a file, with its small picture, added to the library; gives its id.
const card_create = async (card, picture) => {
  const id = PP.id_create();
  const fields = { name: card.data.name, type: "card", plugin: ID, data: { ...card, picture } };
  await library_run((s) => PP.record_create(s, { collection: "library", id, fields }), `card added: ${card.data.name}`);
  return id;
};

// A card changed: `change` gets the card (`{ format, data, picture }`) and gives the new one.
const card_set = (id, change) =>
  library_run((s) => {
    const item = (s.library || []).find((i) => i.id === id);
    const data = change(item.data);
    return PP.record_set(s, { collection: "library", id, fields: { name: data.data.name, data } });
  }, "card changed");

const card_delete = (id) =>
  library_run((s) => PP.record_delete(s, { collection: "library", id }), "card deleted");

const chat_turn_list = (state, chat) => state.turns.filter((t) => t.chat === chat);

const default_get = (state) => ((items_get(state, "default")[0] || {}).data || {}).cards || [];

// The cards a chat uses. `chat`: its record, or null for a chat not made yet. A chat that has
// said nothing of its own and has at most its first message starts with the blank chat's pick.
const chat_card_list = (state, chat) => {
  if (!chat) return default_get(state);
  const own = PP.chat_data_get(state, chat.id, ID);
  if (own) return own.cards;
  return chat_turn_list(state, chat.id).length <= 1 ? default_get(state) : [];
};

const default_set = (uses) =>
  library_run((s) => {
    const old = items_get(s, "default")[0];
    const fields = { name: "New chats", type: "default", plugin: ID, data: { cards: uses } };
    return old
      ? PP.record_set(s, { collection: "library", id: old.id, fields })
      : PP.record_create(s, { collection: "library", id: PP.id_create(), fields });
  }, "card for new chats");

// Which cards a chat uses, saved in the chat (or as the blank chat's pick).
const chat_card_set = (chat, uses) =>
  chat
    ? library_run((s) => PP.chat_data_set(s, chat.id, ID, { cards: uses }), "cards used by this chat")
    : default_set(uses);

// A use changed one way: `change` gets it and gives the new one.
const chat_card_item_set = (state, chat, card, change) =>
  chat_card_set(chat, chat_card_list(state, chat).map((u) => (u.card === card ? change(u) : u)));

PP.plugin_set({
  functions: {
    card_list,
    card_find,
    card_create,
    card_set,
    card_delete,
    chat_card_list,
    chat_card_set,
    chat_card_item_set,
  },
});
