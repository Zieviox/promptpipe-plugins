"use strict";
// The decisions in promptpipe's design/DECISIONS.md, checked on the real screen (flow.js) at
// 412 x 915 dp and UI scale 70. A red check means a change undoes something Gtex agreed: stop and
// ask him. Never edit a check to make it pass; a decision changes only with his words, in
// DECISIONS.md first (Gtex 2026-12-11). Checked in Chromium only, not on the phone.
const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {
  run_start,
  run_stop,
  screen_text,
  problems_get,
  problems_none,
  REPLY,
} = require("./flow.js");

const run = {};

// ---------- helpers ----------

const wait = (page, ms = 500) => page.waitForTimeout(ms);
const chat_open = async (page, id) => {
  await page.evaluate((c) => PP.chat_open(c), id);
  await wait(page);
};
const all_close = async (page) => {
  await page.evaluate(() => PP.ui_set(() => ({ drawer: false, sheets: [], menu: false })));
  await wait(page, 700);
};
const sheet_open = async (page, name, data) => {
  await page.evaluate(([n, d]) => PP.sheet_open(n, d), [name, data]);
  await wait(page, 900);
};

// The icon names and words of the elements a selector finds, in order (shadow root).
const words_get = (page, selector) =>
  page.evaluate(
    (sel) =>
      [...document.querySelector("#iske-host").shadowRoot.querySelectorAll(sel)]
        .filter((e) => e.getBoundingClientRect().height > 0)
        .map((e) => e.innerText.replace(/\s+/g, " ").trim()),
    selector,
  );

// Where an element sits and how big it is, in px; null when there's none.
const box_get = (page, selector) =>
  page.evaluate((sel) => {
    const e = document.querySelector("#iske-host").shadowRoot.querySelector(sel);
    const b = e && e.getBoundingClientRect();
    return b && { x: b.x, y: b.y, width: b.width, height: b.height, right: b.right };
  }, selector);

// ---------- a reply on its way (D10 to D15) ----------

// The API's answer held until released, so a reply stays on its way as long as a check needs.
const answer_hold = () => {
  const fetch = run.core.platform.http_fetch;
  let release;
  const held = new Promise((r) => (release = r));
  run.core.platform.http_fetch = (d) =>
    d.url.includes("chat/completions") ? held.then(() => fetch(d)) : fetch(d);
  return () => {
    run.core.platform.http_fetch = fetch;
    release();
  };
};

// Text typed and sent, waiting until the send is on its way (or queued behind one).
const text_send = async (page, text, status = "sending") => {
  await page.locator("#iske-host textarea").first().fill(text);
  await page.evaluate(() => PP.command_run("send"));
  await page.waitForFunction(
    ([t, st]) => PP.state_get().sends.some((s) => s.message === t && s.status === st),
    [text, status],
  );
  await wait(page);
};

// Until no send is left and the chat has `count` turns.
const saved_wait = (page, count) =>
  page.waitForFunction(
    (n) => !PP.state_get().sends.length && PP.state_get().turns.length === n,
    count,
    { timeout: 10000 },
  );

// One item per turn (D33): the chat's turns, and in each your message's group and the reply's
// (THEIRS: the group with the provider's caption).
const TURNS = ".scroll .grp.follow > .row";
const MINE = ".cell > .grp:has(.bubble)";
const THEIRS = ".cell > .grp:has(> .cap):not(:has(.bubble))";

// The newest reply's parts: every leaf's words, its place from the top of the chat's content and
// its height (px), and whether it's off; your message; and how many turns are shown.
const reply_parts_get = (page) =>
  page.evaluate(
    ([turns, mine, reply]) => {
      const root = document.querySelector("#iske-host").shadowRoot;
      const scroll = root.querySelector(".screen > .scroll");
      const items = [...root.querySelectorAll(turns)];
      const newest = items[items.length - 1];
      const top = (e) =>
        e.getBoundingClientRect().top - scroll.getBoundingClientRect().top + scroll.scrollTop;
      const leaves = [...newest.querySelector(reply).querySelectorAll("*")].filter(
        (e) => !e.children.length && e.getBoundingClientRect().height,
      );
      const part = (e) => ({
        words: e.textContent.trim(),
        top: Math.round(top(e)),
        height: Math.round(e.getBoundingClientRect().height),
        off: !!e.closest("[aria-disabled=true]"),
      });
      const words = newest.querySelector(mine).innerText;
      return { shown: items.length, mine: words, parts: leaves.map(part) };
    },
    [TURNS, MINE, THEIRS],
  );
const words_of = (parts) => parts.map((p) => p.words);
const off_of = (parts) => parts.filter((p) => p.off).map((p) => p.words);

// The send's reply and thinking as if they had all come in (the API's answer brings the same).
const reply_stream = (page) =>
  page.evaluate((text) => {
    const now = Date.parse(PP.time_get());
    const done = {
      reply: text,
      thinking: "Let me think.",
      thinking_at: now - 3000,
      writing_at: now,
    };
    PP.state_set((s) => ({ ...s, sends: s.sends.map((x) => ({ ...x, ...done })) }));
  }, REPLY);

