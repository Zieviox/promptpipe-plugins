"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { plugins_load } = require("./harness.js");

const IDS = ["runtime-records", "runtime-chats", "runtime-profiles", "runtime-send"];

const state_build = () => ({
  schemas: {
    settings: [
      { key: "chats.provider", default: "deepseek" },
      { key: "chats.profile", default: "p1" },
      { key: "sites.pages", default: 2 },
      { key: "git.commit", default: true },
    ],
    collections: {
      chats: { collection: "chats", file: "chat" },
      turns: { collection: "turns", file: "chat", parent: "chat", owner: "chats", fields: [] },
    },
  },
  config: {
    settings: {},
    profiles: [{ id: "p1", name: "Plain", plugin_settings: {} }],
    blocks: [{ id: "m", profile: "p1", type: "message" }],
    groups: [],
    provider_choices: {},
  },
  plugins: [
    {
      id: "deepseek",
      manifest: { name: "DeepSeek", tags: ["provider", "web"], provider: { url: "https://ds" } },
    },
  ],
  prompts: [],
  chats: [
    { id: "c1", name: "New chat", file: "c1.md", tags: ["draft#"] },
    { id: "c2", name: "Other", file: "c2.md", tags: [] },
  ],
  turns: [],
  loaded: ["c1", "c2"],
  sends: [],
  pages: [],
  drafts: [],
  counters: {},
});

// Stand-ins: each site_send waits for the test to finish it.
const world_build = () => {
  const pending = [];
  const navigations = [];
  const files = {};
  let opened = 0;
  const pp = plugins_load(IDS, {
    page_open: (d) => ({ id: `page${(opened += 1)}`, provider: d.provider.id, url: d.url }),
    site_model_set: () => ({}),
    page_navigate: (d) => (navigations.push(d), null),
    site_send: (d) => new Promise((resolve, reject) => pending.push({ d, resolve, reject })),
    site_stop: () => ({}),
    site_read: () => pp.page_shows || [{ message: "x", reply: "from the page", thinking: "" }],
    file_write: (d) => ((files[d.path] = d.data), { revision: "r" }),
    file_read: () => [],
    repo_commit: () => ({}),
    vibration_start: () => ({}),
  });
  pp.hook_run = async (hook, input) => input;
  pp.hook_get = () => null;
  pp.state = state_build();
  return { pp, pending, files, navigations };
};

const tick = async () => {
  for (let i = 0; i < 30; i += 1) await new Promise((r) => setTimeout(r, 0));
};

