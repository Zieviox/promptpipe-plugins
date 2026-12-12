"use strict";
// The Character card plugin: reading V1/V2/V3 cards from PNG and JSON, what a card sends, the
// lorebook, and which cards a chat uses. Pure parts with a stand-in PP; no screen.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { plugins_load } = require("./harness.js");

const SETTINGS = { lookback: 4, opening: true };

const pp_build = () => {
  const pp = plugins_load(["cards"]);
  pp.plugin_setting_get = (state, chat, id, key) => SETTINGS[key];
  pp.chat_data_get = (state, chat, plugin) =>
    (state.chat_data.find((d) => d.id === `${chat}/${plugin}`) || {}).data;
  pp.setting_get = (state, key) => (key === "user.name" ? "Ann" : undefined);
  pp.chat_data_set = (state, chat, plugin, data) => ({ chat, plugin, data });
  pp.apply_try = async (operation) => {
    pp.saved = operation(pp.state_get());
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
  return new Uint8Array(
    Buffer.concat([start, ...Object.entries(texts).map(text), chunk("IEND", Buffer.alloc(0))]),
  );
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
  const bytes = png_build({
    chara: b64(v2({ name: "Old" })),
    ccv3: b64(v3({ name: "New", creator: "me" })),
  });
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
  const ctx = { user: "Ann", first: true, scan: "" };
  const first = pp.card_block_build(CARD, {}, ctx).text;
  assert.match(first, /\[Character: Mira\]\nMira is a sailor\. Ann is her friend\./);
  assert.match(first, /Personality: Dry/);
  assert.match(first, /opened with: Hello, Ann\./);
  const use = { toggles: { personality: false, system_prompt: false } };
  const later = pp.card_block_build(CARD, use, { ...ctx, first: false }).text;
  assert.doesNotMatch(later, /Personality|Stay in character|opened with/);
});

test("a toggle follows the card until a chat changes it; then the chat keeps its own (D38)", () => {
  const pp = pp_build();
  const card = { ...CARD, off: ["scenario"] };
  assert.equal(pp.toggle_get(card, {}, "scenario"), false);
  assert.equal(pp.toggle_get(card, { toggles: { scenario: true } }, "scenario"), true);
  assert.equal(pp.toggle_get(card, { toggles: { personality: false } }, "personality"), false);
  assert.equal(pp.toggle_get(card, { toggles: {} }, "personality"), true);
  assert.doesNotMatch(pp.card_block_build(card, {}, { user: "U", scan: "" }).text, /Scenario/);
});

test("lorebook: always-on first, then keys in the card's order, off entries never", () => {
  const pp = pp_build();
  const ctx = { user: "U", first: false, scan: "The Boat is near the HARBOUR" };
  const out = pp.card_block_build(CARD, {}, ctx);
  assert.deepEqual(
    out.sent.map((e) => e.name),
    ["Law", "Harbour", "Ship"],
  );
  assert.match(
    out.text,
    /\[World info\]\n- The sea has laws\.\n- The harbour smells of tar\.\n- The ship is called Wren\./,
  );
  const quiet = pp.card_block_build(CARD, {}, { ...ctx, scan: "nothing" });
  assert.deepEqual(
    quiet.sent.map((e) => e.name),
    ["Law"],
  );
  assert.equal(pp.card_block_build(CARD, { toggles: { lorebook: false } }, ctx).sent.length, 0);
  assert.deepEqual(pp.lorebook_notes_get(CARD, out), ["Lorebook (Mira): Law, Harbour, Ship"]);
});

test("nothing is left out for size; post-history goes at depth 0; each detail is named (D42, D43)", () => {
  const pp = pp_build();
  const card = {
    ...CARD,
    data: { ...CARD.data, post_history_instructions: "Write short, {{user}}." },
  };
  const out = pp.card_block_build(
    card,
    {},
    { user: "Ann", first: false, scan: "harbour ship boat" },
  );
  assert.equal(out.sent.length, 3);
  assert.doesNotMatch(out.text, /Write short/);
  assert.deepEqual(out.depth, [
    { number: 0, text: "Write short, Ann.", name: "Post-history instructions (Mira)" },
  ]);
  const keys = out.details.map((d) => d.key);
  assert.deepEqual(keys, [
    "description",
    "personality",
    "scenario",
    "system_prompt",
    "post_history_instructions",
    "lorebook",
  ]);
});

test("a lorebook you keep sends its entries with no character heading", () => {
  const pp = pp_build();
  const book = {
    format: "Lorebook",
    data: { name: "Sea", character_book: { entries: CARD.data.character_book.entries } },
  };
  const out = pp.card_block_build(book, {}, { user: "U", first: true, scan: "ship" });
  assert.equal(out.text, "[World info]\n- The sea has laws.\n- The ship is called Wren.");
});