// D11, D12 and D10: from the tap of Send the reply has every part and every action works (Gtex
// 2026-12-12: "yes I want the options"), thinking shows as it comes, and at save nothing moves
// and nothing appears.
const one_reply = async (page) => {
  await chat_open(page, "c1");
  const release = answer_hold();
  await text_send(page, "Tell me about the tide.");
  const first = await reply_parts_get(page);
  assert.match(first.mine, /Tell me about the tide/, "your message is there at once");
  const words = words_of(first.parts);
  for (const w of ["OpenAI-style API · test-model", "more_horiz", "content_copy", "refresh"])
    assert.ok(words.includes(w), `"${w}" there from the first moment: ${words}`);
  for (const w of ["more_vert", "#story", "Add tag"]) assert.ok(words.includes(w), `"${w}" there`);
  assert.deepEqual(off_of(first.parts), [], "every action works while it is written");
  assert.ok(await box_get(page, `${TURNS}:last-child .sdot.busy`), "the busy dot loads");
  assert.ok((await words_get(page, ".botbar .msym")).includes("stop"), "D10: Send is Stop");
  await reply_stream(page);
  await wait(page);
  const streamed = await reply_parts_get(page);
  assert.ok(words_of(streamed.parts).includes("Thought for 3 s"), "D12: thinking shows");
  release();
  await saved_wait(page, 3);
  await wait(page);
  const saved = await reply_parts_get(page);
  assert.deepEqual(off_of(saved.parts), [], "every action on once saved");
  const place = (p) => p.parts.map(({ words, top, height }) => ({ words, top, height }));
  assert.deepEqual(place(saved), place(streamed), "D11, D12: nothing moves or changes at save");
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

// D11 on a site (Gtex 2026-12-12: "The reply is clearly using 2 screens. The text is completely
// off between the loading and final"): the page's live update and its final answer are one read
// (Markdown, the model the page shows), so the reply while written and the saved reply are the
// same, part by part; only the thinking's label may say it's done.
const SITE_FINAL = {
  reply: "The **moon** pulls the sea.\n\n- twice a day",
  thinking: "Tides.",
  site_ref: "r9",
  url: "https://chat.qwen.ai/c/9",
  model: "Qwen3.5-Plus", // what the page shows, not the chat's pick (Qwen3-Max)
};
const site_live_send = async (page) => {
  await page.evaluate((f) => {
    const send = PP.state_get().sends.find((s) => s.status === "sending");
    const { reply, thinking, model } = f;
    PP.event_send("reply_changed", {
      page: send.page,
      progress: "writing",
      reply,
      thinking,
      model,
    });
  }, SITE_FINAL);
  await wait(page);
};
// Each part's words, place and height; the thinking's label may say it's done.
const site_place = (p) => {
  const label = (w) => (/^(Thinking · \d+ s|Thought for \d+ s|Thought)$/.test(w) ? "label" : w);
  return p.parts.map(({ words, top, height }) => ({ words: label(words), top, height }));
};
const site_one_reply = async (page) => {
  const platform = run.core.platform;
  const kept = platform.site_send;
  let release;
  const held = new Promise((r) => (release = r));
  platform.site_send = () => held.then(() => SITE_FINAL);
  const earlier = await problems_get(page, run.errors);
  await provider_set(page, "qwen-chat");
  await page.evaluate(() => PP.command_run("chat_new"));
  await text_send(page, "Why two tides?");
  await site_live_send(page);
  await page.evaluate(() => PP.send_tag_add(PP.state_get().sends[0].id, "tides"));
  await wait(page);
  const live = await reply_parts_get(page);
  release();
  await page.waitForFunction(() => !PP.state_get().sends.length, null, { timeout: 10000 });
  await wait(page);
  const saved = await reply_parts_get(page);
  platform.site_send = kept;
  await provider_set(page, "openai");
  await chat_open(page, "c1");
  for (const w of ["Qwen Chat · Qwen3.5-Plus", "#tides"])
    assert.ok(words_of(live.parts).includes(w), `"${w}" while written: ${words_of(live.parts)}`);
  assert.deepEqual(off_of(live.parts), [], "every action works while it is written");
  assert.deepEqual(site_place(saved), site_place(live), "the same reply, part by part");
  const now = await problems_get(page, run.errors);
  assert.deepEqual(now.slice(earlier.length), [], "nothing went wrong");
};

// D11 and D12 on a Qwen-like page with the real page scripts (Gtex 2026-12-12: "Test sending
// messages and stuff too"): fixtures/qwen-page.html as Gtex's page reports show chat.qwen.ai,
// runtime-site and qwen-chat's scripts run as the phone's page script runs them (ppext page.js),
// and their live events go to the app as the platform sends them, while the reply is written.
const QWEN_PAGE = fs.readFileSync(path.join(__dirname, "fixtures", "qwen-page.html"), "utf8");
const PAGE_JS = path.join(process.env.PP_LOADER || "", "..", "ppext", "page.js");
// The phone's port to the page script (Pages.kt): what page.js posts comes to __pp_out, and calls
// go in through the listener it adds.
const PORT_STUB = `window.browser = { runtime: { connectNative: () => ({
  postMessage: (m) => window.__pp_out(m),
  onMessage: { addListener: (f) => (window.__pp_in = f) },
  onDisconnect: { addListener: () => {} },
}) } };`;
const SITE_CALLS = ["site_send", "site_stop", "site_read", "site_regenerate", "site_model_set"];

// A call to the page as Pages.kt makes it (an id, the reply with that id; a list comes as list).
const port_call = (chain, name, data) =>
  new Promise((done, fail) => {
    const id = String((chain.n += 1));
    chain.waiting.set(id, (m) => {
      chain.waiting.delete(id);
      return m.error ? fail(Object.assign(new Error(m.error.message), m.error)) : done(m.data);
    });
    chain.qwen.evaluate((m) => window.__pp_in(m), { type: "call", id, name, data });
  }).then((r) => (r && r.list ? r.list : r));

// What page.js posts: replies to calls, and events, which go to the app with the page's id.
const port_out = (chain) => (m) => {
  if (m.type === "reply") return chain.waiting.get(m.id)(m);
  if (m.type !== "event") return;
  const e = { name: m.name, data: { ...m.data, page: chain.page } };
  const post = (x) => window.postMessage({ pp: "in", envelope: { type: "event", ...x } }, "*");
  return run.page.evaluate(post, e);
};

const qwen_page_start = async () => {
  const chain = { page: null, waiting: new Map(), n: 0, kept: {} };
  const provider = await run.page.evaluate(() => {
    const s = PP.state_get();
    return PP.provider_build(
      s,
      s.plugins.find((p) => p.id === "qwen-chat"),
    );
  });
  chain.qwen = await run.browser.newPage();
  await chain.qwen.exposeFunction("__pp_out", port_out(chain));
  await chain.qwen.addInitScript(PORT_STUB);
  await chain.qwen.addInitScript({ path: PAGE_JS });
  const html = { contentType: "text/html", body: QWEN_PAGE };
  await chain.qwen.route("https://chat.qwen.ai/**", (route) => route.fulfill(html));
  await chain.qwen.goto("https://chat.qwen.ai/");
  await port_call(chain, "script_run", { provider });
  for (const name of SITE_CALLS) {
    chain.kept[name] = run.core.platform[name];
    run.core.platform[name] = (d) => ((chain.page = d.page), port_call(chain, name, d));
  }
  // The page closed once the calls made to it are answered (a stop the app sent last, say).
  const stop = async () => {
    for (const name of SITE_CALLS)
      if (chain.kept[name]) run.core.platform[name] = chain.kept[name];
      else delete run.core.platform[name];
    for (let i = 0; i < 50 && chain.waiting.size; i += 1) await wait(chain.qwen, 100);
    assert.equal(chain.waiting.size, 0, "every call to the page answered");
    return chain.qwen.close();
  };
  return { qwen: chain.qwen, stop };
};

// A new chat on Qwen, `fn` run on it with the Qwen page, then the chat c1 on the API again; what
// went wrong meanwhile fails the check.
const qwen_chat_run = async (page, fn) => {
  const earlier = await problems_get(page, run.errors);
  const { qwen, stop } = await qwen_page_start();
  await provider_set(page, "qwen-chat");
  await page.evaluate(() => PP.command_run("chat_new"));
  const got = await fn(qwen).finally(stop);
  await provider_set(page, "openai");
  await chat_open(page, "c1");
  const now = await problems_get(page, run.errors);
  assert.deepEqual(now.slice(earlier.length), [], "nothing went wrong");
  return got;
};
const newest_tap = (page, icon) =>
  page.locator(TURNS).last().locator("button", { hasText: icon }).first().click();

// Send again while Qwen still writes (D11, Gtex 2026-12-12: "yes I want the options"): what came
// is kept as a version, the site's own Stop is pressed (its Regenerate shows only then), and the
// new version is the site's regenerated reply, shown 2/2.
const qwen_send_again = (page) =>
  qwen_chat_run(page, async (qwen) => {
    await text_send(page, "Why two tides?");
    await qwen.waitForFunction(() => window.state.phase === "answer", null, { timeout: 10000 });
    await newest_tap(page, "refresh");
    await qwen.waitForFunction(() => window.state.replies === 2, null, { timeout: 15000 });
    await qwen.evaluate(() => (window.state.hold = false));
    const two = () =>
      PP.state_get().turns.some((t) => /Second answer/.test(t.reply)) &&
      !PP.state_get().sends.length;
    await page.waitForFunction(two, null, { timeout: 25000 });
    await wait(page);
    const turns = await page.evaluate(() =>
      PP.state_get().turns.filter((t) => t.chat === PP.state_get().ui.chat),
    );
    assert.equal(await qwen.evaluate(() => window.state.stops), 1, "the site's Stop, pressed once");
    assert.equal(turns.length, 2, "2 versions of the message");
    assert.match(turns[0].reply, /^The/, "what came first is kept");
    assert.ok(
      words_of((await reply_parts_get(page)).parts).includes("2/2"),
      "the new one shows, 2/2",
    );
  });

// Check while Qwen still writes (its Stop still shows): the page's reply as it is now is saved at
// once, with the message's notes, and the page's wait ends.
const qwen_check = (page) =>
  qwen_chat_run(page, async (qwen) => {
    await text_send(page, "Why two tides?");
    await qwen.waitForFunction(() => window.state.phase === "written", null, { timeout: 15000 });
    const send = await page.evaluate(() => PP.state_get().sends[0]);
    const asked = Date.now();
    await page.evaluate((id) => PP.turn_check_run(id), send.turn);
    await page.waitForFunction(() => !PP.state_get().sends.length, null, { timeout: 15000 });
    assert.ok(Date.now() - asked < 5000, "taken at once, not waited for");
    const turns = await page.evaluate(() =>
      PP.state_get().turns.filter((t) => t.chat === PP.state_get().ui.chat),
    );
    assert.equal(turns.length, 1, "one reply");
    assert.match(turns[0].reply, /The \*\*moon\*\* pulls the sea\./, "the page's reply, saved");
    const notes = [...((send.built || {}).notes || []), "checked on the page"];
    assert.deepEqual(turns[0].notes, notes, "the message's notes, and the check");
    assert.equal(await qwen.evaluate(() => window.state.stops), 0, "the site is left alone");
  });

// Sent through the Qwen page: the parts while it thinks, once it's all written (Stop still
// there: not saved yet), and saved.
const qwen_reply_parts = async (page, qwen) => {
  await text_send(page, "Why two tides?");
  // While it thinks (no answer yet on the page): the app has the thinking, the screen shows it.
  const thinks = () => {
    const send = PP.state_get().sends[0];
    return !!send && !!send.thinking && !send.reply && send.thinking;
  };
  const seen = await page.waitForFunction(thinks, null, { timeout: 4000 }).catch(() => null);
  const asked = await qwen.evaluate(() => window.state.phase);
  await wait(page, 300);
  const now = seen && (await seen.jsonValue());
  const thinking = { ...(await reply_parts_get(page)), seen: !!seen, asked, now };
  await qwen.waitForFunction(() => window.state.phase === "written", null, { timeout: 15000 });
  await wait(page, 800);
  const writing = await page.evaluate(() => PP.state_get().sends.length);
  const live = await reply_parts_get(page);
  await qwen.evaluate(() => (window.state.hold = false));
  await page.waitForFunction(() => !PP.state_get().sends.length, null, { timeout: 20000 });
  await wait(page);
  const skips = await qwen.evaluate(() => window.state.skips);
  return { thinking, writing, live, saved: await reply_parts_get(page), skips };
};

const qwen_one_reply = async (page) => {
  const earlier = await problems_get(page, run.errors);
  const { qwen, stop } = await qwen_page_start();
  await provider_set(page, "qwen-chat");
  await page.evaluate(() => PP.command_run("chat_new"));
  const got = await qwen_reply_parts(page, qwen).finally(stop);
  const turn = await page.evaluate(() => PP.state_get().turns.at(-1));
  await provider_set(page, "openai");
  await chat_open(page, "c1");
  const label = words_of(got.thinking.parts).find((w) => /^Thinking · \d+ s$/.test(w));
  assert.ok(got.thinking.seen, `D12: the app got the thinking while the page thought`);
  assert.equal(got.thinking.asked, "thinking", "taken while the page still thought");
  assert.match(got.thinking.now, /^Weighing idea \d+$/, "the title the page shows (a phone)");
  assert.equal(got.skips, 0, "Skip is never tapped");
  assert.ok(label, `D12: thinking shows while it thinks: ${words_of(got.thinking.parts)}`);
  assert.equal(got.writing, 1, "the live parts were taken before the save");
  assert.deepEqual(site_place(got.saved), site_place(got.live), "the same reply, part by part");
  assert.match(turn.reply, /The \*\*moon\*\* pulls the sea\./, "the reply as Markdown");
  assert.match(turn.thinking, /^Idea 1\.[\s\S]*Idea 10\.$/, "the whole thinking, from the drawer");
  assert.equal(turn.model, "Qwen3-Max");
  const now = await problems_get(page, run.errors);
  assert.deepEqual(now.slice(earlier.length), [], "nothing went wrong");
};

// D13: Send again shows the new version in place of the one it replaces, numbered, at once.
const version_in_place = async (page) => {
  const before = await reply_parts_get(page);
  const release = answer_hold();
  await page.evaluate(() => {
    const t = PP.state_get().turns.find((x) => x.message === "Tell me about the tide.");
    PP.message_send({ chat: t.chat, message: t.message, replaces: t.id, regenerate: true });
  });
  await page.waitForFunction(() => PP.state_get().sends.some((s) => s.status === "sending"));
  await wait(page);
  const sending = await reply_parts_get(page);
  assert.equal(sending.shown, before.shown, "in place of the old version, not under it");
  assert.ok(words_of(sending.parts).includes("2/2"), "numbered from the start");
  release();
  await saved_wait(page, 4);
  await wait(page);
  const saved = await reply_parts_get(page);
  assert.equal(saved.shown, before.shown, "still in place once saved");
  assert.ok(words_of(saved.parts).includes("2/2"), "still 2/2");
};

// D14: a message sent while a reply comes waits under the chat, with Send now and Remove.
const queued_reply = async (page) => {
  const release = answer_hold();
  await text_send(page, "First one.");
  await text_send(page, "Second one.", "queued");
  const words = words_of((await reply_parts_get(page)).parts);
  assert.ok(words.includes("Send now") && words.includes("Remove"), `queued: ${words}`);
  release();
  await saved_wait(page, 6);
};

// D15: a failed send says why, with Retry, Edit and Dismiss.
const failed_reply = async (page) => {
  await chat_open(page, "c5");
  await page.evaluate(() => {
    const error = { code: "unavailable", message: "The site didn't answer" };
    const send = { id: "f1", turn: "tf1", chat: "c5", status: "failed", message: "Hi", error };
    PP.state_set((s) => ({ ...s, sends: [...s.sends, { ...send, at: PP.time_get() }] }));
  });
  await wait(page);
  const words = words_of((await reply_parts_get(page)).parts);
  for (const w of ["Retry", "Edit", "Dismiss"]) assert.ok(words.includes(w), `"${w}": ${words}`);
  await page.evaluate(() => PP.state_set((s) => ({ ...s, sends: [] })));
  await wait(page);
};

// The newest send given thinking (and reply text) as if it had come in from the site.
const send_fill = (page, fill) =>
  page.evaluate((f) => {
    const now = Date.parse(PP.time_get());
    const add = {
      thinking: f.thinking,
      thinking_at: now - 2000,
      ...(f.reply && { reply: f.reply, writing_at: now }),
    };
    PP.state_set((s) => ({ ...s, sends: s.sends.map((x) => ({ ...x, ...add })) }));
  }, fill);
const turns_count = (page) => page.evaluate(() => PP.state_get().turns.length);

// D31: the thinking is open while it thinks and folds once the reply is being written; opened by
// a tap, it stays open, also once saved.
const thinking_open = async (page) => {
  await chat_open(page, "c5");
  const count = await turns_count(page);
  const release = answer_hold();
  await text_send(page, "Think first.");
  await send_fill(page, { thinking: "Let me think." });
  await wait(page);
  const thinks = words_of((await reply_parts_get(page)).parts);
  assert.ok(thinks.includes("Let me think."), `open while it thinks: ${thinks}`);
  assert.ok(
    thinks.some((w) => /^Thinking · \d+ s/.test(w)),
    `"Thinking · N s": ${thinks}`,
  );
  await send_fill(page, { thinking: "Let me think.", reply: REPLY });
  await wait(page);
  const writes = words_of((await reply_parts_get(page)).parts);
  assert.ok(!writes.includes("Let me think."), `folded once the reply comes: ${writes}`);
  await page.locator(`${TURNS}:last-child ${THEIRS} > .exp .exh`).first().click();
  release();
  await saved_wait(page, count + 1);
  await wait(page);
  const saved = words_of((await reply_parts_get(page)).parts);
  assert.ok(saved.includes("Let me think."), `a tap's choice stays: ${saved}`);
};

// D32: over the first waiting message, how many wait and Pause; paused, why and Resume.
const queue_pause = async (page) => {
  const count = await turns_count(page);
  const release = answer_hold();
  await text_send(page, "One.");
  await text_send(page, "Two.", "queued");
  const line = async () => (await words_get(page, `${TURNS}:last-child .cell > .grp`))[0];
  const tap = (name) => page.locator(`${TURNS}:last-child .cell button.item`, { hasText: name });
  assert.equal(await line(), "1 message waiting Pause", "over the waiting message, Pause");
  await tap("Pause").click();
  await wait(page);
  assert.equal(await line(), "1 message waiting · paused Resume", "paused, Resume");
  await tap("Resume").click();
  await wait(page);
  assert.equal(await line(), "1 message waiting Pause", "resumed");
  release();
  await saved_wait(page, count + 2);
};

// D33: one item per turn; your message and its reply 16 dp apart, as turns are.
const one_item = async (page) => {
  await chat_open(page, "c1");
  const shown = await page.evaluate(() => PP.turns_shown(PP.state_get(), "c1").length);
  assert.equal((await words_get(page, TURNS)).length, shown, "one item per turn");
  const mine = await box_get(page, `${TURNS}:first-child ${MINE}`);
  const theirs = await box_get(page, `${TURNS}:first-child ${THEIRS}`);
  const next = await box_get(page, `${TURNS}:nth-child(2)`);
  const first = await box_get(page, `${TURNS}:first-child`);
  const gap = (a, b) => Math.round(b.y - (a.y + a.height));
  assert.equal(gap(mine, theirs), gap(first, next), "the same space as between turns");
  assert.equal(gap(first, next), Math.round(16 * 0.7), "16 dp at UI scale 70");
};

// D33: scrolled up, a new turn counts once in "N new".
const new_count = async (page) => {
  const shown = (await words_get(page, TURNS)).length;
  await turns_add(page, 2);
  await page.waitForFunction(
    ([sel, n]) =>
      document.querySelector("#iske-host").shadowRoot.querySelectorAll(sel).length === n,
    [TURNS, shown + 2],
  );
  await wait(page);
  await page.evaluate(() => {
    const root = document.querySelector("#iske-host").shadowRoot;
    const scroll = root.querySelector(".screen > .scroll");
    scroll.scrollTop = 0;
    scroll.dispatchEvent(new Event("scroll"));
  });
  await wait(page);
  await turns_add(page, 1);
  await wait(page, 800);
  assert.deepEqual(await words_get(page, ".jump"), ["1 new ↓"], "one new turn counts once");
  await page.evaluate(() =>
    PP.state_set((s) => ({ ...s, turns: s.turns.filter((t) => !t.id.startsWith("more")) })),
  );
};

// `n` long turns added to c1 after the one shown last.
const turns_add = (page, n) =>
  page.evaluate((n) => {
    const path = PP.turns_shown(PP.state_get(), "c1");
    const reply = Array.from({ length: 12 }, (_, i) => `Paragraph ${i + 1}.`).join("\n\n");
    const at = PP.time_get();
    const turns = Array.from({ length: n }, (_, i) => `more${path.length + i}`).map(
      (id, i, ids) => {
        const parent = i ? ids[i - 1] : path[path.length - 1].id;
        return { id, chat: "c1", parent, at, message: `More ${id}`, reply, tags: [] };
      },
    );
    PP.state_set((s) => ({ ...s, turns: [...s.turns, ...turns] }));
  }, n);

// ---------- the chat at rest (D1 to D9) ----------

// D1, D2: the header's parts in order; the provider's name shows the model only, with its dot.
const header = async (page) => {
  await chat_open(page, "c1");
  const parts = await words_get(page, ".phone > .topbar .splitcell");
  assert.deepEqual(parts, [
    "menu",
    "Harbour story draft",
    "test-model arrow_drop_down",
    "search",
    "help",
  ]);
  assert.ok(await box_get(page, ".phone > .topbar .chip .sdot"), "D2: the page's status dot");
};

// D3: your message is a bubble on the right with even corners (no tail), Copy and Edit under it.
const my_message = async (page) => {
  const bubble = await box_get(page, `${TURNS} .bubble`);
  const content = await box_get(page, TURNS);
  assert.ok(Math.abs(bubble.right - content.right) < 1, "on the right");
  const corners = await page.evaluate(() => {
    const e = document.querySelector("#iske-host").shadowRoot.querySelector(".scroll .bubble");
    const s = getComputedStyle(e);
    return [
      s.borderTopLeftRadius,
      s.borderTopRightRadius,
      s.borderBottomRightRadius,
      s.borderBottomLeftRadius,
    ];
  });
  assert.equal(new Set(corners).size, 1, `no tail: ${corners}`);
  const under = await words_get(page, `${TURNS}:first-child ${MINE} .iconbtn`);
  assert.deepEqual(under, ["content_copy", "edit"], "Copy and Edit always under it");
};

// D4, D5: a reply has "Provider · model" above it, a closed "Thought for" block, plain text.
const reply_at_rest = async (page) => {
  const reply = `${TURNS}:first-child ${THEIRS}`;
  const label = await box_get(page, `${reply} > .cap`);
  const think = await box_get(page, `${reply} > .exp .exh`);
  const text = await box_get(page, `${reply} .mdt:not(.inkset)`);
  assert.ok(label.y < think.y && think.y < text.y, "label, then thinking, then the text");
  assert.deepEqual(await words_get(page, `${reply} .cap`), ["OpenAI-style API · Qwen3-Max"]);
  const heads = await words_get(page, `${reply} .exh`);
  assert.equal(heads[0], "Thought for 14 s expand_more", "D5: closed thinking block");
  assert.equal(await box_get(page, `${reply} .bubble`), null, "D4: no bubble");
};

// D6, D7: under every reply ⋯ and the time; the newest has the five quick actions open, its tags
// and Add tag; an older one starts closed.
const reply_footer = async (page) => {
  const older = await words_get(page, `${TURNS}:first-child ${THEIRS} .iconbtn`);
  assert.deepEqual(older, [], "an older reply's quick actions start closed");
  const reply = `${TURNS}:last-child ${THEIRS}`;
  const newest = await words_get(page, `${reply} .iconbtn`);
  const actions = ["content_copy", "format_quote", "refresh", "open_in_new", "more_vert"];
  assert.deepEqual(newest, actions, "the newest reply's quick actions");
  const words = await words_get(page, `${reply} .chip, ${reply} .item.exh`);
  assert.ok(
    words.some((w) => /^more_horiz/.test(w)),
    "⋯ under it",
  );
  const text = await screen_text(page);
  assert.match(text, /#draft\n#story\n#rp\nAdd tag/, "D7: its tags, then Add tag");
};

// D8: your long message folds after 8 lines, with Show more.
const long_tuck = async (page) => {
  await page.evaluate(() => {
    const message = Array.from({ length: 20 }, (_, i) => `Line ${i + 1}.`).join("\n\n");
    const turn = { id: "long1", chat: "c5", at: PP.time_get(), message, reply: "Yes.", tags: [] };
    PP.state_set((s) => ({ ...s, turns: [...s.turns, turn] }));
  });
  await chat_open(page, "c5");
  assert.match(await screen_text(page), /Show more/, "Show more on your long message");
  await page.evaluate(() =>
    PP.state_set((s) => ({ ...s, turns: s.turns.filter((t) => t.id !== "long1") })),
  );
};

// D9: the message bar is one line: Quick edit, the box, ⤢, a round filled Send (its place from
// the bottom is test_bar.js's D9 check).
const message_bar = async (page) => {
  const bar = await words_get(page, ".botbar .splitcell");
  assert.deepEqual(bar, ["add_circle", "", "open_in_full", "arrow_upward"], "one line");
  const fill = await page.evaluate(() => {
    const e = document.querySelector("#iske-host").shadowRoot.querySelector(".botbar .filled");
    const s = getComputedStyle(e, "::before");
    return { radius: s.borderTopLeftRadius, bg: s.backgroundColor };
  });
  assert.equal(fill.radius, "50%", "Send is round");
  assert.doesNotMatch(fill.bg, /rgba\(0, 0, 0, 0\)/, "and filled");
};

// ---------- the Chats drawer (D16 to D20) ----------

const drawer_open = async (page) => {
  await page.evaluate(() => PP.ui_set(() => ({ drawer: true })));
  await wait(page, 900);
};

// D16, D17: full screen; its header is Chats, ? and ✕.
const drawer_frame = async (page) => {
  await chat_open(page, "c1");
  await drawer_open(page);
  assert.equal((await box_get(page, ".drawer")).width, 412, "full screen");
  const head = await words_get(page, ".drawer > .topbar .splitcell");
  assert.deepEqual(head, ["Chats", "help", "close"]);
};

// D18, D19: chats without icons, tags as their second line only when tagged, the time at the end;
// the open chat is marked.
const drawer_chats = async (page) => {
  const items = await page.evaluate(() =>
    [
      ...document
        .querySelector("#iske-host")
        .shadowRoot.querySelectorAll(".drawer .row button.item"),
    ]
      .filter((e) => !e.closest(".exh"))
      .map((e) => ({
        name: e.querySelector(".lbl").innerText,
        sub: (e.querySelector(".sub2") || {}).innerText || "",
        icon: !!e.querySelector(".ico"),
        trail: !!e.querySelector(".trail"),
        marked: e.classList.contains("hl"),
      })),
  );
  const plain = items.find((i) => i.name === "Plain test");
  assert.equal(plain.sub, "", "no second line without tags");
  assert.ok(items.find((i) => i.name === "Feedback on chapter 3").sub.startsWith("#"), "tags");
  assert.ok(
    items.every((i) => !i.icon && i.trail),
    "no icons, the time at the end",
  );
  assert.deepEqual(
    items.filter((i) => i.marked).map((i) => i.name),
    ["Harbour story draft"],
  );
};

// D20: a folder: › first, then its folder icon and plain name, its count; ✎ only while it's
// picked (D30).
const drawer_folder = async (page) => {
  const folder = await words_get(page, ".drawer .exp.tree > .exh");
  assert.match(folder[0], /^expand_more folder Drafts \d+$/, `folder: ${folder[0]}`);
  await all_close(page);
};

// A finger held on an element for 700 ms (the hold is 500), then lifted without moving.
const hold = async (page, locator) => {
  const a = await locator.boundingBox();
  await page.mouse.move(a.x + 40, a.y + a.height / 2);
  await page.mouse.down();
  await wait(page, 700);
  await page.mouse.up();
  await wait(page, 300);
};
const picked_get = (page) => page.evaluate(() => PP.state_get().ui.selection);
const chat_row = (page, name) =>
  page.locator(".drawer .row:not(:has(.row))", { hasText: name }).first();
const folder_head = (page, name) => page.locator(".drawer .exh", { hasText: name }).first();

// ✎ tapped on a chat's row or a folder's header in the drawer.
const edit_tap = async (page, place, name) => {
  await page.locator(place, { hasText: name }).locator(".iconbtn", { hasText: "edit" }).click();
  await wait(page, 900);
};
const CHAT_ROW = ".drawer .row:not(:has(.row))";
const sheets_get = (page) => page.evaluate(() => PP.state_get().ui.sheets.map((x) => x.name));

// D30: a hold picks a folder as it does a chat; picked, it shows ✎; Pin, Move and Delete act on
// chats, so they're off with no chat picked.
const folder_hold = async (page) => {
  await drawer_open(page);
  await hold(page, folder_head(page, "Drafts"));
  assert.deepEqual((await picked_get(page)).folders, ["Drafts"], "a hold picks the folder");
  assert.match((await words_get(page, ".drawer .exp.tree > .exh"))[0], /Drafts \d+ edit$/);
  const off = await words_get(page, ".drawer .item.off");
  assert.deepEqual(off, ["Pin", "Move", "Delete"], "off: no chat picked");
};

// D30: a picked chat shows ✎ for its time; its ✎ opens it with its sheet, and with two picked,
// picking goes on.
const chat_edit = async (page) => {
  await hold(page, chat_row(page, "Plain test"));
  const row = await words_get(page, `${CHAT_ROW} .item.hl`);
  assert.ok(
    row.some((w) => /^Plain test.*edit$/.test(w)),
    `✎ for its time: ${row}`,
  );
  await edit_tap(page, CHAT_ROW, "Plain test");
  assert.equal(await page.evaluate(() => PP.state_get().ui.chat), "c5", "the chat opens");
  assert.deepEqual(await sheets_get(page), ["chat"], "with its sheet");
  assert.equal((await picked_get(page)).on, true, "two picked: picking goes on");
  await all_close(page);
};

// D30: a folder's ✎ opens its menu; picking goes on with two picked, and ends with one.
const folder_edit = async (page) => {
  await drawer_open(page);
  await edit_tap(page, ".drawer .exh", "Drafts");
  assert.deepEqual(await sheets_get(page), ["folder"], "the folder's menu");
  assert.equal((await picked_get(page)).on, true, "still two picked");
  await page.evaluate(() =>
    PP.ui_set(() => ({ selection: { on: true, ids: [], folders: ["Drafts"] } })),
  );
  await all_close(page);
  await drawer_open(page);
  await edit_tap(page, ".drawer .exh", "Drafts");
  assert.equal((await picked_get(page)).on, false, "one picked: editing ends picking");
  await all_close(page);
  await chat_open(page, "c1");
};

// A finger on the element's middle for `ms`, then lifted (touch, as on the phone: a long press
// fires no click afterwards, which a mouse does).
const touch_press = async (page, locator, ms) => {
  const box = await locator.boundingBox();
  const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at] });
  await wait(page, ms);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
  await wait(page, 700);
};

