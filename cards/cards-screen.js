"use strict";
// The card screens' data (cards.layout): the Characters and Lorebooks sections of the Library
// (D34), a card's page (D40), an entry's page, the preview of a card that comes in (D41), the pick
// lists, and the chat's card in Quick edit (D36). A picture is its address, else the name's
// first letter (D35).

const LONG = 1500; // words: above this a card is "long" (11-07 SPEC)
const LORE_LONG = 2500; // words: above this a lorebook is "long" (11-28 cut)

const excerpt_get = (text) => {
  const one = String(text || "")
    .replace(/\s+/g, " ")
    .trim();
  return one.length > 70 ? `${one.slice(0, 70)}…` : one || "Empty";
};

const picture_get = (item) => item.data.picture || "" || item.name.slice(0, 1).toUpperCase();

const entries_text_get = (n) => `${n} lorebook ${n === 1 ? "entry" : "entries"}`;

// "1,200 words · 9 lorebook entries", for a card or a lorebook.
const item_summary_get = (item) => {
  const n = PP.lorebook_entry_list(item.data).length;
  if (item.type === "lorebook")
    return `${entries_text_get(n)} · ${PP.words_text_get(PP.lorebook_words_get(item.data))}`;
  return PP.card_summary_get(item.data);
};

const item_build = (item) => ({
  ID: item.id,
  NAME: item.name,
  SUB: item_summary_get(item),
  PIC: picture_get(item),
  LORE: item.type === "lorebook",
});

// ---------- Quick edit: this chat's card (D36, D38) ----------

const toggle_build = (item, use, f) => ({
  CARD: item.id,
  KEY: f.key,
  NAME: f.label,
  SUB: PP.words_text_get(PP.words_get(item.data.data[f.key])),
  ON: PP.toggle_get(item.data, use, f.key),
});

const toggles_build = (item, use) => {
  const fields = PP.card_fields_get().filter((f) => item.data.data[f.key]);
  const n = PP.lorebook_entry_list(item.data).length;
  const lore = n
    ? [
        {
          ...toggle_build(item, use, { key: "lorebook", label: "Lorebook" }),
          SUB: entries_text_get(n),
        },
      ]
    : [];
  return [...fields.map((f) => toggle_build(item, use, f)), ...lore];
};

const chat_build = (state) => {
  const uses = PP.chat_card_list(state, PP.chat_get(state));
  const list = uses
    .map((use) => ({ use, item: PP.card_find(state, use.card) }))
    .filter((u) => u.item)
    .map(({ use, item }) => ({ ...item_build(item), FIELDS: toggles_build(item, use) }));
  return { LIST: list, NONE: !list.some((i) => !i.LORE) };
};

// ---------- a card's page (D40) ----------

const field_build = (item, f) => ({
  CARD: item.id,
  KEY: f.key,
  NAME: f.label,
  SUB: `${PP.words_text_get(PP.words_get(item.data.data[f.key]))} · ${excerpt_get(item.data.data[f.key])}`,
  ON: PP.toggle_get(item.data, {}, f.key),
});

const opening_list_build = (item) => {
  const data = item.data.data;
  const all = [data.first_mes, ...(data.alternate_greetings || [])];
  return all.map((text, i) => ({
    CARD: item.id,
    INDEX: i,
    NAME: i ? `Opening ${i + 1}` : "Opening",
    SUB: `${PP.words_text_get(PP.words_get(text))} · ${excerpt_get(text)}`,
  }));
};

const entry_item_build = (item, e, index) => {
  const keys = e.constant ? "Always on" : (e.keys || []).join(", ") || "No keys";
  const off = e.enabled === false ? " · Off" : "";
  return {
    CARD: item.id,
    INDEX: index,
    NAME: PP.entry_name_get(e),
    SUB: `${keys} · ${PP.words_text_get(PP.words_get(e.content))}${off}`,
  };
};

// About how many words go with each message: the fields that are on, and the always-on entries.
const send_words_text_get = (item) => {
  const fields = PP.card_fields_get().filter((f) => PP.toggle_get(item.data, {}, f.key));
  const words = fields.reduce((n, f) => n + PP.words_get(item.data.data[f.key]), 0);
  const always = PP.lorebook_entry_list(item.data).filter((e) => e.constant && e.enabled !== false);
  const lore = PP.toggle_get(item.data, {}, "lorebook")
    ? always.reduce((n, e) => n + PP.words_get(e.content), 0)
    : 0;
  return `About ${PP.words_text_get(words + lore)} go with each message, and the lorebook entries that a key finds.`;
};

