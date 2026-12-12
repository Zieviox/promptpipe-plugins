"use strict";
// The card sites (D44) and how the app makes a card from what a card page sends. The page
// (card-sites-page.js) reads the site's data and the card's picture; this file puts the site's
// fields into the card. The card in the picture comes first. A site field that is not blank
// replaces the picture's field, because the site's data is newer. Chub has its own way
// (cards-sites.js with the Character card plugin's card_node_read).
// NOT TESTED against the sites: the cloud cannot reach them.
//
// The site logic (addresses, field names, the WyvernChat lorebook map) is a port to JavaScript of
// card-fetcher v1.0.77 (https://github.com/digital-foxy/card-fetcher, impl/*.go). Its licence:
//
// MIT License
//
// Copyright (c) 2025 digital-foxy
//
// Permission is hereby granted, free of charge, to any person obtaining a copy of this software
// and associated documentation files (the "Software"), to deal in the Software without
// restriction, including without limitation the rights to use, copy, modify, merge, publish,
// distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the
// Software is furnished to do so, subject to the following conditions:
//
// The above copyright notice and this permission notice shall be included in all copies or
// substantial portions of the Software.
//
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING
// BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
// NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
// DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
// OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

const NOTES_SEPARATOR = "\n\n";

const text_build = (...texts) =>
  texts.filter((t) => typeof t === "string" && t.trim()).join(NOTES_SEPARATOR);

// WyvernChat's parts that a V2 card has no field for, kept under the card's extensions.
const WYVERN_EXTENSIONS = {
  secretFields: "wyvern_secret_fields",
  secrets: "wyvern_secrets",
  fields: "wyvern_fields",
  scripts: "wyvern_scripts",
  commands: "wyvern_commands",
  personas: "wyvern_personas",
};

// One WyvernChat lorebook entry as a V2 entry (card-fetcher's map: WyvernChat's `priority` is
// the V2 insertion order, and its `insertion_order` is the depth).
const wyvern_entry_build = (e) => ({
  keys: e.keys || [],
  content: e.content || "",
  enabled: e.enabled !== false,
  insertion_order: e.priority ?? 100,
  case_sensitive: e.case_sensitive,
  name: e.name || "",
  comment: e.comment || "",
  secondary_keys: e.secondary_keys || [],
  constant: !!e.constant,
  extensions: {
    ...(e.extensions || {}),
    depth: e.insertion_order,
    position: e.position,
    match_whole_words: e.whole_words_only,
    selectiveLogic: e.key_logic,
    delay: e.delay,
    sticky: e.sticky,
    cooldown: e.cooldown,
    probability: e.activation_chance,
    wyvern_custom_fields: e.custom_fields,
  },
});

// Lorebooks as one V2 character_book: the first one's settings, the entries of all, numbered
// again. Nothing when no lorebook has entries. (card-fetcher also makes one lorebook of them.)
const lorebook_build = (books) => {
  const found = books.filter((b) => b && Array.isArray(b.entries) && b.entries.length);
  if (!found.length) return null;
  const entries = found.flatMap((b) => b.entries).map((entry, i) => ({ ...entry, id: i + 1 }));
  const name = found
    .map((b) => b.name)
    .filter(Boolean)
    .join(", ");
  return { ...found[0], name: name || found[0].name || "", entries };
};

// WyvernChat's own parts: the character note as a depth prompt (depth 4, SillyTavern's default),
// the parts with no V2 field under extensions, and its lorebooks and lexicon as one lorebook.
const wyvern_card_update = (data, info) => {
  const extensions = { ...(data.extensions || {}) };
  if (String(info.character_note || "").trim())
    extensions.depth_prompt = { prompt: info.character_note, depth: 4, role: "system" };
  for (const [key, name] of Object.entries(WYVERN_EXTENSIONS))
    if (info[key] && Object.keys(info[key]).length) extensions[name] = info[key];
  data.extensions = extensions;
  const books = (Array.isArray(info.lorebooks) ? info.lorebooks : []).map((b) => ({
    name: b.name || "",
    description: b.description || "",
    scan_depth: b.scan_depth,
    token_budget: b.token_budget,
    recursive_scanning: b.recursive_scanning,
    extensions: b.extensions || {},
    entries: (b.entries || []).map(wyvern_entry_build),
  }));
  const lexicon = { name: "Lexicon", entries: (info.lexicon || []).map(wyvern_entry_build) };
  const book = lorebook_build([...books, lexicon]);
  if (book) data.character_book = book;
};