// D30 on touch: after a hold, ONE tap on ✎ opens the folder's menu and the chat's sheet (Gtex
// 2026-12-12 on the phone: "rename needs two taps").
const edit_touch = async (page) => {
  await drawer_open(page);
  await touch_press(page, folder_head(page, "Drafts"), 700);
  const folder_edit = page.locator(".drawer .exh", { hasText: "Drafts" }).locator(".iconbtn");
  await touch_press(page, folder_edit.filter({ hasText: "edit" }), 60);
  assert.deepEqual(await sheets_get(page), ["folder"], "one tap opens the folder's menu");
  await page.evaluate(() => PP.ui_set(() => ({ selection: { on: false, ids: [], folders: [] } })));
  await all_close(page);
  await drawer_open(page);
  await touch_press(page, chat_row(page, "Plain test"), 700);
  const chat_edit = page.locator(CHAT_ROW, { hasText: "Plain test" }).locator(".iconbtn");
  await touch_press(page, chat_edit.filter({ hasText: "edit" }), 60);
  assert.deepEqual(await sheets_get(page), ["chat"], "one tap opens the chat's sheet");
  await page.evaluate(() => PP.ui_set(() => ({ selection: { on: false, ids: [], folders: [] } })));
  await all_close(page);
  await chat_open(page, "c1");
};

