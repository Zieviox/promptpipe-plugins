"use strict";
// The app end to end, headless: the real loader, EVERY plugin (the Iske screen, Memory, the
// providers…) on the stand-in core and platform (flow.js). It drives the real paths the phone uses
// and fails on any error the page or the app's log reports, so a bug like rw4's "levels is
// undefined" (two plugins sharing a name) shows here, not on the phone. The screen's own
// regressions are in test_flow_ui.js. Run: npm run flow. NOT TESTED against the phone, up for
// refinement (Gtex 2026-11-30: a harness that tests functionality, not only the screen).
const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {
  REPLY,
  SITE_REPLY,
  run_start,
  run_stop,
  problems_get,
  screen_text,
  message_send,
  problems_none,
} = require("./flow.js");

const first_send = async (run) => {
  const { page, core } = run;
  await page.evaluate(() => PP.command_run("chat_new"));
  await message_send(run, "How do tides work?");
  const replies = await page.evaluate(() => PP.state_get().turns.map((t) => t.reply));
  assert.ok(replies.includes(REPLY), "the reply is in the chat");
  const sent = core.sent.at(-1).messages.at(-1).content;
  assert.ok(sent.includes("How do tides work?"), "the message goes out");
  assert.ok(sent.includes("Write in a quiet, close voice."), "with the profile's prompt");
  const saved = Object.entries(core.files).filter(
    ([k, v]) => k.endsWith(".md") && v.includes(REPLY),
  );
  assert.equal(saved.length, 1, "the chat's text file holds the reply");
  await problems_none(run);
};

