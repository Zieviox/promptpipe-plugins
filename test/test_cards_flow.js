"use strict";
// The Character card plugin on the real app (flow.js): cards imported from files through the
// preview, listed in the Library's Characters, picked for a chat in Quick edit, the opening and
// the picture on the AI side, the card right above your message with no card block, a toggle that
// the chat keeps, and the card block's place. Real cards from the project's test set (skipped
// without them). Run: node --test test/test_cards_flow.js
const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { run_start, run_stop, message_send, problems_none, screen_text } = require("./flow.js");

const REAL = "/mnt/project-files/promptpipe/card-tests";
const run = {};
const file = (name) => ({ name, data: fs.readFileSync(`${REAL}/${name}`).toString("base64") });
const settle = (page) => page.waitForTimeout(600);
const tap = async (page, text) => {
  await page.getByText(text, { exact: true }).first().click();
  await settle(page);
};
// The newest message of the last request (the API takes the whole chat, earlier ones included).
const last_sent = () => run.core.sent.at(-1).messages.at(-1).content;
const quick_edit = async () => {
  await run.page.evaluate(() => {
    while (PP.sheet_top_get(PP.state_get())) PP.sheet_close();
    PP.command_run("quick_edit");
  });
  await settle(run.page);
};

// The Card block, at the top of the open profile (index 0).
const block_add = () =>
  run.page.evaluate(() =>
    PP.record_apply(
      (s) =>
        PP.record_create(s, {
          collection: "blocks",
          id: "bcard",
          index: 0,
          fields: { profile: "p1", type: "plugin", plugin: "cards", scope: "above", on: true },
        }),
      "test: card block",
    ),
  );

const chat_data_get = () =>
  run.page.evaluate(() => PP.state_get().chat_data.find((d) => d.plugin === "cards"));

describe("the Character card plugin", { skip: !fs.existsSync(REAL) }, () => {
  before(async () => {
    await run_start(run);
    run.core.picked = [file("default_Seraphina.png"), file("the-lighthouse.png")];
  });
  after(() => run_stop(run));

  test("cards come in from files through a preview, and the Library's Characters lists them (D34, D41)", async () => {
    const { page } = run;
    await page.evaluate(() => PP.command_run("card_import"));
    await settle(page);
    const preview = await screen_text(page);
    assert.match(preview, /Seraphina\n.*default_Seraphina\.png · V3/);
    assert.match(preview, /4 lorebook entries · 1 greeting · \d+ words/);
    await tap(page, "Add to the library");
    assert.match(await screen_text(page), /The Lighthouse at Grey Hollow/);
    await tap(page, "Add to the library");
    await page.evaluate(() => PP.sheet_open("prompts"));
    await settle(page);
    const text = await screen_text(page);
    assert.match(text, /Prompts[\s\S]*Characters[\s\S]*Lorebooks/);
    assert.match(text, /Seraphina\nV3 · /);
    assert.match(text, /The Lighthouse at Grey Hollow\nV3 · [\d,]+ words · 16 lorebook entries/);
    const library = await page.evaluate(() => PP.state_get().library);
    assert.equal(library.length, 2);
    assert.match(
      library[0].data.picture,
      /^data:image\/jpeg;base64,/,
      "the card's picture is kept",
    );
    await page.evaluate(() => PP.sheets_close());
  });

  test("a new chat with a card shows its opening on the AI side, not sent yet (D35, D39)", async () => {
    const { page } = run;
    await quick_edit();
    await tap(page, "Pick a card");
    await tap(page, "Seraphina");
    await page.evaluate(() => PP.sheets_close());
    await settle(page);
    const text = await screen_text(page);
    assert.match(text, /Seraphina · not sent yet/);
    const pic = await page.evaluate(() => {
      const root = document.querySelector("#iske-host").shadowRoot;
      return [...root.querySelectorAll(".cap .ico.pic img, .item .ico.pic img")].map((i) =>
        i.src.slice(0, 22),
      );
    });
    assert.ok(pic.includes("data:image/jpeg;base64"), "the picture is beside the opening");
    const bar = await page.evaluate(() => {
      const root = document.querySelector("#iske-host").shadowRoot;
      return !!root.querySelector(".botbar .iconbtn .ico.pic img[src^='data:image/jpeg']");
    });
    assert.ok(bar, "the chat bar shows the picture on ⊕");
  });

  test("with no card block, the card goes right above your message with the opening (D37)", async () => {
    const { page } = run;
    await message_send(run, "Hello there");
    const sent = last_sent();
    assert.match(
      sent,
      /\[Character: Seraphina\][\s\S]*The character already opened with: [\s\S]*\n\nHello there$/,
    );
    const text = await screen_text(page);
    assert.doesNotMatch(text, /not sent yet/);
    assert.match(
      text,
      /Seraphina · OpenAI-style API · test-model/,
      "the reply starts with the character's name",
    );
    assert.equal((await chat_data_get()).data.cards[0].opened, true);
  });

  test("a toggle changed in Quick edit belongs to the chat; the opening goes once (D38)", async () => {
    const { page } = run;
    await quick_edit();
    await tap(page, "Description");
    await message_send(run, "And then?");
    const sent = last_sent();
    assert.doesNotMatch(sent, /The character already opened with/, "the opening goes once");
    assert.doesNotMatch(
      sent,
      /\[Character: Seraphina\]/,
      "Seraphina's only field is its description",
    );
    assert.deepEqual((await chat_data_get()).data.cards[0].toggles, { description: false });
    await problems_none(run);
  });

  test("the profile's card block sets where the card goes", async () => {
    await block_add();
    await quick_edit();
    await tap(run.page, "Description");
    await message_send(run, "One more");
    const sent = last_sent();
    assert.match(sent, /^\[Character: Seraphina\]/, "the block is at the top of the profile");
    assert.doesNotMatch(sent, /already opened with/);
  });

  // Gtex 2026-12-12: a card came with no picture and nothing said why. A card whose picture
  // can't be drawn (its image data broken) still comes in, and the preview says why.
  test("a picture that can't be made: the preview says why", async () => {
    const { page } = run;
    const bytes = fs.readFileSync(`${REAL}/default_Seraphina.png`);
    const at = bytes.indexOf("IDAT") + 4;
    bytes.fill(0xff, at, at + 64);
    run.core.picked = [{ name: "broken.png", data: bytes.toString("base64") }];
    await page.evaluate(() => PP.command_run("card_import"));
    await settle(page);
    const preview = await screen_text(page);
    assert.match(preview, /Seraphina\n.*broken\.png · V3/, "the card still comes in");
    assert.match(preview, /No picture: .+\./, "the preview says why");
    await page.evaluate(() => PP.sheets_close());
  });
});
