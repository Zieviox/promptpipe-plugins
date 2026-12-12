"use strict";
// The end-to-end harness's parts (test_flow.js, test_flow_ui.js): the stand-in core with every
// plugin, the stand-in platform (an OpenAI-style API, a web site's page, the phone's services),
// the page started on them, a message sent and waited for, and what went wrong so far.
// NOT TESTED against the phone, up for refinement.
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
  // Sub-chats routes only for a profile it's on in (a send hook, PLUGINS.md).
  config.blocks.push({ id: "b12", profile: "p1", type: "plugin", plugin: "sub-chats", on: true });
  config.profiles.push({ id: "p2", name: "Plain", plugin_settings: {} });
  config.blocks.push({ id: "b9", profile: "p2", type: "message" });
  config.profiles.push({ id: "p3", name: "Base64", plugin_settings: {} });
  config.blocks.push({
    id: "b10",
    profile: "p3",
    type: "plugin",
    plugin: "base64",
    scope: "message",
    on: true,
  });
  config.blocks.push({ id: "b11", profile: "p3", type: "message" });
  config.settings["chats.provider"] = "openai";
  config.provider_choices.openai = { model: "test-model" };
  core.files["app/config.json"] = JSON.stringify(config);
  core.sent = [];
  core.site_sent = [];
  core.navigated = [];
  core.events = [];
  core.platform = { ...platform_build(core), ...site_platform_build(core) };
  core.catalogue_verify = () => ({ entries: [{ id: "memory", version: "9.0.0", min_app: "0" }] });
  return core;
};

// The phone's side: the API's answers, an empty key list, the history kept, the bars and keyboard
// set (nothing to see here), the clipboard, and the signed catalogue's files fetched.
const platform_build = (core) => ({
  http_fetch: (d) => {
    if (d.url.endsWith("/models")) return { status: 200, body: '{"data":[{"id":"test-model"}]}' };
    if (d.url.includes("raw.githubusercontent.com")) return { status: 200, body: "c2ln" };
    core.sent.push(JSON.parse(d.body || "{}"));
    return core.fail_next ? failure_take(core) : { status: 200, body: answer_build(d.body) };
  },
  credential_list: () => [],
  // The file picker: the files a test puts in core.picked (each { name, data: base64 }).
  picker_open: () => core.picked || [],
  repo_commit: () => ({ commit: "c1" }),
  commit_list: () => [],
  bars_set: () => ({}),
  keyboard_set: () => ({}),
  vibration_start: () => ({}),
  // What was copied, for a test to read (core.clipboard).
  clipboard_write: (d) => {
    core.clipboard = d.text;
    return {};
  },
  // The phone reloads the screen; the test reloads the page when it sees this.
  app_start: () => {
    core.started = (core.started || 0) + 1;
    return {};
  },
});

// The API's answer: the reply, in base64 when the message asks for it (the Base64 plugin).
const answer_build = (body) => {
  const content = body.includes("Reply with base64 only")
    ? Buffer.from(REPLY).toString("base64")
    : REPLY;
  return JSON.stringify({ choices: [{ message: { content } }] });
};

// A failure the test set up for the next send (`core.fail_next`: the status and the body).
const failure_take = (core) => {
  const failure = core.fail_next;
  core.fail_next = null;
  return failure;
};

// A site's page, as the phone's GeckoView and the page script answer: a page opened and shown, the
// message typed and sent there, the reply read back (its reference and the chat's address).
const site_platform_build = (core) => ({
  // As the phone: an empty address opens the provider's own (Pages.kt page_open).
  page_open: ({ url, provider }) => {
    const at = url || provider.url || "";
    core.navigated.push(at);
    return { id: `pg${core.navigated.length}`, url: at, provider: provider.id, status: "ready" };
  },
  page_navigate: ({ to }) => {
    core.navigated.push(to);
    return {};
  },
  page_close: () => ({}),
  site_shown: () => ({}),
  // The page the site view shows, or null (Pages.kt view_set), for a test to read (core.views).
  view_set: ({ page, region }) => {
    core.views = [...(core.views || []), page || null];
    core.regions = [...(core.regions || []), region || null];
    return {};
  },
  site_model_set: () => ({}),
  site_send: ({ page, text }) => {
    core.site_sent.push(text);
    // The page moves to the new site chat's address once the reply is there (Pages.kt).
    core.events.push({ name: "page_changed", data: { page, url: "https://chat.qwen.ai/c/1" } });
    return { reply: SITE_REPLY, thinking: "", site_ref: "r1", url: "https://chat.qwen.ai/c/1" };
  },
  site_read: () => [],
  // As the page script: an outline, or with `whole` the page's own HTML (routine.js).
  site_report_build: ({ whole }) => ({
    url: "https://chat.qwen.ai/c/1",
    report: whole ? "<html><body><main>The page</main></body></html>" : "== around ==",
  }),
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
// `screen` sets the page's size and pixel density (shots.js: a phone's).
const run_start = async (run, screen = { viewport: { width: 412, height: 915 } }) => {
  run.errors = [];
  run.core = core_make();
  run.server = await server_start(run.core);
  run.browser = await chromium.launch();
  run.page = await run.browser.newPage(screen);
  run.page.on("pageerror", (e) => run.errors.push(e.message));
  await run.page.addInitScript(PLATFORM_RELAY);
  await run.page.goto(`http://127.0.0.1:${run.server.address().port}/`);
  await run.page.locator("#iske-host .topbar").first().waitFor({ timeout: 15000 });
};

const problems_none = async (run) => assert.deepEqual(await problems_get(run.page, run.errors), []);

// Everything the screen shows as text (it draws in a shadow root, which innerText doesn't reach).
const screen_text = (page) =>
  page.evaluate(() => {
    const root = document.querySelector("#iske-host").shadowRoot;
    return [...root.children]
      .filter((e) => e.tagName !== "STYLE")
      .map((e) => e.innerText)
      .join("\n");
  });

const run_stop = async (run) => {
  await run.browser.close();
  run.server.close();
};

module.exports = {
  REPLY,
  SITE_REPLY,
  run_start,
  run_stop,
  message_send,
  problems_get,
  problems_none,
  screen_text,
};