const folder_move = async (run) => {
  const { page } = run;
  const file_get = () => page.evaluate(() => PP.state_get().chats.find((c) => c.id === "c5").file);
  await page.evaluate(() => PP.chats_move(["c5"], { folder: "Drafts" }, "moved to Drafts"));
  assert.match(await file_get(), /^Drafts\//);
  await page.evaluate(() => PP.chats_move(["c5"], { folder: "" }, "moved out"));
  assert.doesNotMatch(await file_get(), /\//);
  await problems_none(run);
};

const profile_switch = async (run) => {
  const { page, core } = run;
  const count = core.sent.length;
  await page.evaluate(() => PP.profile_pick(PP.chat_get(PP.state_get()), "p2"));
  await message_send(run, "Again, shorter.");
  assert.equal(core.sent.length, count + 1);
  const last = core.sent.at(-1).messages.at(-1).content;
  assert.ok(
    !last.includes("Write in a quiet, close voice."),
    "the old profile's prompt isn't sent",
  );
  await problems_none(run);
};

const catalogue_check = async (run) => {
  const r = await run.page.evaluate(() => PP.call_send("catalogue_load", {}));
  assert.deepEqual(r.failed, []);
  assert.deepEqual(
    r.updates.map((u) => u.id),
    ["memory"],
  );
  await problems_none(run);
};

// Memory over its max (1,000 characters here) sums up the older turns through the provider and
// keeps the summary in the chat's data.
const memory_check = async (run) => {
  const { page } = run;
  await page.evaluate(() => PP.profile_pick(null, "p1"));
  await page.evaluate(() => PP.command_run("chat_new"));
  const long = "The harbour at dusk, the boats knocking. ".repeat(15);
  await message_send(run, `One: ${long}`);
  await message_send(run, `Two: ${long}`);
  const levels = () => {
    const s = PP.state_get();
    return ((PP.chat_data_get(s, s.ui.chat, "memory") || {}).levels || []).length;
  };
  await page.waitForFunction(levels, null, { timeout: 10000 }).catch(async () => {
    assert.fail(`no summary: ${JSON.stringify(await problems_get(page, run.errors))}`);
  });
  await problems_none(run);
};

// The provider new chats start with.
const provider_set = (page, id) =>
  page.evaluate(
    (p) =>
      PP.apply_try((s) =>
        PP.record_set(s, { collection: "settings", fields: { "chats.provider": p } }),
      ),
    id,
  );

// A new chat on a web site (Qwen Chat): the page opened through the platform, the message typed
// there, the site's reply in the chat with its reference.
const site_send = async (run) => {
  const { page, core } = run;
  await provider_set(page, "qwen-chat");
  await page.evaluate(() => PP.command_run("chat_new"));
  await message_send(run, "Why are there two tides?");
  assert.ok(core.site_sent.at(-1).includes("Why are there two tides?"), "typed on the site");
  const turn = await page.evaluate(() => PP.state_get().turns.at(-1));
  assert.equal(turn.reply, SITE_REPLY);
  await problems_none(run);
};

// A move undone: the chat is back where it was; the move's toast says what happened (never the
// word "Toast": Prism's regression 7).
const undo_check = async (run) => {
  const { page } = run;
  const file_get = () => page.evaluate(() => PP.state_get().chats.find((c) => c.id === "c4").file);
  const was = await file_get();
  await page.evaluate(() => PP.chats_move(["c4"], { folder: "Drafts" }, "moved to Drafts"));
  assert.match(await file_get(), /^Drafts\//);
  const toast = await page.locator("#iske-host .toast").first().innerText();
  assert.ok(toast.trim() && !/^Toast$/.test(toast.trim()), `the toast shows its words: ${toast}`);
  await page.evaluate(() => PP.command_run("undo"));
  await page.waitForFunction(
    (w) => PP.state_get().chats.find((c) => c.id === "c4").file === w,
    was,
  );
  await problems_none(run);
};

// Find: a chat found by a word of its name, and opened from the results.
const find_check = async (run) => {
  const { page } = run;
  await page.evaluate(() => PP.command_run("find"));
  await page.locator("#iske-host input").first().fill("Harbour");
  const hit = page.locator("#iske-host .drawer", { hasText: "Harbour story draft" }).first();
  await hit.waitFor({ timeout: 3000 });
  await page.locator("#iske-host .drawer >> text=Harbour story draft").first().click();
  await page.waitForFunction(() => PP.state_get().ui.chat === "c1", null, { timeout: 3000 });
  await problems_none(run);
};

// Base64 in the profile: the message goes out encoded with the instruction, the base64 reply
// comes back decoded.
const base64_check = async (run) => {
  const { page, core } = run;
  await page.evaluate(() => PP.profile_pick(null, "p3"));
  await page.evaluate(() => PP.command_run("chat_new"));
  await message_send(run, "Encode me");
  const sent = core.sent.at(-1).messages.at(-1).content;
  assert.ok(sent.includes(Buffer.from("Encode me").toString("base64")), "the message encoded");
  assert.equal(await page.evaluate(() => PP.state_get().turns.at(-1).reply), REPLY);
  await page.evaluate(() => PP.profile_pick(null, "p1"));
  await problems_none(run);
};

// A failed send whose error message is an object shows words, never "[object Object]" (Prism's
// regression 2). The failure itself is expected here, so only that is checked.
const failure_words = async (run) => {
  const { page, core } = run;
  core.fail_next = {
    status: 500,
    body: JSON.stringify({ error: { message: { detail: "Busy" } } }),
  };
  await page.locator("#iske-host textarea").first().fill("This one fails");
  await page.evaluate(() => PP.command_run("send"));
  await page.waitForFunction(() => PP.state_get().sends.some((s) => s.status === "failed"));
  try {
    const drawn = () =>
      /This one fails/.test(document.querySelector("#iske-host").shadowRoot.textContent);
    await page.waitForFunction(drawn, null, { timeout: 3000 }).catch(() => {});
    const shown = await screen_text(page);
    assert.ok(shown.includes("This one fails"), `the failed message is in the chat: ${shown}`);
    assert.ok(!shown.includes("[object Object]"), "the failure is in words");
    const log = await page.evaluate(() => JSON.stringify(PP.state_get().log.entries));
    assert.ok(!log.includes("[object Object]"), `the log says it in words too: ${log}`);
  } finally {
    await failures_dismiss(page);
  }
};

// The failed sends dismissed and the log cleared, so the next checks start clean.
const failures_dismiss = (page) =>
  page.evaluate(async () => {
    const failed = PP.state_get().sends.filter((s) => s.status === "failed");
    for (const s of failed)
      await PP.call_send("failure_resolve", { send: s.id, choice: "dismiss" });
    PP.log_clear();
  });

// A new sub-chat on the site: the next send starts a fresh site chat (the provider's start
// address), and the app's chat keeps both turns.
const sub_chat_check = async (run) => {
  const { page, core } = run;
  await page.evaluate(() => PP.sheet_open("Sub-chats"));
  await page.locator("#iske-host >> text=New sub-chat on Qwen Chat").first().click();
  const before_count = core.navigated.length;
  await message_send(run, "A fresh start");
  const went = core.navigated.slice(before_count);
  await provider_set(page, "openai");
  assert.ok(went.includes("https://chat.qwen.ai/"), `a fresh site chat: ${JSON.stringify(went)}`);
  await problems_none(run);
};

// An AI's answer (Make a plugin with AI) installs, the app restarts, and the plugin's chat
// commands, sheet rows and settings show (Gtex 2026-11-30: the AI's character-lorebook plugin).
const ANSWER = fs.readFileSync(
  path.join(__dirname, "fixtures", "character-lorebook.answer.md"),
  "utf8",
);
const assert_soon = async (check, what) => {
  for (let i = 0; i < 50 && !check(); i++) await new Promise((r) => setTimeout(r, 100));
  assert.ok(check(), what);
};
const restart = async (run) => {
  await run.page.reload();
  await run.page.locator("#iske-host .topbar").first().waitFor({ timeout: 15000 });
};
const ai_plugin_check = async (run) => {
  const { page, core } = run;
  await page.evaluate(() => PP.sheet_open("plugin_guide"));
  await page
    .locator('#iske-host textarea[aria-label="Paste the AI\'s whole answer here"]')
    .fill(ANSWER);
  await page.locator("#iske-host >> text=Install the answer").first().click();
  await assert_soon(() => core.started === 1, "the app restarts itself");
  await restart(run);
  await page.evaluate(() => PP.chat_open(PP.state_get().chats[0].id));
  await page.evaluate(() => PP.sheet_open("chat"));
  await page.locator("#iske-host >> text=Character card").first().click();
  await page.locator("#iske-host >> text=Personality").first().waitFor({ timeout: 3000 });
  await page.evaluate(() => PP.sheet_open("plugin", { id: "character-lorebook" }));
  const whole = page.locator("#iske-host .row", { hasText: "Match lore keys as whole words" });
  await whole.locator("input[type=checkbox]").first().click();
  const setting = () =>
    PP.plugin_setting_get(
      PP.state_get(),
      PP.chat_get(PP.state_get()),
      "character-lorebook",
      "whole_words",
    );
  await page.waitForFunction((f) => eval(f)() === false, setting.toString(), { timeout: 3000 });
  await page.locator('#iske-host >> text="Lorebook"').first().click();
  await page.locator("#iske-host >> text=Add entry").first().waitFor({ timeout: 3000 });
  await problems_none(run);
};

describe("the app end to end (stand-in core, every plugin)", () => {
  const run = {};
  before(() => run_start(run));
  after(() => run_stop(run));
  const slow = { timeout: 30000 };
  test("a new chat: typed, sent, the reply arrives and the chat is saved", slow, () =>
    first_send(run),
  );
  test("a chat moves into a folder and out again (the drawer's drag)", () => folder_move(run));
  test("a profile change is the chat's own and the next send uses it", slow, () =>
    profile_switch(run),
  );
  test("Memory sums up a chat over its max", slow, () => memory_check(run));
  test("a new chat on a web site gets the site's reply", slow, () => site_send(run));
  test("a new sub-chat starts a fresh site chat", slow, () => sub_chat_check(run));
  test("a move is undone, and its toast says what happened", () => undo_check(run));
  test("Find finds a chat and opens it", () => find_check(run));
  test("Base64 encodes the message and decodes the reply", slow, () => base64_check(run));
  test("a failure whose message is an object shows words", slow, () => failure_words(run));
  test("the official catalogue loads and offers an update", () => catalogue_check(run));
  test("an AI's plugin installs and its commands, rows and settings show", slow, () =>
    ai_plugin_check(run),
  );
});
