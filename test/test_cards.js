"use strict";
// The Character card plugin: reading V1/V2/V3 cards from PNG and JSON, what a card sends, the
// lorebook, and which cards a chat uses. Pure parts with a stand-in PP; no screen.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { plugins_load } = require("./harness.js");

const SETTINGS = { lookback: 4, limit: 1000, user_name: "Ann" };

const pp_build = () => {
  const pp = plugins_load(["cards"]);
  pp.plugin_setting_get = (state, chat, id, key) => SETTINGS[key];
  pp.chat_data_get = (state, chat, plugin) =>
    (state.chat_data.find((d) => d.id === `${chat}/${plugin}`) || {}).data;
  pp.chat_card_set = (chat, uses) => {
    pp.saved = { chat, uses };
  };
  return pp;
};

const png_build = (texts) => {
  const chunk = (type, body) => {
    const head = Buffer.alloc(8);
    head.writeUInt32BE(body.length, 0);
    head.write(type, 4, "latin1");
    return Buffer.concat([head, body, Buffer.alloc(4)]);
  };
  const text = ([key, value]) => chunk("tEXt", Buffer.from(`${key}\0${value}`, "latin1"));
  const start = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return new Uint8Array(Buffer.concat([start, ...Object.entries(texts).map(text), chunk("IEND", Buffer.alloc(0))]));
};

const b64 = (json) => Buffer.from(JSON.stringify(json)).toString("base64");

const v2 = (data) => ({ spec: "chara_card_v2", spec_version: "2.0", data });
const v3 = (data) => ({ spec: "chara_card_v3", spec_version: "3.0", data });

const entry = (name, keys, content, more = {}) => ({ name, keys, content, enabled: true, ...more });

const CARD = {
  format: "V3",
  data: {
    name: "Mira",
    description: "{{char}} is a sailor. {{user}} is her friend.",
    personality: "Dry",
    scenario: "A harbour",
    mes_example: "",
    first_mes: "Hello, {{user}}.",
    system_prompt: "Stay in character.",
    creator: "x",
    character_book: {
      entries: [
        entry("Harbour", ["harbour"], "The harbour smells of tar."),
        entry("Law", [], "The sea has laws.", { constant: true }),
        entry("Ship", ["ship", "boat"], "The ship is called Wren."),
        entry("Off", ["harbour"], "Never sent.", { enabled: false }),
      ],
    },
  },
};

test("a PNG's V3 chunk wins over its V2 chunk, and the data is kept as it came", () => {
  const pp = pp_build();
  const bytes = png_build({ chara: b64(v2({ name: "Old" })), ccv3: b64(v3({ name: "New", creator: "me" })) });
  const card = pp.card_parse({ bytes });
  assert.equal(card.format, "V3");
  assert.equal(card.data.name, "New");
  assert.equal(card.data.creator, "me");
});