// ---------- pages and sheets (D23 to D29) ----------

// D23, D24: Settings shows your persona on top ("You are", D47), four items and a closed
// Advanced; Appearance's defaults.
const settings = async (page) => {
  await page.evaluate(() => PP.command_run("settings"));
  await wait(page, 900);
  const labels = (await words_get(page, ".phone > .screen .item .lbl")).filter(Boolean);
  const items = labels.filter((w) => !w.startsWith("You are: ")).slice(0, 5);
  assert.deepEqual(items, ["Profiles", "Plugins", "Library", "Provider", "Advanced"]);
  const text = await screen_text(page);
  const you_at = text.indexOf("You are: ");
  assert.ok(you_at >= 0 && you_at < text.indexOf("Profiles"), "D23: your persona on top");
  assert.doesNotMatch(text, /Your name/, "D23: no Your name field (D47 took its place)");
  assert.match(await screen_text(page), /Advanced\nexpand_more/, "Advanced starts closed");
  const look = await page.evaluate(() => [
    PP.setting_get(PP.state_get(), "appearance.scale"),
    PP.setting_get(PP.state_get(), "appearance.text"),
  ]);
  assert.deepEqual(look.map(Number), [70, 14], "D24: UI scale 70, text 14");
  await all_close(page);
};

// D25: text fields are M3 filled fields (a filled container, not an underline alone): a dialog's.
const fields_filled = async (page) => {
  await page.evaluate(() => PP.dialog_open({ title: "Name it", label: "Name", command: "find" }));
  await wait(page, 700);
  const bg = await page.evaluate(() => {
    const f = document.querySelector("#iske-host").shadowRoot.querySelector(".scrim label.fld");
    return getComputedStyle(f).backgroundColor;
  });
  await page.evaluate(() => PP.ui_set(() => ({ dialog: null })));
  assert.doesNotMatch(bg, /rgba\(0, 0, 0, 0\)|transparent/, `filled: ${bg}`);
  await sheet_open(page, "profile", { id: "p1" });
};

