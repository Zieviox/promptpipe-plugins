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

const POST = "post_history_instructions";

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

// The entries that apply, always-on first, then the others in the card's order. Nothing is cut
// or left out for size (Gtex 2026-12-12: "no dropping"; shorter versions come with the mips).
const lorebook_find = (entries, scan) => {
  const hits = entries.filter((e) => entry_validate(e) && entry_find(e, scan.toLowerCase()));
  return [...hits.filter((e) => e.constant), ...hits.filter((e) => !e.constant)];
};

// Whether a toggle is on for this chat: the chat's own value once changed there, else the card's
// default (D38). `key`: a field's key or "lorebook".
const toggle_get = (card, use, key) => {
  const own = (use.toggles || {})[key];
  return own === undefined ? !(card.off || []).includes(key) : own;
};

// The card's details for this message: each field that has text, and the lorebook entries that
// apply, as { key, name, text }, with whether its toggle is on. A reminder of the card block can
// send each detail at its own time (D42).
const detail_list_build = (card, use, ctx) => {
  const fill = (t) => macro_format(t, card.data.name, ctx.user);
  const fields = FIELDS.filter((f) => card.data[f.key]).map((f) => ({
    key: f.key,
    name: f.label,
    text: f.head + fill(card.data[f.key]),
    on: toggle_get(card, use, f.key),
  }));
  const sent = lorebook_find(lorebook_entry_list(card), ctx.scan);
  const lore = sent.map((e) => `- ${fill(e.content)}`).join("\n");
  const on = toggle_get(card, use, "lorebook");
  return [
    ...fields,
    ...(lore
      ? [{ key: "lorebook", name: "Lorebook", text: `[World info]\n${lore}`, on, sent }]
      : []),
  ];
};

// The card's text for one message, with its details (a lorebook item: its lorebook only). `use`:
// the chat's use of it ({ toggles, opening }). `ctx`: { user, scan (the text the lorebook's keys
// are looked for in), first (a chat's first message) }. The opening goes once, with the first
// message (D39). Post-history instructions go at depth 0: after the earlier chat, before your
// message (a depth part, D42).
const card_block_build = (card, use, ctx) => {
  const details = detail_list_build(card, use, ctx);
  const on = details.filter((d) => d.on && d.key !== POST);
  const post = details.find((d) => d.on && d.key === POST);
  const opening = ctx.first ? opening_get(card, use, ctx.user) : "";
  const fields = on.some((d) => d.key !== "lorebook");
  const head = fields || opening ? `[Character: ${card.data.name}]` : "";
  const body = [head, ...on.map((d) => d.text)].filter(Boolean).join("\n");
  const text = [body, opening && `[The character already opened with: ${opening}]`];
  const lore = on.find((d) => d.key === "lorebook");
  const depth = post
    ? [{ number: 0, text: post.text, name: `${post.name} (${card.data.name})` }]
    : [];
  return { text: text.filter(Boolean).join("\n\n"), details, depth, sent: lore ? lore.sent : [] };
};

// The opening this chat uses: the first greeting, or the other one picked (D40), with {{char}}
// and {{user}} filled in.
const opening_get = (card, use, user) => {
  const all = [card.data.first_mes, ...(card.data.alternate_greetings || [])];
  return macro_format(all[use.opening || 0] || all[0] || "", card.data.name, user);
};

// What the reply's "Sent with" notes about the lorebook.
const lorebook_notes_get = (card, built) => {
  const names = built.sent.map(entry_name_get).join(", ");
  return built.sent.length ? [`Lorebook (${card.data.name}): ${names}`] : [];
};

const card_words_get = (card) => FIELDS.reduce((sum, f) => sum + words_get(card.data[f.key]), 0);

const lorebook_words_get = (card) =>
  lorebook_entry_list(card).reduce((sum, e) => sum + words_get(e.content), 0);

// "1 word", "1,200 words".
const words_text_get = (n) => `${n.toLocaleString("en")} ${n === 1 ? "word" : "words"}`;

// "V3 · 1,200 words · 9 lorebook entries"
const card_summary_get = (card) => {
  const entries = lorebook_entry_list(card).length;
  const lore = entries ? ` · ${entries} lorebook ${entries === 1 ? "entry" : "entries"}` : "";
  return `${card.format} · ${words_text_get(card_words_get(card))}${lore}`;
};

// The greetings a card has: its opening and the other ones.
const opening_count_get = (card) =>
  (card.data.first_mes ? 1 : 0) + (card.data.alternate_greetings || []).filter(Boolean).length;

// The keys of the card's data that nothing here uses: kept as they are.
const USED = new Set([
  ...FIELDS.map((f) => f.key),
  "name",
  "first_mes",
  "alternate_greetings",
  "character_book",
]);
const card_extra_list = (card) => Object.keys(card.data).filter((k) => !USED.has(k));

PP.plugin_set({
  functions: {
    card_fields_get: () => FIELDS,
    macro_format,
    words_get,
    words_text_get,
    toggle_get,
    opening_get,
    opening_count_get,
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
