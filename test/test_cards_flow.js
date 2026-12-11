"use strict";
// The Character card plugin on the real app (flow.js): a card imported from a file, shown in the
// Prompt Library, picked for a chat in Quick edit, sent with a message by the profile's block, a
// field turned off, and the opening shown. Real cards from the project's test set (skipped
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

// The Card block, above your message, in the open profile.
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

describe("the Character card plugin", { skip: !fs.existsSync(REAL) }, () => {
  before(async () => {
    await run_start(run);
    run.core.picked = [file("default_Seraphina.png"), file("the-lighthouse.png")];
  });
  after(() => run_stop(run));

  test("cards come in from files through a preview, and the Prompt Library lists them", async () => {
    const { page } = run;
    await page.evaluate(() => PP.command_run("card_import"));
    await settle(page);
    assert.match(await screen_text(page), /Seraphina\nV3 · \d+ words · 4 lorebook entries/);
    await tap(page, "Add to the library");
    assert.match(await screen_text(page), /The Lighthouse at Grey Hollow/);
    assert.match(await screen_text(page), /A long card/);
    await tap(page, "Add to the library");
    await page.evaluate(() => PP.sheet_open("Prompt Library"));
    await settle(page);
    const text = await screen_text(page);
    assert.match(text, /Seraphina\nV3 · /);
    assert.match(text, /The Lighthouse at Grey Hollow\nV3 · [\d,]+ words · 16 lorebook entries/);
    assert.equal(await page.evaluate(() => PP.state_get().library.length), 2);
    await page.evaluate(() => PP.sheet_close());
  });

  test("a chat picks a card in Quick edit, and the block sends it with the first message", async () => {
    const { page } = run;
    await block_add();
    await quick_edit();
    await tap(page, "Pick a card");
    await tap(page, "Seraphina");
    await message_send(run, "Hello there");
    const sent = last_sent();
    assert.match(sent, /\[Character: Seraphina\]/);
    assert.match(sent, /The character already opened with: /);
    assert.match(sent, /Hello there/);
    assert.match(await screen_text(page), /Seraphina\*{0}.*opens|opens:/);
    const own = await page.evaluate(() => PP.state_get().chat_data.map((d) => d.plugin));
    assert.ok(own.length === 0 || own.includes("cards"), "kept for the chat only once it has a second message");
  });

  test("a field turned off in Quick edit isn't sent; the opening goes only with the first message", async () => {
    const { page } = run;
    await quick_edit();
    await tap(page, "Description");
    await message_send(run, "And then?");
    const sent = last_sent();
    assert.doesNotMatch(sent, /The character already opened with/, "the opening goes once");
    assert.doesNotMatch(sent, /\[Character: Seraphina\]/, "Seraphina's only field is its description");
    assert.match(sent, /And then\?/);
    const own = await page.evaluate(() => PP.state_get().chat_data.find((d) => d.plugin === "cards"));
    assert.deepEqual(own.data.cards[0].fields_off, ["description"]);
    await problems_none(run);
  });

  test("turned on again, the card goes with the next message", async () => {
    await quick_edit();
    await tap(run.page, "Description");
    await message_send(run, "One more");
    assert.match(last_sent(), /\[Character: Seraphina\]/);
    assert.doesNotMatch(last_sent(), /already opened with/);
  });
});
