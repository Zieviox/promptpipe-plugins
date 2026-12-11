"use strict";
// The card's screens (cards.layout): the list in the Prompt Library, a card's page, an entry's
// page, the preview of a card being added, the pick list, and the card's place in Quick edit.

const LONG = 1500; // words: above this a card is "long"

const excerpt_get = (text) => {
  const one = String(text || "").replace(/\s+/g, " ").trim();
  return one.length > 70 ? `${one.slice(0, 70)}…` : one || "empty";
};

const item_build = (item) => ({
  ID: item.id,
  NAME: item.name,
  SUB: PP.card_summary_get(item.data),
  PIC: item.name.slice(0, 1).toUpperCase(), // a letter until Iske draws pictures (item.data.picture)
});

// ---------- Quick edit ----------

const toggles_build = (item, use) => {
  const data = item.data.data;
  const on = (key) => !(use.fields_off || []).includes(key);
  const row = (f) => ({ CARD: item.id, KEY: f.key, NAME: f.label, SUB: `${PP.words_get(data[f.key])} words`, ON: on(f.key) });
  const fields = PP.card_fields_get().filter((f) => data[f.key]).map(row);
  const n = PP.lorebook_entry_list(item.data).length;
  const lore = n ? [{ CARD: item.id, KEY: "lorebook", NAME: "Lorebook", SUB: `${n} entries`, ON: !use.lorebook_off }] : [];
  return [...fields, ...lore];
};

const chat_card_item_build = (state, use) => {
  const item = PP.card_find(state, use.card);
  return item && { ...item_build(item), FIELDS: toggles_build(item, use) };
};

const chat_build = (state) => {
  const uses = PP.chat_card_list(state, PP.chat_get(state));
  const list = uses.map((u) => chat_card_item_build(state, u)).filter(Boolean);
  return { LIST: list, NONE: !list.length };
};

// ---------- a card's page ----------

const field_list_build = (item) => {
  const data = item.data.data;
  const keys = [{ key: "name", label: "Name" }, ...PP.card_fields_get(), { key: "first_mes", label: "Opening" }];
  return keys.map((f) => ({
    CARD: item.id,
    KEY: f.key,
    NAME: f.label,
    SUB: `${PP.words_get(data[f.key])} words · ${excerpt_get(data[f.key])}`,
  }));
};

const entry_item_build = (item, e, index) => ({
  CARD: item.id,
  INDEX: index,
  NAME: PP.entry_name_get(e),
  SUB: `${e.constant ? "Always on" : (e.keys || []).join(", ") || "no keys"} · ${PP.words_get(e.content)} words${e.enabled === false ? " · off" : ""}`,
});

const card_build = (state, { id }) => {
  const item = PP.card_find(state, id);
  if (!item) return { CARD: { GONE: true } };
  const entries = PP.lorebook_entry_list(item.data).map((e, i) => entry_item_build(item, e, i));
  const unused = PP.card_extra_list(item.data);
  return {
    CARD: {
      ...item_build(item),
      FIELDS: field_list_build(item),
      ENTRIES: entries,
      NO_ENTRIES: !entries.length,
      UNUSED: unused.length ? `Kept as they are: ${unused.join(", ")}` : "",
    },
  };
};

const entry_build = (state, { id, index }) => {
  const item = PP.card_find(state, id);
  const e = item && PP.lorebook_entry_list(item.data)[index];
  if (!e) return { ENTRY: { GONE: true } };
  return {
    ENTRY: {
      CARD: id,
      INDEX: index,
      NAME: PP.entry_name_get(e),
      KEYS: (e.keys || []).join(", ") || "none",
      CONTENT: `${PP.words_get(e.content)} words · ${excerpt_get(e.content)}`,
      ALWAYS: e.constant === true,
      ON: e.enabled !== false,
    },
  };
};

// ---------- the preview of a card being added ----------

const preview_build = (state, { cards }) => {
  const { card, name } = cards[0];
  const words = PP.card_words_get(card) + PP.lorebook_words_get(card);
  const unused = PP.card_extra_list(card);
  return {
    PREVIEW: {
      NAME: card.data.name,
      PIC: card.data.name.slice(0, 1).toUpperCase(),
      FILE: name,
      SUMMARY: PP.card_summary_get(card),
      UNUSED: unused.length ? `Not used, kept untouched: ${unused.join(", ")}` : "",
      WARN: words > LONG ? `A long card: about ${words.toLocaleString("en")} words, in every message it's sent with.` : "",
      LEFT: cards.length > 1 ? `${cards.length - 1} more after this one` : "",
    },
  };
};

const sheet_build = (state, top) => {
  const build = { Card: card_build, "Card entry": entry_build, "Card preview": preview_build }[(top || {}).name];
  return build ? build(state, top.data || {}) : {};
};

const screen_get = (state) => ({
  CARDS: {
    LIST: PP.card_list(state).map(item_build),
    CHAT: chat_build(state),
    ...sheet_build(state, PP.sheet_top_get(state)),
  },
});

PP.plugin_set({ functions: { card_screen_get: screen_get } });
