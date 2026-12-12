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
  assert.match(pp.toasts[0], /could not read the card\. Page: picture: answered 404\./);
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