test("V2 and V1 JSON are read, and a file that isn't a card says so", () => {
  const pp = pp_build();
  const text = (j) => ({ bytes: new TextEncoder().encode(JSON.stringify(j)) });
  assert.equal(pp.card_parse(text(v2({ name: "A" }))).format, "V2");
  const one = pp.card_parse(text({ name: "B", description: "d", first_mes: "hi" }));
  assert.deepEqual([one.format, one.data.name], ["V1", "B"]);
  assert.throws(() => pp.card_parse(text({ hello: 1 })), /isn't a character card/);
  assert.throws(() => pp.card_parse({ bytes: png_build({}) }), /no character card/);
});

test("a card is written back as V2 or V3 with what it had", () => {
  const pp = pp_build();
  const out = JSON.parse(pp.card_format(CARD, "V2"));
  assert.equal(out.spec, "chara_card_v2");
  assert.equal(out.data.creator, "x");
  assert.equal(JSON.parse(pp.card_format(CARD, "V3")).spec, "chara_card_v3");
});

test("words: spaces count words, Chinese and Japanese count one per two characters", () => {
  const pp = pp_build();
  assert.equal(pp.words_get("one two  three"), 3);
  assert.equal(pp.words_get("你好世界"), 2);
  assert.equal(pp.words_get("hello 你好世界"), 3);
  assert.equal(pp.words_get(""), 0);
});

test("a card sends the fields that are on, with the names filled, and the opening once", () => {
  const pp = pp_build();
  const ctx = { user: "Ann", limit: 1000, first: true, scan: "" };
  const first = pp.card_block_build(CARD, { fields_off: [] }, ctx).text;
  assert.match(first, /\[Character: Mira\]\nMira is a sailor\. Ann is her friend\./);
  assert.match(first, /Personality: Dry/);
  assert.match(first, /opened with: Hello, Ann\./);
  const later = pp.card_block_build(CARD, { fields_off: ["personality", "system_prompt"] }, { ...ctx, first: false }).text;
  assert.doesNotMatch(later, /Personality|Stay in character|opened with/);
});

test("lorebook: always-on first, then keys in the card's order, off entries never", () => {
  const pp = pp_build();
  const ctx = { user: "U", limit: 1000, first: false, scan: "The Boat is near the HARBOUR" };
  const out = pp.card_block_build(CARD, { fields_off: [] }, ctx);
  assert.deepEqual(out.sent.map((e) => e.name), ["Law", "Harbour", "Ship"]);
  assert.match(out.text, /\[World info\]\n- The sea has laws\.\n- The harbour smells of tar\.\n- The ship is called Wren\./);
  const quiet = pp.card_block_build(CARD, { fields_off: [] }, { ...ctx, scan: "nothing" });
  assert.deepEqual(quiet.sent.map((e) => e.name), ["Law"]);
  assert.equal(pp.card_block_build(CARD, { lorebook_off: true, fields_off: [] }, ctx).sent.length, 0);
});

test("lorebook limit: an entry that doesn't fit is left out whole, and said so", () => {
  const pp = pp_build();
  const ctx = { user: "U", limit: 10, first: false, scan: "harbour ship" };
  const out = pp.card_block_build(CARD, { fields_off: [] }, ctx);
  assert.deepEqual(out.sent.map((e) => e.name), ["Law", "Harbour"]);
  assert.deepEqual(out.dropped.map((e) => e.name), ["Ship"]);
  assert.deepEqual(pp.lorebook_notes_get(CARD, out), [
    "Lorebook (Mira): Law, Harbour",
    "Left out, too long: Ship",
  ]);
});

const STATE = {
  library: [
    { id: "c1", plugin: "cards", type: "card", name: "Mira", data: CARD },
    { id: "d", plugin: "cards", type: "default", name: "New chats", data: { cards: [{ card: "c1", fields_off: [] }] } },
  ],
  chat_data: [{ id: "chat1/cards", chat: "chat1", plugin: "cards", data: { cards: [{ card: "c1", fields_off: ["scenario"] }] } }],
  turns: [
    { chat: "chat1", message: "we saw a boat", reply: "yes" },
    { chat: "old", message: "a", reply: "b" },
    { chat: "old", message: "c", reply: "d" },
    { chat: "fresh", message: "e", reply: "f" },
  ],
};

test("a chat uses its own cards; a blank chat and a new chat's first turn use the pick", () => {
  const pp = pp_build();
  const get = (id) => pp.chat_card_list(STATE, id && { id });
  assert.equal(get("chat1")[0].fields_off[0], "scenario");
  assert.equal(get(null)[0].card, "c1");
  assert.equal(get("fresh")[0].card, "c1");
  assert.deepEqual(get("old"), []);
});

test("the block's text uses the chat's card and looks back in the chat for keys", () => {
  const pp = pp_build();
  pp.state_set(() => STATE);
  const notes = [];
  const text = pp.hook_get("cards", "block_text")({
    chat: { id: "chat1" },
    message: "tell me",
    first: false,
    note: (n) => notes.push(n),
  });
  assert.doesNotMatch(text, /Scenario/);
  assert.match(text, /The ship is called Wren/);
  assert.deepEqual(notes, ["Lorebook (Mira): Law, Ship"]);
});

test("a new chat's second message saves the card it started with into the chat", () => {
  const pp = pp_build();
  pp.state_set(() => STATE);
  pp.hook_get("cards", "block_text")({ chat: { id: "fresh" }, message: "hi", first: false });
  assert.equal(pp.saved.chat.id, "fresh");
  assert.equal(pp.saved.uses[0].card, "c1");
  pp.saved = null;
  pp.hook_get("cards", "block_text")({ chat: { id: "chat1" }, message: "hi", first: false });
  assert.equal(pp.saved, null);
});

test("the opening shows above a chat's first message only", () => {
  const pp = pp_build();
  pp.state_set(() => STATE);
  const render = pp.hook_get("cards", "turn_render");
  assert.match(render({}, { chat: { id: "chat1" }, index: 0 }).before.text, /Mira\*\* opens:\n\nHello, Ann\./);
  assert.equal(render({}, { chat: { id: "chat1" }, index: 1 }).before, null);
  assert.equal(render({}, { chat: { id: "old" }, index: 0 }).before, null);
});

const REAL = "/mnt/project-files/promptpipe/card-tests";

test("real cards: Seraphina's V3 wins; the Lighthouse has its 16 entries; Chinese is counted", { skip: !fs.existsSync(REAL) }, () => {
  const pp = pp_build();
  const read = (name) => pp.card_parse({ bytes: new Uint8Array(fs.readFileSync(`${REAL}/${name}`)) });
  assert.equal(read("default_Seraphina.png").format, "V3");
  const light = read("the-lighthouse.png");
  assert.equal(pp.lorebook_entry_list(light).length, 16);
  assert.match(pp.card_summary_get(light), /^V3 · [\d,]+ words · 16 lorebook entries$/);
  const json = pp.card_parse({ bytes: new Uint8Array(fs.readFileSync(`${REAL}/peiyu.v2.json`)) });
  assert.ok(pp.lorebook_words_get(json) > 21, "Peiyu's lorebook isn't counted as whitespace words");
});