// D28: a profile's blocks reorder as a mode: Reorder first, no handles until then.
const reorder_mode = async (page) => {
  assert.match(await screen_text(page), /Reorder/, "Reorder to start");
  assert.equal(await box_get(page, ".phone .handle"), null, "no handles until Reorder");
  await all_close(page);
};

// The targets on top (the drawer's when it's open) whose 48 dp square around their middle another
// element takes: hit-tested at its four sides, as a finger lands (M3, Android: 48 dp).
const targets_small = (page) =>
  page.evaluate(() => {
    const root = document.querySelector("#iske-host").shadowRoot;
    const u = +getComputedStyle(root.querySelector(".phone")).getPropertyValue("--u") || 1;
    const r = 24 * u - 1;
    const layer = root.querySelector(".drawer") || root.querySelector(".phone");
    const view = layer.querySelector(".screen > .scroll").getBoundingClientRect();
    const shown = (b) => b.height && b.top >= view.top && b.bottom <= view.bottom + 100;
    const mine = (e, h) => h && (e === h || e.contains(h));
    const misses = (e) => {
      const b = e.getBoundingClientRect();
      const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
      const sides = [
        [x, y - r],
        [x, y + r],
        [x - r, y],
        [x + r, y],
      ];
      return sides.filter(([a, c]) => !mine(e, root.elementFromPoint(a, c))).length;
    };
    const taps = [...layer.querySelectorAll("button, [role=button], .chip")];
    return taps
      .filter((e) => shown(e.getBoundingClientRect()) && misses(e))
      .map((e) => e.innerText.replace(/\s+/g, " ").trim());
  });

// D26: every target in the chat and the drawer takes a 48 dp finger, at UI scale 70; in the
// drawer while picking too, with a folder's ✎ and a chat's (D30).
const targets = async (page) => {
  await chat_open(page, "c1");
  assert.deepEqual(await targets_small(page), [], "the chat");
  await all_close(page);
};
const targets_drawer = async (page) => {
  await drawer_open(page);
  await page.evaluate(() =>
    PP.ui_set(() => ({ selection: { on: true, ids: ["c5"], folders: ["Drafts"] } })),
  );
  await wait(page);
  const small = await targets_small(page);
  await page.evaluate(() => PP.ui_set(() => ({ selection: { on: false, ids: [], folders: [] } })));
  await all_close(page);
  assert.deepEqual(small, [], "the drawer");
};

// D27: the provider menu starts with Open the site page.
const provider_menu = async (page) => {
  await page.evaluate(() => PP.ui_set(() => ({ menu: true })));
  await wait(page, 700);
  const items = (await words_get(page, ".scrim .item")).filter(Boolean);
  assert.match(items[0], /Open the site page/, `first: ${items[0]}`);
  await all_close(page);
};

