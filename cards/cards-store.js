"use strict";
// The cards and lorebooks, kept in the app's library (one `Library_Item` each, of type "card" or
// "lorebook"), and what a chat uses: the chat's own data for this plugin, `{ cards: [use] }`. A
// use is `{ card, toggles, opening, opened }`: `card` the item's id (a card or a lorebook),
// `toggles` only the toggles changed in this chat (D38), `opening` the greeting picked (D40),
// `opened` true once the opening went with the chat's first message (D39). A chat not made yet
// keeps its pick in the State (`cards_new`) until its first message makes it a chat.
// A lorebook item's data has the card's shape with no fields: `{ format: "Lorebook", data: { name,
// character_book }, off }`, so it sends the same way.

const ID = "cards";

const item_list = (state, type) =>
  (state.library || []).filter((i) => i.plugin === ID && i.type === type);

const card_list = (state) => item_list(state, "card");

const lorebook_list = (state) => item_list(state, "lorebook");

// A card or a lorebook of this plugin, by its id.
const card_find = (state, id) =>
  (state.library || []).find((i) => i.plugin === ID && i.id === id) || null;

const library_run = (operation, message) => PP.apply_try(operation, message);

// A card added to the library (`card`: { format, data }, with its picture); gives its id.
const card_create = async (card, picture, type = "card") => {
  const id = PP.id_create();
  const data = { ...card, picture: picture || "", off: card.off || [] };
  const fields = { name: card.data.name, type, plugin: ID, data };
  await library_run(
    (s) => PP.record_create(s, { collection: "library", id, fields }),
    `${type} added: ${card.data.name}`,
  );
  return id;
};

// A lorebook added to the library: its name and its entries (the card spec's `character_book`
// entries); gives its id.
const lorebook_create = (name, entries) =>
  card_create(
    { format: "Lorebook", data: { name, character_book: { name, entries } } },
    "",
    "lorebook",
  );

// A PNG card's own file, kept for "Export as PNG" (D40): `cards/<id>.png` in the app's folder.
const card_path_get = (id) => `cards/${id}.png`;

const card_file_write = (id, base64) =>
  PP.call_send("file_write", {
    root: "app",
    path: card_path_get(id),
    data: base64,
    encoding: "base64",
  });

const card_file_read = async (id) => {
  const files = await PP.call_send("file_read", {
    root: "app",
    path: card_path_get(id),
    encoding: "base64",
  }).catch(() => []);
  return files && files[0] ? PP.base64_decode(files[0].data) : null;
};

// A card changed: `change` gets the card (`{ format, data, picture, off }`) and gives the new one.
const card_set = (id, change) =>
  library_run((s) => {
    const item = (s.library || []).find((i) => i.id === id);
    const data = change(item.data);
    return PP.record_set(s, { collection: "library", id, fields: { name: data.data.name, data } });
  }, "card changed");

const card_delete = (id) =>
  library_run((s) => PP.record_delete(s, { collection: "library", id }), "card deleted");

// A use saved by an older version ({ fields_off, lorebook_off }) as today's ({ toggles }).
const card_use_read = (use) => {
  if (use.toggles || !(use.fields_off || use.lorebook_off)) return use;
  const off = [...(use.fields_off || []), ...(use.lorebook_off ? ["lorebook"] : [])];
  return { card: use.card, toggles: Object.fromEntries(off.map((k) => [k, false])) };
};

// The cards a chat uses. `chat`: its record, or null for a chat not made yet. A chat with no
// data of its own and no saved message yet still has the blank chat's pick.
const chat_card_list = (state, chat) => {
  const own = chat && PP.chat_data_get(state, chat.id, ID);
  if (own) return own.cards.map(card_use_read);
  const fresh = !chat || !state.turns.some((t) => t.chat === chat.id);
  return fresh ? state.cards_new || [] : [];
};

// Which cards a chat uses, saved with the chat (its persona stays), or kept for the chat not
// made yet.
const chat_card_set = (chat, uses) =>
  chat
    ? library_run((s) => {
        const own = PP.chat_data_get(s, chat.id, ID) || {};
        return PP.chat_data_set(s, chat.id, ID, { ...own, cards: uses });
      }, "the chat's card")
    : PP.state_set((s) => ({ ...s, cards_new: uses }));

// A use changed one way: `change` gets it and gives the new one.
const chat_card_item_set = (state, chat, card, change) =>
  chat_card_set(
    chat,
    chat_card_list(state, chat).map((u) => (u.card === card ? change(u) : u)),
  );

// The first message of a chat: the blank chat's picks (its cards and persona, D48) go with the
// chat, and each use is marked `opened` (its opening goes with this message, D39).
const chat_card_save = (state, chat) => {
  if (!chat) return;
  const own = PP.chat_data_get(state, chat.id, ID);
  const uses = own ? own.cards.map(card_use_read) : state.cards_new || [];
  const persona = own ? own.persona : state.persona_new;
  if (!own) PP.state_set((s) => ({ ...s, cards_new: [], persona_new: "" }));
  if ((!uses.length || uses.every((u) => u.opened)) && (own || !persona)) return;
  const opened = uses.map((u) => ({ ...u, opened: true }));
  const data = { ...(own || {}), cards: opened, ...(persona ? { persona } : {}) };
  return library_run((s) => PP.chat_data_set(s, chat.id, ID, data), "the chat's card");
};

PP.plugin_set({
  functions: {
    card_list,
    lorebook_list,
    card_find,
    card_create,
    lorebook_create,
    card_file_write,
    card_file_read,
    card_set,
    card_delete,
    chat_card_list,
    chat_card_set,
    chat_card_item_set,
    chat_card_save,
  },
});
