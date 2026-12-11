"use strict";
// The decisions in promptpipe's design/DECISIONS.md, checked on the real screen (flow.js) at
// 412 x 915 dp and UI scale 70. A red check means a change undoes something Gtex agreed: stop and
// ask him. Never edit a check to make it pass; a decision changes only with his words, in
// DECISIONS.md first (Gtex 2026-12-11). Checked in Chromium only, not on the phone.
const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { run_start, run_stop, screen_text, problems_none, REPLY } = require("./flow.js");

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

// The newest reply's parts: every leaf's words, its place from the top of the chat's content and
// its height (px), and whether it's off; and how many messages and replies are shown.
const reply_parts_get = (page) =>
  page.evaluate(() => {
    const root = document.querySelector("#iske-host").shadowRoot;
    const scroll = root.querySelector(".screen > .scroll");
    const items = [...root.querySelectorAll(".scroll .grp.follow > .row")];
    const top = (e) =>
      e.getBoundingClientRect().top - scroll.getBoundingClientRect().top + scroll.scrollTop;
    const leaves = [...items[items.length - 1].querySelectorAll("*")].filter(
      (e) => !e.children.length && e.getBoundingClientRect().height,
    );
    const part = (e) => ({
      words: e.textContent.trim(),
      top: Math.round(top(e)),
      height: Math.round(e.getBoundingClientRect().height),
      off: !!e.closest("[aria-disabled=true]"),
    });
    const mine = items[items.length - 2].innerText;
    return { shown: items.length, mine, parts: leaves.map(part) };
  });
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

// D11, D12 and D10: from the tap of Send the reply has every part, actions that need it saved
// are off, thinking shows as it comes, and at save nothing moves and nothing appears.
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
  assert.deepEqual(off_of(first.parts), ["refresh", "more_vert", "Add tag"], "off until saved");
  assert.ok(await box_get(page, ".scroll .row:last-child .sdot.busy"), "the busy dot loads");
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
  const bubble = await box_get(page, ".scroll .row .bubble");
  const content = await box_get(page, ".scroll .grp.follow > .row");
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
  const under = await words_get(page, ".scroll .grp.follow > .row:first-child .iconbtn");
  assert.deepEqual(under, ["content_copy", "edit"], "Copy and Edit always under it");
};

// D4, D5: a reply has "Provider · model" above it, a closed "Thought for" block, plain text.
const reply_at_rest = async (page) => {
  const reply = ".scroll .grp.follow > .row:nth-child(2)";
  const label = await box_get(page, `${reply} .cap`);
  const think = await box_get(page, `${reply} > .grp > .grp > .exp .exh`);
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
  const rows = ".scroll .grp.follow > .row";
  const older = await words_get(page, `${rows}:nth-child(2) .iconbtn`);
  assert.deepEqual(older, [], "an older reply's quick actions start closed");
  const newest = await words_get(page, `${rows}:last-child .iconbtn`);
  const actions = ["content_copy", "format_quote", "refresh", "open_in_new", "more_vert"];
  assert.deepEqual(newest, actions, "the newest reply's quick actions");
  const words = await words_get(page, `${rows}:last-child .chip, ${rows}:last-child .item.exh`);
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

// D20: a folder: › first, then its folder icon and plain name, its count, ✎.
const drawer_folder = async (page) => {
  const folder = await words_get(page, ".drawer .exp.tree > .exh");
  assert.match(folder[0], /^expand_more folder Drafts \d+ edit$/, `folder: ${folder[0]}`);
  await all_close(page);
};

// ---------- pages and sheets (D23 to D29) ----------

// D23, D24: Settings shows four items and a closed Advanced; Appearance's defaults.
const settings = async (page) => {
  await page.evaluate(() => PP.command_run("settings"));
  await wait(page, 900);
  const items = (await words_get(page, ".phone > .screen .item .lbl")).filter(Boolean).slice(0, 5);
  assert.deepEqual(items, ["Profiles", "Plugins", "Prompt Library", "Provider", "Advanced"]);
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

// D26: every target in the chat and the drawer takes a 48 dp finger, at UI scale 70. A folder's
// ✎ is parked with D30 (Gtex 2026-12-11), so the drawer's check names it and runs as a todo.
const targets = async (page) => {
  await chat_open(page, "c1");
  assert.deepEqual(await targets_small(page), [], "the chat");
  await all_close(page);
};
const targets_drawer = async (page) => {
  await drawer_open(page);
  const small = await targets_small(page);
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
  test("D8: your long message folds", () => long_tuck(run.page));
  test("D16, D17: the drawer full screen, its header", () => drawer_frame(run.page));
  test("D18, D19: chats in the drawer", () => drawer_chats(run.page));
  test("D20: a folder", () => drawer_folder(run.page));
  test("D23, D24: Settings and Appearance's defaults", () => settings(run.page));
  test("D25: filled text fields", () => fields_filled(run.page));
  test("D28: block lists reorder as a mode", () => reorder_mode(run.page));
  test("D26: 48 dp targets in the chat", () => targets(run.page));
  test("D26: 48 dp targets in the drawer", { todo: "a folder's ✎, parked with D30" }, () =>
    targets_drawer(run.page),
  );
  test("D27: the provider menu", () => provider_menu(run.page));
  test("D29: Plugins", () => plugins_top(run.page));
});