const STATE = {
  library: [{ id: "c1", plugin: "cards", type: "card", name: "Mira", data: CARD }],
  cards_new: [{ card: "c1", toggles: {} }],
  chat_data: [
    {
      id: "chat1/cards",
      chat: "chat1",
      plugin: "cards",
      data: { cards: [{ card: "c1", toggles: { scenario: false }, opened: true }] },
    },
    {
      id: "legacy/cards",
      chat: "legacy",
      plugin: "cards",
      data: { cards: [{ card: "c1", fields_off: ["scenario"], lorebook_off: true }] },
    },
  ],
  turns: [
    { chat: "chat1", message: "we saw a boat", reply: "yes" },
    { chat: "old", message: "a", reply: "b" },
  ],
};

test("a chat uses its own cards; a blank chat uses the pick; an older chat's use still reads", () => {
  const pp = pp_build();
  const get = (id) => pp.chat_card_list(STATE, id && { id });
  assert.equal(get("chat1")[0].toggles.scenario, false);
  assert.equal(get(null)[0].card, "c1");
  assert.equal(get("fresh")[0].card, "c1");
  assert.deepEqual(get("old"), []);
  assert.deepEqual(get("legacy")[0].toggles, { scenario: false, lorebook: false });
});

test("the block's text uses the chat's card and looks back in the chat for keys", () => {
  const pp = pp_build();
  pp.state_set(() => STATE);
  const notes = [];
  const out = pp.hook_get(
    "cards",
    "block_text",
  )({ chat: { id: "chat1" }, message: "tell me", first: false, note: (n) => notes.push(n) });
  assert.doesNotMatch(out.text, /Scenario/);
  assert.match(out.text, /The ship is called Wren/);
  assert.deepEqual(notes, ["Lorebook (Mira): Law, Ship"]);
  assert.ok(out.details.some((d) => d.key === "lorebook"));
});

test("a new chat's first message keeps the blank chat's pick, marked as opened (D39)", () => {
  const pp = pp_build();
  pp.state_set(() => STATE);
  pp.hook_get("cards", "block_text")({ chat: { id: "fresh" }, message: "hi", first: true });
  assert.equal(pp.saved.chat, "fresh");
  assert.deepEqual(pp.saved.data.cards, [{ card: "c1", toggles: {}, opened: true }]);
  pp.saved = null;
  pp.hook_get("cards", "block_text")({ chat: { id: "chat1" }, message: "hi", first: false });
  assert.equal(pp.saved, null);
});

test("the character speaks: name, picture, and the opening until and after it goes (D35, D39)", () => {
  const pp = pp_build();
  pp.state_set(() => STATE);
  const speak = (chat) =>
    pp.hook_get("cards", "character_get")(null, { chat: chat && { id: chat } });
  assert.deepEqual(speak(null), {
    name: "Mira",
    picture: "M",
    opening: "Hello, Ann.",
    sent: false,
  });
  assert.deepEqual(speak("chat1"), {
    name: "Mira",
    picture: "M",
    opening: "Hello, Ann.",
    sent: true,
  });
  assert.equal(speak("old"), null);
  SETTINGS.opening = false;
  assert.equal(speak(null).opening, "");
  SETTINGS.opening = true;
});

test("a PNG card is written with V2 and V3 inside, and reads back as it went", () => {
  const pp = pp_build();
  const png = png_build({ chara: b64(v2({ name: "Old" })), Software: "x" });
  const back = pp.card_parse({ bytes: pp.card_png_write(png, CARD) });
  assert.deepEqual([back.format, back.data.name, back.data.creator], ["V3", "Mira", "x"]);
});

test("a World Info file comes in as entries and goes out as World Info", () => {
  const pp = plugins_load(["cards"]);
  const world = {
    entries: {
      0: {
        key: ["ship"],
        comment: "Ship",
        content: "Wren.",
        constant: false,
        disable: false,
        order: 3,
      },
    },
  };
  const [e] = pp.lorebook_parse(world);
  assert.deepEqual(
    [e.name, e.keys, e.content, e.enabled, e.insertion_order],
    ["Ship", ["ship"], "Wren.", true, 3],
  );
  const item = { data: { data: { character_book: { entries: [e] } } } };
  const out = JSON.parse(pp.lorebook_world_info_format(item)).entries["0"];
  assert.deepEqual(
    [out.key, out.comment, out.content, out.disable, out.order],
    [["ship"], "Ship", "Wren.", false, 3],
  );
});

const REAL = "/mnt/project-files/promptpipe/card-tests";

test(
  "real cards: Seraphina's V3 wins; the Lighthouse has its 16 entries; Chinese is counted",
  { skip: !fs.existsSync(REAL) },
  () => {
    const pp = pp_build();
    const read = (name) =>
      pp.card_parse({ bytes: new Uint8Array(fs.readFileSync(`${REAL}/${name}`)) });
    assert.equal(read("default_Seraphina.png").format, "V3");
    const light = read("the-lighthouse.png");
    assert.equal(pp.lorebook_entry_list(light).length, 16);
    assert.match(pp.card_summary_get(light), /^V3 · [\d,]+ words · 16 lorebook entries$/);
    const json = pp.card_parse({ bytes: new Uint8Array(fs.readFileSync(`${REAL}/peiyu.v2.json`)) });
    assert.ok(
      pp.lorebook_words_get(json) > 21,
      "Peiyu's lorebook isn't counted as whitespace words",
    );
  },
);