// D29: Plugins starts with Make a plugin with AI.
const plugins_top = async (page) => {
  await sheet_open(page, "plugins");
  const items = (await words_get(page, ".phone > .screen .item .lbl")).filter(Boolean);
  assert.equal(items[0], "Make a plugin with AI", `first: ${items[0]}`);
  await all_close(page);
};

describe("the decisions (design/DECISIONS.md)", () => {
  before(() => run_start(run, { viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 }));
  after(() => run_stop(run));
  test("D1, D2: the header, and the model only", () => header(run.page));
  test("D3: your message", () => my_message(run.page));
  test("D4, D5: a reply's label above it, its thinking block", () => reply_at_rest(run.page));
  test("D6, D7: the footer, quick actions, tags and Add tag", () => reply_footer(run.page));
  test("D9: the message bar on one line, Send round", () => message_bar(run.page));
  test("D10 to D12: one reply from Send to saved, nothing moves", () => one_reply(run.page));
  test("D13: a new version in place, numbered", () => version_in_place(run.page));
  test("D14: a queued message", () => queued_reply(run.page));
  test("D15: a failed send", () => failed_reply(run.page));
  test("D31: thinking open while it thinks", () => thinking_open(run.page));
  test("D32: Pause and Resume over the waiting messages", () => queue_pause(run.page));
  test("D33: one item per turn", () => one_item(run.page));
  test("D33: N new counts a turn once", () => new_count(run.page));
  test("D8: your long message folds", () => long_tuck(run.page));
  test("D16, D17: the drawer full screen, its header", () => drawer_frame(run.page));
  test("D18, D19: chats in the drawer", () => drawer_chats(run.page));
  test("D20: a folder", () => drawer_folder(run.page));
  test("D30: a hold picks a folder too", () => folder_hold(run.page));
  test("D30: a picked chat's ✎", () => chat_edit(run.page));
  test("D30: a picked folder's ✎", () => folder_edit(run.page));
  test("D30: on touch, one tap on ✎ after a hold", () => edit_touch(run.page));
  test("D23, D24: Settings and Appearance's defaults", () => settings(run.page));
  test("D25: filled text fields", () => fields_filled(run.page));
  test("D28: block lists reorder as a mode", () => reorder_mode(run.page));
  test("D26: 48 dp targets in the chat", () => targets(run.page));
  test("D26: 48 dp targets in the drawer", () => targets_drawer(run.page));
  test("D27: the provider menu", () => provider_menu(run.page));
  test("D29: Plugins", () => plugins_top(run.page));
  test("D11: on a site, the reply while written is the saved reply, part by part", () =>
    site_one_reply(run.page));
  test("D11, D12 on a Qwen-like page with the real page scripts: thinking live, one reply", () =>
    qwen_one_reply(run.page));
  test("D11 on the Qwen-like page: Send again while it writes", () => qwen_send_again(run.page));
  test("D11 on the Qwen-like page: Check while it writes", () => qwen_check(run.page));
});

// ---------- D34 to D45: character cards, reminders, the context limit (Gtex 2026-12-12) ----------

const PIC =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const MIRA = {
  format: "V3",
  data: {
    name: "Mira",
    description: "Mira is a sailor.",
    first_mes: "Hello, {{user}}.",
    alternate_greetings: ["Ahoy."],
    character_book: {
      entries: [
        { name: "Law", keys: [], content: "The sea has laws.", constant: true, enabled: true },
      ],
    },
  },
};
const card_run = {};
const last_sent = () => card_run.core.sent.at(-1).messages.at(-1).content;
const shadow_has = (page, selector) =>
  page.evaluate(
    (sel) => !!document.querySelector("#iske-host").shadowRoot.querySelector(sel),
    selector,
  );
const tap_text = async (page, text) => {
  await page.getByText(text, { exact: true }).first().click();
  await wait(page, 600);
};
const send_text = async (page, text) => {
  const count = await page.evaluate(() => PP.state_get().turns.length);
  await page.locator("#iske-host textarea").first().fill(text);
  await page.evaluate(() => PP.command_run("send"));
  await page.waitForFunction(
    (n) => PP.state_get().turns.length > n && !PP.state_get().sends.length,
    count,
  );
  await wait(page);
};

// D34, D45: the Library's sections; the Characters stub hides while the card plugin is there.
const library_sections = async (page) => {
  await sheet_open(page, "prompts");
  const text = await screen_text(page);
  assert.match(
    text,
    /Prompts[\s\S]*Characters[\s\S]*Lorebooks[\s\S]*Personas/,
    "D34, D47: the sections in order",
  );
  assert.equal(
    (text.match(/New\nImport\nExport/g) || []).length,
    4,
    "D34, D47: New, Import, Export in each",
  );
  assert.doesNotMatch(text, /not installed/, "D45: the stub only without the plugin");
  await all_close(page);
};

// D41: the preview of a card that comes in.
const card_preview = async (page) => {
  await page.evaluate(
    ([card, picture]) => PP.card_preview_open([{ card, picture, name: "mira.png", png: "" }]),
    [MIRA, PIC],
  );
  await wait(page, 900);
  const text = await screen_text(page);
  assert.match(
    text,
    /Mira\nmira\.png · V3\nFields: Description\n1 lorebook entry · 2 greetings · 4 words/,
  );
  assert.ok(await shadow_has(page, ".screen .ico.img.pic img"), "D41: the picture");
  await tap_text(page, "Add to the library");
  assert.equal(await page.evaluate(() => PP.state_get().library.length), 1);
  await all_close(page);
};

// D36, D35: the chat's card in Quick edit, below the blocks, above Context limit.
const quick_card = async (page) => {
  await page.evaluate(() => PP.command_run("chat_new"));
  await page.evaluate(() => PP.command_run("quick_edit"));
  await wait(page, 900);
  await tap_text(page, "Pick a card");
  await tap_text(page, "Mira");
  const text = await screen_text(page);
  const at = (s) => text.indexOf(s);
  assert.ok(at("Blocks, sent top to bottom") < at("Card for this chat"), "D36: below the blocks");
  assert.ok(at("Card for this chat") < at("Context limit"), "D36: above Context limit");
  assert.ok(
    at("Context limit") < at("Add to your message"),
    "D43: Context limit before Add to your message",
  );
  assert.match(
    text,
    /Card for this chat\n[\s\S]*Mira[\s\S]*Edit\nReplace/,
    "D36: name, Edit, Replace",
  );
  assert.ok(await shadow_has(page, ".item .ico.pic img"), "D35: the picture in Quick edit");
  await all_close(page);
};

// D35, D39: the opening on the AI side, not sent yet, with the picture; the picture on ⊕.
const opening_unsent = async (page) => {
  const text = await screen_text(page);
  assert.match(text, /Mira · not sent yet\nHello, User\./);
  assert.ok(await shadow_has(page, ".cap .ico.pic img"), "D35: the picture beside the opening");
  assert.ok(await shadow_has(page, ".botbar .iconbtn .ico.pic img"), "D35: the picture on ⊕");
};

// D37, D39: no card block: the card right above your message, the opening with it, once.
const card_above = async (page) => {
  await send_text(page, "Hi");
  assert.match(
    last_sent(),
    /\[Character: Mira\]\nMira is a sailor\.[\s\S]*opened with: Hello, User\.\]\n\nHi$/,
  );
  const text = await screen_text(page);
  assert.doesNotMatch(text, /not sent yet/, "D39: sent now");
  assert.match(text, /\nMira\nHello, User\./, "D39: the opening stays as the first message");
  assert.match(text, /Mira · OpenAI-style API · test-model/, "D35: the reply starts with the name");
  await send_text(page, "Again");
  assert.doesNotMatch(last_sent(), /opened with/, "D39: the opening goes once");
};

// D38: a toggle in Quick edit belongs to the chat; the card's own default stays.
const toggle_chat = async (page) => {
  await page.evaluate(() => PP.command_run("quick_edit"));
  await wait(page, 900);
  await tap_text(page, "Description");
  const [use, off] = await page.evaluate(() => {
    const s = PP.state_get();
    return [
      s.chat_data.find((d) => d.plugin === "cards").data.cards[0].toggles,
      s.library[0].data.off,
    ];
  });
  assert.deepEqual(use, { description: false });
  assert.deepEqual(off, [], "D38: the card's default stays");
  await all_close(page);
};

// D40: the card's page.
const card_page = async (page) => {
  const id = await page.evaluate(() => PP.state_get().library[0].id);
  await sheet_open(page, "Card", { id });
  const text = await screen_text(page);
  for (const s of [
    "Add to this profile",
    "Start a new chat with it",
    "Sent with each message",
    "Lorebook",
    "Export",
    "Duplicate",
    "Delete from the library",
  ])
    assert.ok(text.includes(s), `D40: ${s}`);
  assert.match(text, /About \d+ words go with each message/, "D40: the words per message");
  await all_close(page);
};