test("a chat's messages go in order; other chats go side by side (UC2)", async () => {
  const { pp, pending, files } = world_build();
  pp.message_send({ chat: "c1", message: "one" });
  pp.message_send({ chat: "c1", message: "two" });
  pp.message_send({ chat: "c2", message: "elsewhere" });
  await tick();
  assert.deepEqual(
    pending.map((p) => p.d.text),
    ["one", "elsewhere"],
  );
  pending[0].resolve({ reply: "first reply", url: "https://ds/c/1" });
  await tick();
  await tick();
  await tick();
  assert.deepEqual(
    pending.map((p) => p.d.text),
    ["one", "elsewhere", "two"],
  );
  const turn = pp.state.turns.find((t) => t.message === "one");
  assert.equal(turn.reply, "first reply");
  assert.deepEqual(turn.tags, ["draft#1"]);
  const chat = pp.state.chats.find((c) => c.id === "c1");
  assert.equal(chat.name, "one");
  assert.equal(chat.site_url, "https://ds/c/1");
  assert.match(files["c1.md"], /### You\n\none/);
  assert.ok(pp.sent.some((s) => s.name === "repo_commit" && s.data.message === "chat: one (#1)"));
});

test("a failed send keeps its reason; Retry, Edit and Dismiss (UC4)", async () => {
  const { pp, pending } = world_build();
  pp.message_send({ chat: "c2", message: "hello" });
  await tick();
  pending[0].reject({ code: "permission_denied", message: "The site refused it" });
  await tick();
  await tick();
  const failed = pp.state.sends[0];
  assert.equal(failed.status, "failed");
  assert.equal(failed.error.code, "permission_denied");
  await pp.failure_resolve(failed.id, "retry");
  await tick();
  assert.equal(pending.length, 2);
  pending[1].reject({ code: "unavailable", message: "no connection" });
  await tick();
  await tick();
  await pp.failure_resolve(pp.state.sends[0].id, "edit");
  assert.equal(pp.state.sends.length, 0);
  assert.deepEqual(pp.state.drafts, [{ id: "c2", text: "hello", attachments: [] }]);
});

test("a reply cut short is kept with the error", async () => {
  const { pp, pending } = world_build();
  pp.message_send({ chat: "c2", message: "long one" });
  await tick();
  pp.event_send("reply_changed", {
    page: pending[0].d.page,
    reply: "half of it",
    progress: "writing…",
  });
  pending[0].reject({ code: "deadline_exceeded", message: "no activity for 10 min" });
  await tick();
  await tick();
  await tick();
  const turn = pp.state.turns.find((t) => t.message === "long one");
  assert.equal(turn.reply, "half of it");
  assert.equal(turn.error.code, "deadline_exceeded");
  assert.deepEqual(turn.notes, ["cut short: no activity for 10 min"]);
});

test("a side request answers the caller and isn't saved (UC42.3)", async () => {
  const { pp, pending } = world_build();
  const answer = pp.message_send({ message: "summarise this" });
  await tick();
  pending[0].resolve({ reply: "a summary" });
  const result = await answer;
  assert.equal(result.reply, "a summary");
  assert.equal(pp.state.turns.length, 0);
  assert.equal(pp.state.sends.length, 0);
});

test("pages at once: a send waits for a free page (UC1.4)", async () => {
  const { pp, pending } = world_build();
  pp.state.config.settings = { "sites.pages": 1 };
  pp.message_send({ chat: "c1", message: "a" });
  pp.message_send({ chat: "c2", message: "b" });
  await tick();
  await tick();
  assert.equal(pending.length, 1);
  assert.equal(pp.state.sends.find((s) => s.message === "b").status, "waiting");
  pending[0].resolve({ reply: "ok" });
  await tick();
  await tick();
  await tick();
  await tick();
  assert.equal(pending.length, 2);
});

test("two chats never share a site page; a freed page starts one waiting send (H2)", async () => {
  const { pp, pending } = world_build();
  pp.state.config.settings = { "sites.pages": 1 };
  pp.state.pages = [{ id: "page0", provider: "deepseek", url: "https://ds" }];
  pp.state.chats.push({ id: "c3", name: "Third", file: "c3.md", tags: [] });
  pp.state.loaded.push("c3");
  const loads = [];
  const load = pp.chat_load;
  pp.chat_load = (id) => (loads.push(id), load(id));
  for (const chat of ["c1", "c2", "c3"]) pp.message_send({ chat, message: chat });
  for (let i = 0; i < 4; i += 1) await tick();
  assert.equal(pending.length, 1, "one page, one send typing");
  const status = () => pp.state.sends.map((s) => `${s.chat}:${s.status}`).sort();
  assert.deepEqual(status(), ["c1:sending", "c2:waiting", "c3:waiting"]);
  pending[0].resolve({ reply: "ok" });
  for (let i = 0; i < 4; i += 1) await tick();
  assert.equal(pending.length, 2);
  assert.deepEqual(status(), ["c2:sending", "c3:waiting"]);
  assert.equal(
    loads.filter((c) => c === "c3").length,
    1,
    "the send still waiting wasn't run again",
  );
});

test("pages opened at once each go to their own send (H2)", async () => {
  const { pp, pending } = world_build();
  pp.message_send({ chat: "c1", message: "a" });
  pp.message_send({ chat: "c2", message: "b" });
  for (let i = 0; i < 4; i += 1) await tick();
  assert.deepEqual(pending.map((p) => p.d.page).sort(), ["page1", "page2"]);
});

test("a failed or stopped job answers its caller with job_changed, failed (H3)", async () => {
  const { pp, pending } = world_build();
  await pp.job_run({ id: "j4", request: "chat", chat: "c2", message: "hi" });
  await tick();
  await pp.job_run({ id: "j5", request: "chat", chat: "c2", message: "after" });
  pending[0].reject({ code: "unavailable", message: "the site is down" });
  for (let i = 0; i < 3; i += 1) await tick();
  const changed = (job) => pp.sent.filter((s) => s.event === "job_changed" && s.data.job === job);
  const failed = changed("j4").pop().data;
  assert.equal(failed.status, "failed");
  assert.equal(failed.error.message, "the site is down");
  const queued = pp.state.sends.find((s) => s.job === "j5");
  await pp.send_stop(queued.id);
  assert.equal(changed("j5").pop().data.status, "failed", "a job's send stopped before it went");
});

test("a job becomes a send in a new chat and answers with job_changed (UC41)", async () => {
  const { pp, pending } = world_build();
  pp.state.schemas.collections.chats.fields = [];
  await pp.job_run({ id: "j1", request: "chat", message: "from another app" });
  await tick();
  pending[0].resolve({ reply: "hi app" });
  await tick();
  await tick();
  await tick();
  const done = pp.sent.filter((s) => s.event === "job_changed").pop();
  assert.equal(done.data.status, "done");
  const made = pp.state.chats.find((c) => c.id === done.data.chat);
  assert.equal(made.name, "from another app");
  assert.ok(made.created && made.updated, "an API chat is dated like any other");
  assert.equal(done.data.reply, "hi app");
  await pp.job_run({ id: "j2", request: "models" });
  assert.deepEqual(pp.sent.filter((s) => s.event === "job_changed").pop().data.models, ["Plain"]);
});

test("a cancelled job stops its send (#209)", async () => {
  const { pp, pending } = world_build();
  await pp.job_run({ id: "j3", request: "chat", chat: "c2", message: "hi" });
  await tick();
  await pp.job_run({ id: "j3", request: "cancel" });
  assert.ok(pp.sent.some((s) => s.name === "site_stop" && s.data.page === pending[0].d.page));
});

test("Model and Options opens its page through the pool: tracked and within the limit", async () => {
  const { pp } = world_build();
  pp.calls.site_model_list = () => ({ models: ["a"], model: "a", options: [] });
  const listed = await pp.model_list(pp.state, pp.state.chats[0]);
  assert.deepEqual(listed.models, ["a"]);
  assert.equal(pp.state.pages.length, 1, "the page it opened is in the pool");
  await pp.model_list(pp.state, pp.state.chats[0]);
  assert.equal(pp.state.pages.length, 1, "and is reused");
  pp.state = {
    ...pp.state,
    pages: [],
    config: { ...pp.state.config, settings: { "sites.pages": 0 } },
  };
  const full = await pp.model_list(pp.state, pp.state.chats[0]);
  assert.equal(full.error.code, "resource_exhausted");
});

test("page_changed keeps the pool's pages up to date; a closed page leaves it", () => {
  const { pp } = world_build();
  pp.state = {
    ...pp.state,
    pages: [{ id: "p1", provider: "deepseek", url: "", status: "loading" }],
  };
  pp.event_send("page_changed", {
    page: "p1",
    url: "https://ds/c/1",
    title: "Trip",
    status: "ready",
    popup: false,
  });
  assert.deepEqual(pp.state.pages[0], {
    id: "p1",
    provider: "deepseek",
    url: "https://ds/c/1",
    title: "Trip",
    status: "ready",
    popup: false,
  });
  pp.event_send("page_changed", { page: "p1", status: "closed" });
  assert.deepEqual(pp.state.pages, []);
});

test("attachments a provider's plugin can't send are reported, never dropped (UC48)", async () => {
  const { pp, pending } = world_build();
  const file = { id: "a1", name: "map.png", mime_type: "image/png", path: "x/map.png" };
  pp.message_send({ chat: "c2", message: "look", attachments: [file] });
  await tick();
  await tick();
  assert.equal(pending.length, 0, "nothing went to the site");
  const failed = pp.state.sends[0];
  assert.equal(failed.status, "failed");
  assert.equal(failed.error.code, "failed_precondition");
  assert.match(failed.error.message, /DeepSeek's plugin can't send attachments yet \(1 attached\)/);
  await pp.failure_resolve(failed.id, "edit");
  assert.deepEqual(pp.state.drafts[0].attachments, [file], "Edit gives them back");

  const takes = (accepts) => ({ manifest: { name: "Site", provider: { accepts } } });
  assert.equal(pp.attachments_check(takes({ types: ["image/*"], max: 2 }), [file]), null);
  assert.match(
    pp.attachments_check(takes({ types: ["text/*"], max: 2 }), [file]),
    /doesn't take map.png/,
  );
  assert.match(
    pp.attachments_check(takes({ types: ["image/*"], max: 1 }), [file, file]),
    /at most 1/,
  );
});

test("a page shows the chat's own conversation before sending: a new chat starts a new site chat", async () => {
  const { pp, pending, navigations } = world_build();
  // A free page still showing another chat's conversation.
  pp.state = {
    ...pp.state,
    pages: [{ id: "p1", provider: "deepseek", url: "https://ds/c/other" }],
    chats: [
      ...pp.state.chats,
      { id: "c3", name: "Linked", file: "c3.md", tags: [], site_url: "https://ds/c/3" },
    ],
    loaded: [...pp.state.loaded, "c3"],
  };
  pp.message_send({ chat: "c1", message: "fresh" });
  await tick();
  assert.deepEqual(navigations, [{ page: "p1", to: "https://ds", wait: true }], "the site's start");
  pending[0].resolve({ reply: "r", url: "https://ds/c/new" });
  await tick();
  await tick();

  navigations.length = 0;
  pp.state = {
    ...pp.state,
    pages: pp.state.pages.map((p) => ({ ...p, url: "https://ds/c/new" })),
  };
  pp.message_send({ chat: "c3", message: "again" });
  await tick();
  assert.deepEqual(navigations, [{ page: "p1", to: "https://ds/c/3", wait: true }], "its own chat");
  pending[1].resolve({ reply: "r2", url: "https://ds/c/3" });
  await tick();
  await tick();

  navigations.length = 0;
  pp.message_send({ chat: "c3", message: "once more" });
  await tick();
  assert.deepEqual(navigations, [], "already there: not reloaded");
});

test("Check takes the page's newest reply, says why when there's none, and never waits unbounded", async () => {
  const { pp, pending, files } = world_build();
  pp.message_send({ chat: "c2", message: "hello" });
  await tick();
  pending[0].reject({ code: "deadline_exceeded", message: "no reply in time" });
  await tick();
  await tick();
  const failed = pp.state.sends[0];
  await pp.failure_resolve(failed.id, "check");
  const read = pp.sent.find((s) => s.name === "site_read");
  assert.deepEqual(read.data.limits, { idle_min: 0.5, total_min: 3 }, "a bounded wait");
  await tick();
  assert.equal(pp.state.turns.find((t) => t.message === "hello").reply, "from the page");
  assert.equal(pp.state.sends.length, 0);
  assert.ok(files["c2.md"]);

  // Nothing on the page: back to failed, with the reason.
  pp.message_send({ chat: "c2", message: "again" });
  await tick();
  pending[1].reject({ code: "deadline_exceeded", message: "no reply in time" });
  await tick();
  await tick();
  const second = pp.state.sends[0];
  pp.page_shows = [{ message: "again", reply: "", thinking: "" }];
  await pp.failure_resolve(second.id, "check");
  assert.equal(pp.state.sends[0].status, "failed");
  assert.match(pp.state.sends[0].error.message, /shows no reply to this message yet/);

  // Never reached a page.
  pp.state = {
    ...pp.state,
    sends: pp.state.sends.map((s) => ({ ...s, page: undefined })),
  };
  await pp.failure_resolve(second.id, "check");
  assert.match(pp.state.sends[0].error.message, /never reached a site page/);
});

test("a chat's queue holds after a failure, goes on after a good reply, and Send now goes past it", async () => {
  const { pp, pending, files } = world_build();
  pp.message_send({ chat: "c1", message: "one" });
  pp.message_send({ chat: "c1", message: "two" });
  pp.message_send({ chat: "c1", message: "three" });
  await tick();
  pending[0].reject({ code: "unavailable", message: "no connection" });
  await tick();
  await tick();
  assert.equal(pending.length, 1, "two and three wait while one failed");
  assert.equal(pp.hold_get(pp.state, "c1"), "failed");
  const outbox = JSON.parse(files["outbox.json"]);
  assert.deepEqual(
    outbox.sends.map((s) => [s.message, s.status]),
    [
      ["one", "failed"],
      ["two", "queued"],
      ["three", "queued"],
    ],
    "kept on disk: nothing typed is lost to a closed app",
  );

  // Send now: "three" goes past the hold (the failed one stays).
  pp.send_now(pp.state.sends.find((s) => s.message === "three").id);
  await tick();
  assert.equal(pending[1].d.text, "three");
  pending[1].resolve({ reply: "r3", url: "https://ds/c/1" });
  await tick();
  await tick();
  assert.equal(pending.length, 2, "two still waits: one hasn't been answered");

  // Retry one; its good reply lets two go.
  await pp.failure_resolve(pp.state.sends.find((s) => s.message === "one").id, "retry");
  await tick();
  assert.equal(pending[2].d.text, "one");
  pending[2].resolve({ reply: "r1", url: "https://ds/c/1" });
  await tick();
  await tick();
  await tick();
  assert.equal(pending[3].d.text, "two");
});

test("Pause holds a chat's queue until Resume; a reply cut short holds it too", async () => {
  const { pp, pending } = world_build();
  pp.queue_pause("c2", true);
  pp.message_send({ chat: "c2", message: "held" });
  await tick();
  assert.equal(pending.length, 0);
  pp.queue_pause("c2", false);
  await tick();
  assert.equal(pending[0].d.text, "held");
  pp.message_send({ chat: "c2", message: "next" });
  // The reply comes in part way, then the page fails: the part is saved, the queue holds.
  pp.events.reply_changed.forEach((f) => f({ page: pp.state.sends[0].page, reply: "half a re" }));
  pending[0].reject({ code: "unavailable", message: "the AI Page reloaded" });
  await tick();
  await tick();
  await tick();
  assert.equal(pp.state.turns.find((t) => t.message === "held").reply, "half a re");
  assert.equal(pp.hold_get(pp.state, "c2"), "cut short");
  assert.equal(pending.length, 1, "next waits");
});

test("removing a failed message asks where its text goes: back in the box keeps it", async () => {
  const { pp, pending } = world_build();
  pp.message_send({ chat: "c2", message: "a long message I typed" });
  await tick();
  pending[0].reject({ code: "unavailable", message: "no connection" });
  await tick();
  await tick();
  await pp.send_dismiss(pp.state.sends[0].id, "back");
  assert.equal(pp.state.sends.length, 0);
  assert.equal(pp.state.drafts.find((d) => d.id === "c2").text, "a long message I typed");
});

test("a saved reply is checked against the site's version and updated when it differs", async () => {
  const { pp, pending } = world_build();
  pp.state = { ...pp.state, pages: [{ id: "p1", provider: "deepseek", url: "https://ds/c/2" }] };
  pp.message_send({ chat: "c2", message: "tell me" });
  await tick();
  pending[0].resolve({ reply: "the start", url: "https://ds/c/2" });
  await tick();
  await tick();
  const turn = pp.state.turns.find((t) => t.message === "tell me");
  pp.page_shows = [{ message: "tell me", reply: "the start and the whole rest", thinking: "" }];
  const updated = await pp.turn_check(turn.id);
  assert.equal(updated.status, "updated");
  assert.equal(pp.state.turns.find((t) => t.id === turn.id).reply, "the start and the whole rest");
  assert.equal((await pp.turn_check(turn.id)).status, "same");
  assert.equal(pp.state.sends.length, 0, "the check let its page go");
});

test("with the profile off, a message goes exactly as typed and its reply as it came", async () => {
  const { pp, pending } = world_build();
  pp.state = {
    ...pp.state,
    config: {
      ...pp.state.config,
      blocks: [
        { id: "s", profile: "p1", type: "prompt", text: "SYSTEM", send: "every", on: true },
        ...pp.state.config.blocks,
      ],
    },
  };
  let hooked = 0;
  pp.hook_run = async (hook, input) => (hook === "reply_after" && (hooked += 1), input);
  pp.message_send({ chat: "c2", message: "just this", plain: true });
  await tick();
  assert.equal(pending[0].d.text, "just this");
  pending[0].resolve({ reply: "raw reply", url: "https://ds/c/2" });
  await tick();
  await tick();
  assert.equal(hooked, 0, "no reply plugins");
  assert.equal(pp.state.turns.find((t) => t.message === "just this").reply, "raw reply");
});

test("a chat is linked only to a site chat's address, even when the site gives it late", async () => {
  const { pp, pending } = world_build();
  pp.state = {
    ...pp.state,
    plugins: [
      {
        id: "deepseek",
        manifest: {
          name: "DeepSeek",
          tags: ["provider", "web"],
          provider: { url: "https://ds/", chat_urls: ["https://ds/c/*"] },
        },
      },
    ],
  };
  pp.record_apply = async (op) => {
    const r = op(pp.state);
    pp.state = r.state;
    return r;
  };
  pp.message_send({ chat: "c1", message: "first" });
  await tick();
  // The reply came while the page was still on the site's start.
  pending[0].resolve({ reply: "r", url: "https://ds/", site_ref: "msg-1" });
  await tick();
  await tick();
  const chat = () => pp.state.chats.find((c) => c.id === "c1");
  assert.ok(!chat().site_url, "not linked to the start page");
  assert.equal(pp.state.turns.find((t) => t.message === "first").site_ref, "msg-1");
  // Then the page moves to the new site chat's own address.
  const page = pp.state.pages[0];
  pp.events.page_changed.forEach((f) => f({ page: page.id, url: "https://ds/c/42" }));
  await tick();
  assert.equal(chat().site_url, "https://ds/c/42");
});

test("an edit and Send again make new versions; the site regenerates and is switched to the shown versions", async () => {
  const { pp, pending } = world_build();
  const calls = [];
  pp.calls.site_regenerate = (d) => (
    calls.push(["regenerate", d.site_ref]),
    { reply: "again", url: "https://ds/c/2", site_ref: "r-2b" }
  );
  pp.calls.site_version_set = (d) => (calls.push(["version", d.want, d.refs]), { done: true });
  pp.message_send({ chat: "c2", message: "one" });
  await tick();
  pending[0].resolve({ reply: "first", url: "https://ds/c/2", site_ref: "r-1" });
  await tick();
  await tick();
  const one = pp.state.turns.find((t) => t.message === "one");
  // Send again: a new version of "one", by the site's Regenerate on its reply.
  pp.message_send({ chat: "c2", message: "one", replaces: one.id, regenerate: true });
  await tick();
  await tick();
  await tick();
  assert.deepEqual(calls[0], ["regenerate", "r-1"]);
  const versions = pp.state.turns.filter((t) => t.message === "one");
  assert.equal(versions.length, 2, "both versions kept");
  assert.equal(pp.turns_shown(pp.state, "c2").pop().reply, "again", "the new one shown");
  // Back to the first version, then a new message: the site is switched to it first.
  const switched = pp.version_show(pp.state, { turn: versions[1].id, id: one.id });
  pp.state = switched.state;
  pp.message_send({ chat: "c2", message: "two" });
  await tick();
  assert.deepEqual(calls[1], ["version", "r-1", ["r-1", "r-2b"]]);
  pending[1].resolve({ reply: "r", url: "https://ds/c/2", site_ref: "r-3" });
  await tick();
  await tick();
  assert.equal(
    pp.state.turns.find((t) => t.message === "two").parent,
    one.id,
    "follows the shown version",
  );
});