// Each site: its page in the site view, the pattern of a card page's address (its one group is
// the card's id, which the page reads), and how its data goes into the card's fields.
// The first value that is there, of a list of possible field names.
const value_get = (o, names) => names.map((n) => o[n]).find((v) => v != null && v !== "");

const value_list_get = (o, map) =>
  Object.fromEntries(Object.entries(map).map(([field, names]) => [field, value_get(o, names)]));

// AI Character Cards' possible field names, for each card field (V2 names first).
const AICC_FIELDS = {
  description: ["description", "char_description", "characterDescription", "char_persona"],
  personality: ["personality", "char_personality"],
  scenario: ["scenario", "world_scenario"],
  first_mes: ["first_mes", "firstMessage", "first_message", "greeting", "char_greeting"],
  mes_example: ["mes_example", "example_dialogue", "exampleDialogue", "example_messages"],
  creator_notes: ["creator_notes", "creatorNotes"],
  system_prompt: ["system_prompt", "systemPrompt"],
  post_history_instructions: ["post_history_instructions", "postHistoryInstructions"],
  alternate_greetings: ["alternate_greetings", "alternateGreetings"],
};

const SITES = [
  {
    id: "chub",
    name: "Chub",
    host: "chub.ai",
    url: "https://chub.ai/characters",
    card_pages: [
      "^https?://(?:[a-z0-9-]+\\.)?(?:chub\\.ai|characterhub\\.org)/characters/([^/?#]+/[^/?#]+)",
    ],
  },
  {
    id: "character-tavern",
    name: "Character Tavern",
    host: "character-tavern.com",
    url: "https://character-tavern.com",
    card_pages: ["^https?://(?:www\\.)?character-tavern\\.com/character/([^/?#]+/[^/?#]+)"],
    field_list_get: (c, more) => ({
      description: c.definition_character_description,
      personality: c.definition_personality,
      scenario: c.definition_scenario,
      first_mes: c.definition_first_message,
      mes_example: c.definition_example_messages,
      creator_notes: c.description,
      system_prompt: c.definition_system_prompt,
      post_history_instructions: c.definition_post_history_prompt,
      alternate_greetings: more.openings,
    }),
    name_get: (c) => c.inChatName || c.name,
  },
  {
    id: "wyvern",
    name: "WyvernChat",
    host: "wyvern.chat",
    url: "https://app.wyvern.chat",
    card_pages: ["^https?://(?:[a-z0-9-]+\\.)?wyvern\\.chat/characters/([^/?#]+)"],
    field_list_get: (w) => ({
      description: w.description,
      personality: w.personality,
      scenario: w.scenario,
      first_mes: w.first_mes,
      mes_example: w.mes_example,
      creator_notes: text_build(w.creator_notes, w.shared_info),
      system_prompt: w.pre_history_instructions,
      post_history_instructions: w.post_history_instructions,
      alternate_greetings: w.alternate_greetings,
      group_only_greetings: String(w.shared_info || "").trim() ? [w.shared_info.trim()] : [],
    }),
    name_get: (w) => w.chat_name || w.name,
    card_update: wyvern_card_update,
  },
  {
    id: "pephop",
    name: "PepHop",
    host: "pephop.ai",
    url: "https://pephop.ai",
    card_pages: ["^https?://(?:www\\.)?pephop\\.ai/characters/([0-9a-fA-F-]{36})"],
    field_list_get: (p) => ({
      description: p.personality,
      scenario: p.scenario,
      first_mes: p.first_message,
      mes_example: p.example_dialogs,
      creator_notes: (p.introduction || {}).characterIntroduction,
    }),
    name_get: (p) => p.name,
  },
  {
    id: "nyaime",
    name: "NyaiMe",
    host: "nyai.me",
    url: "https://nyai.me",
    card_pages: ["^https?://(?:www\\.)?nyai\\.me/ai/bots/([^/?#]+)"],
    field_list_get: () => ({}),
    name_get: (post) => post.Title,
    card_update: (data, post) => {
      data.creator_notes = text_build(post.Content, data.creator_notes);
    },
  },
  {
    id: "aicc",
    name: "AI Character Cards",
    host: "aicharactercards.com",
    url: "https://aicharactercards.com",
    // The site moved to /cards/<number> (2026-12-12, Gtex's page report); its fields come from
    // its API. The field names are not known yet: each field takes the first name it finds.
    card_pages: ["^https?://(?:www\\.)?aicharactercards\\.com/cards/(\\d+)"],
    field_list_get: (f) => value_list_get(f, AICC_FIELDS),
    name_get: (f) => value_get(f, ["name", "char_name", "characterName", "title"]),
  },
];