// D42: a reminder sends its own text every N messages; system prompts send every, first or off.
const reminder_every = async (page) => {
  await page.evaluate(() =>
    PP.record_apply((s) => {
      const fields = {
        profile: "p1",
        type: "plugin",
        plugin: "reminders",
        name: "R",
        text: "REMIND-ME",
        send: "every_n",
        number: 1,
        on: true,
      };
      return PP.record_create(s, { collection: "blocks", id: "brem", fields, index: 0 });
    }, "test: reminder"),
  );
  await send_text(page, "Third");
  assert.match(last_sent(), /REMIND-ME/, "D42: the reminder goes");
};

// D43: over the context limit: Sent with says so, ⊕ has a dot, Quick edit has the numbers.
const limit_over = async (page) => {
  await page.evaluate(() =>
    PP.record_apply((s) => {
      const profiles = s.config.profiles.map((p) =>
        p.id === "p1"
          ? { ...p, plugin_settings: { ...p.plugin_settings, "context-limit": { max: 100 } } }
          : p,
      );
      return { state: { ...s, config: { ...s.config, profiles } }, targets: [{ file: "config" }] };
    }, "test: limit"),
  );
  await send_text(page, "x".repeat(300));
  const limit = await page.evaluate(() => PP.state_get().turns.at(-1).limit);
  assert.ok(limit && limit.over > 0, "D43: the turn keeps the limit");
  assert.ok(await shadow_has(page, ".botbar .iconbtn .bdg"), "D43: a dot on ⊕");
  await page.evaluate(() => PP.command_run("quick_edit"));
  await wait(page, 900);
  assert.match(
    await screen_text(page),
    /Context limit\n100 characters\. Last message: [\d,]+ (shorter|over)/,
  );
  await all_close(page);
};

// D44: card sites in the site view (Gtex 2026-12-12: its own plugin, Card sites): the sites listed
// in the Library's Card sites section ("on the same page, not new one"), and "Import to PP" on a
// card page to the preview.
const card_sites = async (page) => {
  await sheet_open(page, "prompts");
  const text = await screen_text(page);
  assert.match(text, /Lorebooks[\s\S]*Card sites[\s\S]*Chub\nchub\.ai/, "D44: in the Library");
  assert.match(text, /Character Tavern\ncharacter-tavern\.com/, "D44: the other sites");
  assert.equal(await page.evaluate(() => PP.state_get().ui.sheets.length), 1, "D44: no new page");
  await all_close(page);
  const url = "https://chub.ai/characters/ann/kai";
  const node = { definition: { name: "Kai", personality: "A cook.", first_message: "Hi." } };
  await page.evaluate((data) => PP.event_send("card_site_import", data), { url, node });
  await wait(page, 900);
  assert.match(await screen_text(page), /Kai\nkai\.json · V2/, "D44: Import to PP, the preview");
  await all_close(page);
};

// ---------- D47 to D51: personas and the commands in the message box (Gtex 2026-12-12) ----------

const AKARI = {
  name: "Akari",
  pronouns: "she/her",
  description: "{{user}} is a calm kitsune.",
  picture: PIC,
};
const BO = {
  name: "Bo",
  pronouns: "he/him",
  description: "Bo is a sailor who knows {{char}}.",
  picture: "",
};

// The API's next answer is this text (once), as the stand-in OpenAI-style provider gives it.
const answer_next = (content) => {
  const fetch = card_run.core.platform.http_fetch;
  card_run.core.platform.http_fetch = (d) => {
    if (d.url.endsWith("/models")) return fetch(d);
    card_run.core.platform.http_fetch = fetch;
    card_run.core.sent.push(JSON.parse(d.body || "{}"));
    return { status: 200, body: JSON.stringify({ choices: [{ message: { content } }] }) };
  };
};

// D47: the Personas section, a persona's page, your persona on top of Settings.
const persona_library = async (page) => {
  const id = await page.evaluate((p) => PP.persona_create(p), AKARI);
  await sheet_open(page, "prompts");
  assert.match(
    await screen_text(page),
    /Personas[\s\S]*Akari\nshe\/her · \{\{user\}\} is a calm kitsune\.\nNew\nImport\nExport/,
    "D47: the section lists it",
  );
  await all_close(page);
  await sheet_open(page, "Persona", { id });
  const text = await screen_text(page);
  for (const line of ["Use in each chat", "Use in this chat", "Name", "Pronouns", "Description"])
    assert.ok(text.includes(`\n${line}\n`), `D47: ${line} on the page`);
  assert.ok(await shadow_has(page, ".screen .ico.img.pic img"), "D47: the big picture");
  await tap_text(page, "Use in each chat");
  await all_close(page);
  await page.evaluate(() => PP.command_run("settings"));
  await wait(page, 900);
  assert.match(
    await screen_text(page),
    /Settings\n.*\nYou are: Akari\n/,
    "D47: on top of Settings",
  );
  await all_close(page);
};

// D48, D50: the chat's persona above its card in Quick edit; its text right above the card's;
// your message starts with its name and picture.
const persona_chat = async (page) => {
  await page.evaluate((p) => PP.persona_create(p), BO);
  await page.evaluate(() => PP.command_run("chat_new"));
  const card = await page.evaluate(() => PP.card_list(PP.state_get())[0].id);
  await page.evaluate(
    (id) => PP.chat_card_set(null, [{ card: id, toggles: {}, opening: 0 }]),
    card,
  );
  await page.evaluate(() => PP.command_run("quick_edit"));
  await wait(page, 900);
  const text = await screen_text(page);
  assert.ok(
    text.indexOf("Persona for this chat") < text.indexOf("Card for this chat"),
    "D48: above the card",
  );
  assert.match(
    text,
    /Persona for this chat\n.*\n?Akari\nYour persona in Settings\nEdit\nReplace/,
    "D48: the panel",
  );
  await tap_text(page, "Replace");
  await tap_text(page, "Bo");
  assert.match(await screen_text(page), /Bo\nThis chat's own persona/, "D48: this chat's own");
  await all_close(page);
  await send_text(page, "Hi");
  assert.match(
    last_sent(),
    /\n\n\[The user is Bo \(he\/him\)\]\nBo is a sailor who knows Mira\.\n\n\[Character: Mira\][\s\S]*opened with: Hello, Bo\.\]\n\nHi$/,
    "D48: the persona right above the card; {{user}} is its name",
  );
};

// D50: your message starts with your persona's name and picture (the chat persona_chat left
// open; Iske 9880f27 shows a bubble's caption when its line has a picture).
const persona_caption = async (page) => {
  const caps = await words_get(page, ".grp:has(>.bubble) > .cap");
  // Bo has no picture: the caption is the letter, then the name ("B Bo").
  assert.ok(caps.includes("B Bo"), `D50: the caption's letter and name: ${caps}`);
  const shown = await page.evaluate(() => {
    const root = document.querySelector("#iske-host").shadowRoot;
    const cap = root.querySelector(".grp:has(>.bubble) > .cap");
    return !!cap && cap.getBoundingClientRect().height > 0 && !!cap.querySelector(".ico");
  });
  assert.ok(shown, "D50: shown, with the picture");
};

// D52: any reply's ⋮ menu has Install as a plugin, Add to Characters and Add to Personas; a reply
// that holds none of them says why (the chat persona_command left open: its last reply is a plugin).
const reply_menu = async (page) => {
  const menu_open = () =>
    page.evaluate(() => PP.sheet_open("turn", { id: PP.state_get().turns.at(-1).id }));
  const toast_last = () => page.evaluate(() => PP.state_get().ui.toasts.at(-1).text);
  await menu_open();
  await wait(page);
  assert.match(
    await screen_text(page),
    /Install as a plugin[\s\S]*Add to Characters\nAdd to Personas/,
    "D52: the reply's menu",
  );
  await tap_text(page, "Add to Personas");
  assert.equal(
    await toast_last(),
    "The JSON in this reply is not a persona: it has no persona.name.",
  );
  await page.evaluate(() => PP.sheets_close());
  await wait(page);
  answer_next("Sure! Here is a crow called Rook.");
  await send_text(page, "/character a crow");
  await menu_open();
  await wait(page);
  await tap_text(page, "Install as a plugin");
  assert.match(await toast_last(), /^This reply has no files\./, "D52: says why");
  await menu_open();
  await wait(page);
  await tap_text(page, "Add to Characters");
  assert.equal(await toast_last(), "This reply has no JSON. Ask the AI for one JSON code block.");
  await page.evaluate(() => {
    PP.sheets_close();
    return PP.command_run("reply_plugin_install");
  });
  await wait(page);
  assert.match(
    await toast_last(),
    /^This reply has no files\./,
    "D52: from Find, the newest reply",
  );
};

