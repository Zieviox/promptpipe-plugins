"use strict";
// The message bar ("ab" group) is a bar under the chat, outside its scroll: at the bottom of the
// screen (16 dp in, M3 floating toolbar) in a short chat and a long one. NOT TESTED against the
// phone, up for refinement (Gtex 2026-12-09: rw19 bar sat under a short chat's last message).
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { run_start, run_stop } = require("./flow.js");

const run = {};
before(() => run_start(run, { viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 }));
after(() => run_stop(run));

// How far the bar's bottom sits above the screen's bottom, in px (1 dp = 1 px here, UI scale aside).
const gap_get = (page) =>
  page.evaluate(() => {
    const root = document.querySelector("#iske-host").shadowRoot;
    const bar = root.querySelector(".botbar .grp.fill");
    const phone = root.querySelector(".phone");
    const u = +getComputedStyle(phone).getPropertyValue("--u") || 1;
    return (phone.getBoundingClientRect().bottom - bar.getBoundingClientRect().bottom) / u;
  });

const chat_open = async (page, name) => {
  await page.evaluate((n) => PP.chat_open(PP.state_get().chats.find((c) => c.name === n).id), name);
  await page.waitForTimeout(600);
};

test("D9: a short chat's message bar is at the bottom of the screen", async () => {
  await chat_open(run.page, "Plain test");
  assert.ok(
    Math.abs((await gap_get(run.page)) - 16) < 1.5,
    `16 dp from the bottom: ${await gap_get(run.page)}`,
  );
});

test("D9: a long chat's message bar is at the bottom too", async () => {
  await chat_open(run.page, "Harbour story draft");
  assert.ok(
    Math.abs((await gap_get(run.page)) - 16) < 1.5,
    `16 dp from the bottom: ${await gap_get(run.page)}`,
  );
});