const card_page_build = (item) => {
  const fields = PP.card_fields_get().map((f) => field_build(item, f));
  const unused = PP.card_extra_list(item.data);
  return {
    PICTURE: item.data.picture || "",
    PER_MESSAGE: send_words_text_get(item),
    FIELDS: fields.filter((f) => item.data.data[f.KEY]),
    EDIT: [field_build(item, { key: "name", label: "Name" }), ...fields],
    OPENINGS: opening_list_build(item),
    UNUSED: unused.length ? `Kept as they are: ${unused.join(", ")}` : "",
  };
};

const card_build = (state, { id }) => {
  const item = PP.card_find(state, id);
  if (!item) return { CARD: { GONE: true } };
  const entries = PP.lorebook_entry_list(item.data).map((e, i) => entry_item_build(item, e, i));
  const card = item.type === "card" ? card_page_build(item) : {};
  return { CARD: { ...item_build(item), ...card, ENTRIES: entries, NO_ENTRIES: !entries.length } };
};

const entry_build = (state, { id, index }) => {
  const item = PP.card_find(state, id);
  const e = item && PP.lorebook_entry_list(item.data)[index];
  if (!e) return { ENTRY: { GONE: true } };
  const words = PP.words_text_get(PP.words_get(e.content));
  return {
    ENTRY: {
      NAME: PP.entry_name_get(e),
      KEYS: (e.keys || []).join(", ") || "None",
      CONTENT: `${words} · ${excerpt_get(e.content)}`,
      ALWAYS: e.constant === true,
      ON: e.enabled !== false,
    },
  };
};

// ---------- the preview of a card that comes in (D41) ----------

const found_get = (card) => {
  const names = PP.card_fields_get()
    .filter((f) => card.data[f.key])
    .map((f) => f.label);
  return names.length ? `Fields: ${names.join(", ")}` : "No fields";
};

const preview_note_get = (card) => {
  const words = PP.card_words_get(card);
  const lore = PP.lorebook_words_get(card);
  if (words > LONG) return `A long card: about ${PP.words_text_get(words)} go with each message.`;
  return lore > LORE_LONG ? `A long lorebook: ${PP.words_text_get(lore)} in all.` : "";
};

const preview_build = (state, { cards }) => {
  const { card, name, picture, picture_error } = cards[0];
  const unused = PP.card_extra_list(card);
  const greetings = PP.opening_count_get(card);
  const clash = PP.card_list(state).some((i) => i.name === card.data.name);
  return {
    PREVIEW: {
      NAME: card.data.name,
      PICTURE: picture || "",
      FILE: `${name} · ${card.format}`,
      FOUND: found_get(card),
      COUNTS: `${entries_text_get(PP.lorebook_entry_list(card).length)} · ${greetings} ${greetings === 1 ? "greeting" : "greetings"} · ${PP.words_text_get(PP.card_words_get(card))}`,
      UNUSED: unused.length ? `Not used, kept as they are: ${unused.join(", ")}` : "",
      WARN: [picture_error && `No picture: ${picture_error}.`, preview_note_get(card)]
        .filter(Boolean)
        .join(" "),
      CLASH: clash ? "A card with this name is in the library. The library keeps both." : "",
      LEFT: cards.length > 1 ? `${cards.length - 1} more after this one` : "",
    },
  };
};

const sheet_build = (state, top) => {
  const builds = { Card: card_build, "Card entry": entry_build, "Card preview": preview_build };
  const build = builds[(top || {}).name];
  return build ? build(state, top.data || {}) : {};
};

// The Lorebooks section: the lorebooks you keep, then each card's own lorebook.
const lorebook_list_build = (state) => {
  const cards = PP.card_list(state).filter((i) => PP.lorebook_entry_list(i.data).length);
  return [...PP.lorebook_list(state), ...cards].map(item_build);
};

const screen_get = (state) => ({
  CARDS: {
    LIST: PP.card_list(state).map(item_build),
    LOREBOOKS: lorebook_list_build(state),
    LOREBOOKS_FREE: PP.lorebook_list(state).map(item_build),
    CHAT: chat_build(state),
    ...sheet_build(state, PP.sheet_top_get(state)),
  },
});

PP.plugin_set({ functions: { card_screen_get: screen_get } });