// D54: a tap's work over 0.3 s runs the loading bar on the top-most open page; a failure says so.
const shown_count = (page, selector) =>
  page.evaluate(
    (sel) =>
      [...document.querySelector("#iske-host").shadowRoot.querySelectorAll(sel)].filter(
        (e) => e.getBoundingClientRect().width > 0,
      ).length,
    selector,
  );
const loading_bar = async (page) => {
  const bar = () => shown_count(page, "[role=progressbar]");
  await page.evaluate(() => PP.sheet_open("settings"));
  await page.evaluate(() => {
    window.work = PP.busy_run("check", new Promise((r) => setTimeout(r, 1200)));
  });
  await wait(page, 100);
  assert.equal(await bar(), 0, "D54: no bar under 0.3 s");
  await wait(page, 500);
  assert.equal(await bar(), 1, "D54: the bar after 0.3 s, on the page you see");
  await page.evaluate(() => window.work);
  await wait(page, 200);
  assert.equal(await bar(), 0, "D54: gone when the work ends");
  await page.evaluate(() => PP.busy_run("check", Promise.reject(new Error("No room left"))));
  await wait(page, 100);
  const toast = await page.evaluate(() => PP.state_get().ui.toasts.at(-1).text);
  assert.match(toast, /No room left/, "D54: a failure is said");
  await page.evaluate(() => PP.sheets_close());
};

// D55: a text field grows with its text, ⤢ shows it full screen, and Back closes that first.
const field_grows = async (page) => {
  const dialog_open = () =>
    page.evaluate(() => PP.dialog_open({ title: "Description", ok: "Save", command: "x" }));
  const full_open = () =>
    page.locator("#iske-host [role=dialog] button", { hasText: "open_in_full" }).click();
  await dialog_open();
  await wait(page);
  const box = page.locator("#iske-host [role=dialog] textarea").first();
  const one = (await box.boundingBox()).height;
  await box.fill("one\ntwo\nthree\nfour");
  await wait(page, 200);
  assert.ok((await box.boundingBox()).height > one * 2, "D55: it grows with its text");
  await full_open();
  await wait(page, 300);
  await page.evaluate(() => PP.back_run());
  await wait(page, 300);
  assert.equal(
    await shown_count(page, "[role=dialog]"),
    1,
    "D55: Back closes the full field first",
  );
  await page.evaluate(() => PP.back_run());
};

// D56: a reply's code block has its language and Copy; a table sits in a box that scrolls across.
const code_table = async (page) => {
  answer_next('```json\n{"a": 1}\n```\n\n| Name | Role |\n| --- | --- |\n| Bo | sailor |');
  await send_text(page, "A code block and a table");
  await wait(page);
  const lang = await page.evaluate(() =>
    [...document.querySelector("#iske-host").shadowRoot.querySelectorAll(".code .clang")]
      .map((e) => e.textContent)
      .at(-1),
  );
  assert.equal(lang, "json", "D56: the code block's language");
  await page.locator("#iske-host .code .ccopy").last().click();
  await wait(page, 200);
  assert.equal(card_run.core.clipboard, '{"a": 1}', "D56: Copy copies the code only");
  assert.ok((await shown_count(page, ".tblw table")) > 0, "D56: the table in its box");
};

// D49: a SillyTavern personas file with its picture comes in through the preview.
const persona_import = async (page) => {
  const file = {
    personas: { "ann.png": "Ann" },
    persona_descriptions: { "ann.png": { description: "Ann reads maps.", title: "" } },
    default_persona: "ann.png",
  };
  card_run.core.picked = [
    { name: "personas.json", data: Buffer.from(JSON.stringify(file)).toString("base64") },
    { name: "ann.png", data: PIC.split(",")[1] },
  ];
  await sheet_open(page, "prompts");
  await page.getByText("Import", { exact: true }).nth(3).click();
  await wait(page, 1200);
  const text = await screen_text(page);
  assert.match(
    text,
    /Add this persona\?\n[\s\S]*Ann\npersonas\.json\nAnn reads maps\./,
    "D49: the preview",
  );
  assert.ok(await shadow_has(page, ".screen .ico.img.pic img"), "D49: its picture");
  await tap_text(page, "Add to the library");
  const ann = await page.evaluate(() =>
    PP.persona_list(PP.state_get()).find((p) => p.name === "Ann"),
  );
  assert.ok(ann && ann.data.picture.startsWith("data:image/"), "D49: added, with its picture");
  card_run.core.picked = [];
  await all_close(page);
};

// D51: "/" lists the commands; /persona asks the AI in a new chat, as typed; the reply's line
// opens the preview. /character and /plugin replies get their lines too.
const persona_command = async (page) => {
  await page.locator("#iske-host textarea").first().fill("/");
  await page.evaluate(() => PP.draft_type("/"));
  await wait(page);
  assert.match(
    await screen_text(page),
    /\/plugin\nMake a plugin with AI\n\/character\nMake a character with AI\n\/persona\nMake a persona with AI/,
    "D51: the list over the box",
  );
  await tap_text(page, "/persona");
  assert.equal(await page.evaluate(() => PP.draft_get(PP.state_get()).text), "/persona ");
  answer_next(
    'Here:\n```json\n{"persona": {"name": "Kit", "pronouns": "they/them", "description": "Kit is quiet."}}\n```',
  );
  await send_text(page, "/persona a quiet fox");
  const chat = await page.evaluate(() => PP.chat_get(PP.state_get()));
  assert.equal(chat.name, "Make a persona: a quiet fox", "D51: a new chat");
  assert.ok(chat.own.raw, "D51: as typed, the profile off");
  assert.match(
    last_sent(),
    /^Make a persona for me[\s\S]*My description: a quiet fox$/,
    "D51: only the request",
  );
  await tap_text(page, "Add “Kit” to Personas");
  assert.match(
    await screen_text(page),
    /Add this persona\?[\s\S]*Kit\nthey\/them/,
    "D51: the preview",
  );
  await tap_text(page, "Add to the library");
  assert.ok(
    await page.evaluate(() => PP.persona_list(PP.state_get()).some((p) => p.name === "Kit")),
  );
  const card = {
    spec: "chara_card_v2",
    data: { name: "Rook", description: "A crow.", first_mes: "Caw." },
  };
  answer_next("```json\n" + JSON.stringify(card) + "\n```");
  await send_text(page, "/character a crow");
  assert.match(await screen_text(page), /Add “Rook” to Characters/, "D51: a card's line");
  answer_next(
    'plugin.json\n```json\n{"id": "hello", "name": "Hello", "version": "1.0.0", "files": []}\n```',
  );
  await send_text(page, "/plugin says hello");
  assert.match(await screen_text(page), /Install the plugin “Hello”/, "D51: a plugin's line");
};

describe("the card, persona and later decisions (design/DECISIONS.md D34 to D56)", () => {
  before(async () => {
    await run_start(card_run, { viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });
  });
  after(() => run_stop(card_run));
  test("D34, D45: the Library's sections", () => library_sections(card_run.page));
  test("D41: the preview", () => card_preview(card_run.page));
  test("D35, D36: the chat's card in Quick edit", () => quick_card(card_run.page));
  test("D35, D39: the opening, not sent yet", () => opening_unsent(card_run.page));
  test("D37, D39: the card above your message, the opening once", () => card_above(card_run.page));
  test("D38: a toggle belongs to the chat", () => toggle_chat(card_run.page));
  test("D40: the card's page", () => card_page(card_run.page));
  test("D42: a reminder every message", () => reminder_every(card_run.page));
  test("D43: the context limit's note, dot and numbers", () => limit_over(card_run.page));
  test("D44: card sites", () => card_sites(card_run.page));
  test("D47: personas in the Library and on top of Settings", () => persona_library(card_run.page));
  test("D48: the chat's persona, above the card", () => persona_chat(card_run.page));
  test("D50: your persona's name and picture start your message", () =>
    persona_caption(card_run.page));
  test("D49: a SillyTavern personas file", () => persona_import(card_run.page));
  test("D51: the commands in the message box", () => persona_command(card_run.page));
  test("D52: a reply's menu adds or installs what it holds, or says why", () =>
    reply_menu(card_run.page));
  test("D54: the loading bar after 0.3 s, a failure said", () => loading_bar(card_run.page));
  test("D55: a text field grows, ⤢ full screen, Back", () => field_grows(card_run.page));
  test("D56: code blocks and tables", () => code_table(card_run.page));
});