const card_site_list = () => SITES;

// The site's fields over the card's: a text when it is not blank, a list in front of the card's
// list with no text two times (card-fetcher's SetIf and DeduplicateStable).
const card_field_apply = (data, fields) => {
  for (const [key, value] of Object.entries(fields)) {
    if (Array.isArray(value)) {
      const texts = value.filter((t) => typeof t === "string" && t.trim());
      data[key] = [...new Set([...texts, ...(data[key] || [])])];
    } else if (typeof value === "string" && value.trim()) {
      data[key] = value;
    }
  }
  return data;
};

// The card's picture: the PNG the page sent, else the first picture the app can get itself
// (an ordinary request). A picture with no card in it still gives the picture.
const picture_card_read = async (payload, name) => {
  const sent = payload.png ? [() => PP.base64_decode(payload.png)] : [];
  const own = (payload.pictures || []).filter(Boolean).map((url) => () => picture_fetch(url));
  let picture = "";
  let picture_error = "";
  for (const bytes_get of [...sent, ...own]) {
    const bytes = await Promise.resolve()
      .then(bytes_get)
      .catch(() => null);
    if (!bytes) continue;
    const found = await PP.card_bytes_read(bytes, name).catch(() => null);
    if (found) return found;
    if (picture) continue;
    // A picture that can't be made says why (the preview shows it).
    picture = await PP.card_picture_create(bytes).catch((error) => {
      picture_error = String((error && error.message) || error);
      return "";
    });
  }
  return { card: null, picture, picture_error: picture ? "" : picture_error, name, png: "" };
};

const picture_fetch = async (url) => {
  const r = await PP.call_send("http_fetch", { url, method: "GET", encoding: "base64" });
  if (!r || r.status >= 400) throw new Error(`answered ${r ? r.status : "nothing"}`);
  return PP.base64_decode(r.body);
};

const CARD_EMPTY = {
  name: "",
  description: "",
  personality: "",
  scenario: "",
  first_mes: "",
  mes_example: "",
};

// The card from what a card page of a site (not Chub) sent: { site, id, data, more, png,
// pictures } or { site, id, error }.
const card_site_build = async (payload) => {
  const site = SITES.find((s) => s.id === payload.site && s.field_list_get);
  if (!site) throw new Error(`no card site "${payload.site}"`);
  if (payload.error) throw new Error(`could not read the card. Page: ${payload.error}.`);
  const info = payload.data || {};
  const found = await picture_card_read(payload, `${String(payload.id).split("/").pop()}.png`);
  const own = found.card ? found.card.data : {};
  const data = card_field_apply(
    { ...CARD_EMPTY, ...own },
    site.field_list_get(info, payload.more || {}),
  );
  if (site.card_update) site.card_update(data, info);
  data.name = data.name || site.name_get(info) || "";
  if (!data.name && payload.note)
    throw new Error(`could not read the card. Page: ${payload.note}.`);
  if (!data.name) throw new Error("this card has no name");
  const format = found.card && found.card.format === "V3" ? "V3" : "V2";
  return { ...found, card: { format, data } };
};

PP.plugin_set({ functions: { card_site_list, card_site_build } });
