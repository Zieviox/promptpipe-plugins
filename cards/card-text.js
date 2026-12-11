"use strict";
// What a card sends: the text of its fields that are on, then the lorebook entries that apply.
// Pure functions of a card (its `data`, as read), what this chat uses of it, and a few numbers.

const FIELDS = [
  { key: "description", label: "Description", head: "" },
  { key: "personality", label: "Personality", head: "Personality: " },
  { key: "scenario", label: "Scenario", head: "Scenario: " },
  { key: "mes_example", label: "Example dialogue", head: "Example dialogue:\n" },
  { key: "system_prompt", label: "System prompt", head: "" },
  { key: "post_history_instructions", label: "Post-history instructions", head: "" },
];

const CJK = /[぀-ヿ㐀-䶿一-鿿가-힯]/g;

// Words: whitespace words; Chinese, Japanese and Korean text counts one word per two characters.
const words_get = (text) => {
  const s = String(text || "");
  const cjk = (s.match(CJK) || []).length;
  const rest = s.replace(CJK, " ").split(/\s+/).filter(Boolean).length;
  return rest + Math.ceil(cjk / 2);
};

const macro_format = (text, name, user) =>
  String(text || "")
    .replace(/\{\{char\}\}/gi, name)
    .replace(/\{\{user\}\}/gi, user || "User");

const lorebook_entry_list = (card) => (card.data.character_book || {}).entries || [];

const entry_name_get = (e) => e.name || e.comment || (e.keys || [])[0] || "entry";

const entry_validate = (e) => e.enabled !== false && !!e.content;

const entry_find = (e, scan) =>
  e.constant === true || (e.keys || []).some((k) => k && scan.includes(String(k).toLowerCase()));

// The entries that apply, always-on first, then the others in the card's order; an entry that
// doesn't fit the limit (in words) is dropped whole, never cut.
const lorebook_find = (entries, scan, limit) => {
  const hits = entries.filter((e) => entry_validate(e) && entry_find(e, scan.toLowerCase()));
  const order = [...hits.filter((e) => e.constant), ...hits.filter((e) => !e.constant)];
  const picked = { sent: [], dropped: [] };
  let used = 0;
  for (const e of order) {
    const size = words_get(e.content);
    const fits = used + size <= limit;
    picked[fits ? "sent" : "dropped"].push(e);
    if (fits) used += size;
  }
  return picked;
};

const fields_text_build = (card, fields_off, user) => {
  const fill = (t) => macro_format(t, card.data.name, user);
  const lines = FIELDS.filter((f) => card.data[f.key] && !fields_off.includes(f.key)).map(
    (f) => f.head + fill(card.data[f.key]),
  );
  return lines.length ? [`[Character: ${card.data.name}]`, ...lines].join("\n") : "";
};

// The card's text for one message. `use`: { fields_off, lorebook_off }. `ctx`: { user, scan (the
// text the lorebook's keys are looked for in), limit (words), first (a chat's first message) }.
const card_block_build = (card, use, ctx) => {
  const fill = (t) => macro_format(t, card.data.name, ctx.user);
  const opening = ctx.first && card.data.first_mes ? fill(card.data.first_mes) : "";
  const picked = use.lorebook_off
    ? { sent: [], dropped: [] }
    : lorebook_find(lorebook_entry_list(card), ctx.scan, ctx.limit);
  const lore = picked.sent.length
    ? "[World info]\n" + picked.sent.map((e) => `- ${fill(e.content)}`).join("\n")
    : "";
  const text = [
    fields_text_build(card, use.fields_off || [], ctx.user),
    opening && `[The character already opened with: ${opening}]`,
    lore,
  ];
  return { text: text.filter(Boolean).join("\n\n"), ...picked };
};

// What the reply's "Sent with" notes about the lorebook.
const lorebook_notes_get = (card, picked) => {
  const names = (list) => list.map(entry_name_get).join(", ");
  const sent = picked.sent.length ? [`Lorebook (${card.data.name}): ${names(picked.sent)}`] : [];
  const left = picked.dropped.length ? [`Left out, too long: ${names(picked.dropped)}`] : [];
  return [...sent, ...left];
};

const card_words_get = (card) =>
  FIELDS.reduce((sum, f) => sum + words_get(card.data[f.key]), 0);

const lorebook_words_get = (card) =>
  lorebook_entry_list(card).reduce((sum, e) => sum + words_get(e.content), 0);

// "V3 · 1,200 words · 9 lorebook entries"
const card_summary_get = (card) => {
  const entries = lorebook_entry_list(card).length;
  const lore = entries ? ` · ${entries} lorebook ${entries === 1 ? "entry" : "entries"}` : "";
  return `${card.format} · ${card_words_get(card).toLocaleString("en")} words${lore}`;
};

// The keys of the card's data that nothing here uses: kept as they are.
const USED = new Set([...FIELDS.map((f) => f.key), "name", "first_mes", "character_book"]);
const card_extra_list = (card) => Object.keys(card.data).filter((k) => !USED.has(k));

PP.plugin_set({
  functions: {
    card_fields_get: () => FIELDS,
    words_get,
    card_block_build,
    lorebook_notes_get,
    lorebook_words_get,
    card_words_get,
    card_summary_get,
    card_extra_list,
    entry_name_get,
    lorebook_entry_list,
  },
});
