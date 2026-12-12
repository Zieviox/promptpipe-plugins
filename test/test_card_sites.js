"use strict";
// The Card sites plugin with the Character card plugin, and a stand-in PP: what "Import to PP"
// on a card page sends (the card's PNG, or Chub's public data) goes to the preview, and a card
// from Chub's data has Chub's fields in the right places (card-fetcher's map). No screen.
const test = require("node:test");
const assert = require("node:assert/strict");
const { plugins_load } = require("./harness.js");

const NODE = {
  name: "Kai the cook",
  fullPath: "ann/kai-1234",
  topics: ["cook"],
  definition: {
    name: "Kai",
    personality: "Kai is a cook.",
    tavern_personality: "Warm",
    first_message: "Hi, {{user}}.",
    example_dialogs: "<START>",
    description: "Made for fun.",
    alternate_greetings: ["Hello."],
    embedded_lorebook: { entries: [{ keys: ["soup"], content: "Kai makes soup.", enabled: true }] },
  },
};

const png_build = (json) => {
  const body = Buffer.from(
    `chara\0${Buffer.from(JSON.stringify(json)).toString("base64")}`,
    "latin1",
  );
  const head = Buffer.alloc(8);
  head.writeUInt32BE(body.length, 0);
  head.write("tEXt", 4, "latin1");
  const end = Buffer.from([0, 0, 0, 0, 73, 69, 78, 68, 0, 0, 0, 0]);
  const start = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([start, head, body, Buffer.alloc(4), end]).toString("base64");
};

// Both plugins, the sheets and toasts kept, the app's own requests answered by `answer`.
const pp_build = (answer = () => ({ status: 403, body: "" })) => {
  const pp = plugins_load(["cards", "card-sites"], { http_fetch: answer });
  pp.sheets = [];
  pp.toasts = [];
  pp.sheet_open = (name, data) => pp.sheets.push({ name, data });
  pp.toast = (text) => pp.toasts.push(text);
  pp.ui_set = () => {};
  return pp;
};

const card_import = async (pp, data) => {
  await Promise.all(pp.events.card_site_import.map((f) => f(data)));
  const sheet = pp.sheets.find((s) => s.name === "Card preview");
  return sheet && sheet.data.cards[0];
};

test("a card from Chub's public data has Chub's fields in the right places", () => {
  const { card, name } = pp_build().card_node_read(NODE, "kai-1234");
  assert.equal(name, "kai-1234.json");
  assert.equal(card.format, "V2");
  assert.equal(card.data.name, "Kai");
  assert.equal(card.data.description, "Kai is a cook.");
  assert.equal(card.data.personality, "Warm");
  assert.equal(card.data.first_mes, "Hi, {{user}}.");
  assert.equal(card.data.mes_example, "<START>");
  assert.equal(card.data.creator_notes, "Made for fun.");
  assert.deepEqual(card.data.alternate_greetings, ["Hello."]);
  assert.deepEqual(card.data.tags, ["cook"]);
  assert.equal(card.data.creator, "ann");
  assert.equal(card.data.character_book.entries.length, 1);
});

test("Import to PP: the page's Chub data goes to the preview", async () => {
  const url = "https://chub.ai/characters/ann/kai-1234";
  const found = await card_import(pp_build(), { url, node: NODE });
  assert.equal(found.card.data.first_mes, "Hi, {{user}}.");
});

test("Import to PP: the page's PNG goes to the preview, with the card in it", async () => {
  const png = png_build({ spec: "chara_card_v2", data: { name: "Mira", first_mes: "Ahoy." } });
  const url = "https://chub.ai/characters/ann/mira";
  const found = await card_import(pp_build(), { url, png });
  assert.equal(found.card.data.name, "Mira");
  assert.equal(found.name, "mira.png");
});

test("Import to PP: when nothing works, the message says what each try got", async () => {
  const pp = pp_build();
  const url = "https://chub.ai/characters/ann/kai-1234";
  assert.equal(await card_import(pp, { url, error: "picture: answered 404" }), undefined);
  assert.match(pp.toasts[0], /could not read the card\. Page: picture: answered 404\.$/);
  assert.ok(!pp.sent.some((s) => s.name === "http_fetch"), "only the page reads Chub's card");
});

test("Import to PP on a page that is not a card's page says so", async () => {
  const pp = pp_build();
  await card_import(pp, { url: "https://chub.ai/characters" });
  assert.match(pp.toasts[0], /this is not a card page/);
});

test("Chub's card pages show the Import to PP button", () => {
  const [chub] = pp_build().card_site_list();
  const pages = chub.card_pages.map((p) => new RegExp(p));
  assert.equal(chub.name, "Chub");
  assert.ok(pages.some((p) => p.test("https://chub.ai/characters/ann/kai-1234")));
  assert.ok(!pages.some((p) => p.test("https://chub.ai/characters")));
});

// ---------- the other sites (card-fetcher's site logic): what the page sends, to the card ----------

const site_import = (pp, payload) =>
  card_import(pp, { url: "https://example.org/", id: "ann/kai", ...payload });

