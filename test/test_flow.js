"use strict";
// The app end to end, headless: the real loader, EVERY plugin (the Iske screen, Memory, the
// providers…) and the stand-in core, with an OpenAI-style API answering from here. It drives the
// real paths the phone uses and fails on any error the page or the app's log reports, so a bug like
// rw4's "levels is undefined" (two plugins sharing a name) shows here, not on the phone.
// Run: npm run flow (or node --test test/test_flow.js). NOT TESTED against the phone, up for
// refinement (Gtex 2026-11-30: a harness that tests functionality, not only the screen).
const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { core_build, server_start, sample_put, PLATFORM_RELAY } = require("./standin.js");

const REPLY = "The tide comes in twice a day.";
const SITE_REPLY = "From the site: the moon pulls the sea.";

// The stand-in core with every plugin installed, the wireframe's sample, a second profile, and
// OpenAI-style answers: a model list and one reply (not streamed: the provider reads the body).
const core_make = () => {
  const core = core_build(() => true);
  sample_put(core);
  const config = JSON.parse(core.files["app/config.json"]);
  config.profiles[0].plugin_settings = { memory: { budget: 1000, chunk: 2, recent: 0, ahead: 0 } };
  config.profiles.push({ id: "p2", name: "Plain", plugin_settings: {} });
  config.blocks.push({ id: "b9", profile: "p2", type: "message" });
  config.settings["chats.provider"] = "openai";
  config.provider_choices.openai = { model: "test-model" };
  core.files["app/config.json"] = JSON.stringify(config);
  core.sent = [];
  core.site_sent = [];
  core.platform = { ...platform_build(core), ...site_platform_build(core) };
  core.catalogue_verify = () => ({ entries: [{ id: "memory", version: "9.0.0", min_app: "0" }] });
  return core;
};

// The phone's side: the API's answers, an empty key list, the history kept, the bars and keyboard
// set (nothing to see here), and the signed catalogue's files fetched.
const platform_build = (core) => ({
  http_fetch: (d) => {
    if (d.url.endsWith("/models")) return { status: 200, body: '{"data":[{"id":"test-model"}]}' };
    if (d.url.includes("raw.githubusercontent.com")) return { status: 200, body: "c2ln" };
    core.sent.push(JSON.parse(d.body || "{}"));
    return { status: 200, body: JSON.stringify({ choices: [{ message: { content: REPLY } }] }) };
  },
  credential_list: () => [],
  repo_commit: () => ({ commit: "c1" }),
  commit_list: () => [],
  bars_set: () => ({}),
  keyboard_set: () => ({}),
  vibration_start: () => ({}),
});

// A site's page, as the phone's GeckoView and the page script answer: a page opened and shown, the
// message typed and sent there, the reply read back (its reference and the chat's address).
const site_platform_build = (core) => ({
  page_open: ({ url, provider }) => ({
    id: `pg${core.site_sent.length + 1}`,
    url,
    provider: provider.id,
  }),
  page_navigate: () => ({}),
  page_close: () => ({}),
  site_shown: () => ({}),
  site_model_set: () => ({}),
  site_send: ({ text }) => {
    core.site_sent.push(text);
    return { reply: SITE_REPLY, thinking: "", site_ref: "r1", url: "https://chat.qwen.ai/c/1" };
  },
  site_read: () => [],
});

// What went wrong so far: the page's errors and the app's own error lines in its log.
const problems_get = (page, errors) =>
  page.evaluate(
    (errs) => [
      ...errs.filter((e) => !/not supported on this platform|unimplemented/.test(e)),
      ...((PP.state_get().log || {}).entries || [])
        .filter((e) => ["error", "send"].includes(e.type) || /^Screen: no function/.test(e.text))
        .map((e) => e.text),
    ],
    errors,
  );

// A message typed in the box and sent; it waits for its reply, and if none comes it fails with
// what went wrong (the page's errors and the log), not only "timed out".
const message_send = async (run, text) => {
  const { page } = run;
  const count = await page.evaluate(() => PP.state_get().turns.length);
  await page.locator("#iske-host textarea").first().fill(text);
  await page.evaluate(() => PP.command_run("send"));
  const replied = (n) => PP.state_get().turns.length > n && !PP.state_get().sends.length;
  await page.waitForFunction(replied, count, { timeout: 10000 }).catch(async () => {
    assert.fail(`no reply to “${text}”: ${JSON.stringify(await problems_get(page, run.errors))}`);
  });
};

// The page on the stand-in core and platform, the screen drawn.
const run_start = async (run) => {
  run.core = core_make();
  run.server = await server_start(run.core);
  run.browser = await chromium.launch();
  run.page = await run.browser.newPage({ viewport: { width: 400, height: 800 } });
  run.page.on("pageerror", (e) => run.errors.push(e.message));
  await run.page.addInitScript(PLATFORM_RELAY);
  await run.page.goto(`http://127.0.0.1:${run.server.address().port}/`);
  await run.page.locator("#iske-host .topbar").first().waitFor({ timeout: 15000 });
};

const problems_none = async (run) => assert.deepEqual(await problems_get(run.page, run.errors), []);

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

// A new chat on a web site (Qwen Chat): the page opened through the platform, the message typed
// there, the site's reply in the chat with its reference.
const site_send = async (run) => {
  const { page, core } = run;
  await page.evaluate(() =>
    PP.apply_try((s) =>
      PP.record_set(s, { collection: "settings", fields: { "chats.provider": "qwen-chat" } }),
    ),
  );
  await page.evaluate(() => PP.command_run("chat_new"));
  await message_send(run, "Why are there two tides?");
  assert.ok(core.site_sent.at(-1).includes("Why are there two tides?"), "typed on the site");
  const turn = await page.evaluate(() => PP.state_get().turns.at(-1));
  assert.equal(turn.reply, SITE_REPLY);
  await problems_none(run);
};

describe("the app end to end (stand-in core, every plugin)", () => {
  const run = { errors: [] };
  before(() => run_start(run));
  after(async () => {
    await run.browser.close();
    run.server.close();
  });
  const slow = { timeout: 30000 };
  test("a new chat: typed, sent, the reply arrives and the chat is saved", slow, () =>
    first_send(run),
  );
  test("a chat moves into a folder and out again (the drawer's drag)", () => folder_move(run));
  test("a profile switch is the chat's own and the next send uses it", slow, () =>
    profile_switch(run),
  );
  test("Memory sums up a chat over its max", slow, () => memory_check(run));
  test("a new chat on a web site gets the site's reply", slow, () => site_send(run));
  test("the official catalogue loads and offers an update", () => catalogue_check(run));
});