test("Character Tavern: the site's fields over the picture's card, its openings first", async () => {
  const png = png_build({
    spec: "chara_card_v2",
    data: { name: "Kai", description: "Old.", first_mes: "Hi.", alternate_greetings: ["Yo."] },
  });
  const data = {
    id: 7,
    name: "Kai the cook",
    definition_character_description: "New.",
    definition_first_message: "",
    description: "Notes.",
  };
  const more = { openings: ["Hey.", "Yo."] };
  const found = await site_import(pp_build(), { site: "character-tavern", data, more, png });
  assert.equal(found.card.data.description, "New.");
  assert.equal(found.card.data.first_mes, "Hi.", "a blank site field keeps the card's");
  assert.equal(found.card.data.creator_notes, "Notes.");
  assert.deepEqual(found.card.data.alternate_greetings, ["Hey.", "Yo."]);
  assert.equal(found.name, "kai.png");
});

test("WyvernChat: no card in the picture, so the card is the site's data", async () => {
  const pp = pp_build(() => ({ status: 200, body: Buffer.from("not a png").toString("base64") }));
  const entry = { keys: ["soup"], content: "Kai makes soup.", priority: 5, insertion_order: 2 };
  const data = {
    chat_name: "Kai",
    description: "A cook.",
    first_mes: "Hi.",
    character_note: "Stay warm.",
    shared_info: "Group text.",
    lorebooks: [{ name: "Food", entries: [entry] }],
    lexicon: [{ keys: ["pan"], content: "A pan." }],
  };
  const found = await site_import(pp, { site: "wyvern", data, pictures: ["https://x.org/a.png"] });
  const card = found.card.data;
  assert.equal(found.card.format, "V2");
  assert.equal(card.name, "Kai");
  assert.equal(card.first_mes, "Hi.");
  assert.equal(card.creator_notes, "Group text.");
  assert.deepEqual(card.extensions.depth_prompt, {
    prompt: "Stay warm.",
    depth: 4,
    role: "system",
  });
  assert.equal(card.character_book.entries.length, 2);
  assert.equal(card.character_book.entries[0].insertion_order, 5);
  assert.equal(card.character_book.entries[0].extensions.depth, 2);
  assert.ok(pp.sent.some((s) => s.name === "http_fetch" && s.data.url === "https://x.org/a.png"));
});

test("PepHop and NyaiMe: their field names; NyaiMe's post text before the creator notes", async () => {
  const pephop = { name: "Kai", personality: "A cook.", first_message: "Hi." };
  const p = await site_import(pp_build(), { site: "pephop", data: pephop });
  assert.equal(p.card.data.description, "A cook.");
  assert.equal(p.card.data.first_mes, "Hi.");
  const png = png_build({ spec: "chara_card_v2", data: { name: "Kai", creator_notes: "Mine." } });
  const post = { Title: "Kai post", Content: "From the post." };
  const n = await site_import(pp_build(), { site: "nyaime", data: post, png });
  assert.equal(n.card.data.creator_notes, "From the post.\n\nMine.");
});

test("a site page that could not read the card says what it got", async () => {
  const pp = pp_build();
  await site_import(pp, { site: "aicc", error: "answered 404" });
  assert.match(pp.toasts[0], /could not read the card\. Page: answered 404\./);
});

test("AI Character Cards: its fields by the first name found (2026-12-12 site)", async () => {
  const fields = { name: "Nora", description: "A coder.", firstMessage: "Hi." };
  const c = await site_import(pp_build(), { site: "aicc", id: "4575", data: fields });
  assert.equal(c.card.data.name, "Nora");
  assert.equal(c.card.data.description, "A coder.");
  assert.equal(c.card.data.first_mes, "Hi.");
});

test("no card and a failed page data read: the message gives the page's note", async () => {
  const pp = pp_build();
  const note = "page data: answered 404";
  await site_import(pp, { site: "character-tavern", id: "a/b", data: {}, pictures: [], note });
  assert.match(pp.toasts[0], /could not read the card\. Page: page data: answered 404\./);
});

test("each site's card page pattern finds the card's id", () => {
  const ids = {
    chub: ["https://venus.chub.ai/characters/ann/kai-12", "ann/kai-12"],
    "character-tavern": ["https://character-tavern.com/character/ann/Kai%20V4", "ann/Kai%20V4"],
    wyvern: ["https://app.wyvern.chat/characters/_B8BVCYHCqLJLg84Cft3rk", "_B8BVCYHCqLJLg84Cft3rk"],
    pephop: [
      "https://pephop.ai/characters/75882045-96ef-41eb-bb23-ca1a3fe67aee_character-jessie",
      "75882045-96ef-41eb-bb23-ca1a3fe67aee",
    ],
    nyaime: ["https://nyai.me/ai/bots/Test_aru", "Test_aru"],
    aicc: ["https://aicharactercards.com/cards/4575", "4575"],
  };
  for (const site of pp_build().card_site_list()) {
    const [url, id] = ids[site.id];
    const m = site.card_pages.map((p) => url.match(new RegExp(p))).find(Boolean);
    assert.equal(m && m[1], id, site.id);
  }
});
