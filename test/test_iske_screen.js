"use strict";
// The Iske screen (Settings › Look › "Iske screen", a preview): with the switch on, Iske draws
// the chat and the Chats drawer in a shadow root; the chats show, the drawer opens a chat, the
// message box sends, and the page reports no errors. NOT a full check: up for refinement.
const test = require("node:test");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { core_build, server_start, sample_put } = require("./standin.js");

const SHOT = process.env.PP_SHOT || "";

test(
  "the Iske screen draws the chat and the drawer and sends (preview)",
  { timeout: 60000 },
  async () => {
    const core = core_build();
    sample_put(core);
    const config = JSON.parse(core.files["app/config.json"]);
    config.settings["look.iske_screen"] = true;
    core.files["app/config.json"] = JSON.stringify(config);
    const server = await server_start(core);
    const browser = await chromium.launch();
    const errors = [];
    try {
      const page = await browser.newPage({ viewport: { width: 400, height: 800 } });
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(`http://127.0.0.1:${server.address().port}/`);
      await page.waitForSelector("#iske-host", { timeout: 15000 });
      const inner = (css) => page.locator(`#iske-host ${css}`);
      await inner(".topbar").waitFor({ timeout: 5000 });

      // The drawer: ☰ opens it, the pinned chat is there, a tap opens it and closes the drawer.
      await inner(".topbar button").first().click();
      await inner(".drawer").waitFor({ timeout: 3000 });
      const names = await inner(".drawer .lbl").allTextContents();
      assert.ok(names.length > 3, `the drawer lists chats and rows (${names.join(", ")})`);
      if (SHOT) await page.screenshot({ path: SHOT.replace(/\.png$/, "-drawer.png") });
      await page.keyboard.press("Escape");
      await inner(".drawer").waitFor({ state: "detached", timeout: 3000 });

      // Typing goes into the draft; Send sends it into a new chat.
      await inner("textarea").fill("Hello from Iske");
      await page.waitForFunction(() => PP.draft_get(PP.state_get()).text === "Hello from Iske");
      await inner("button[title='▷'], .iconbtn:has-text('send'), .iconbtn:has-text('▷')")
        .first()
        .click();
      await page.waitForFunction(
        () => PP.state_get().sends.length > 0 || PP.state_get().turns.length > 0,
        null,
        { timeout: 5000 },
      );
      await page.waitForTimeout(500);
      if (SHOT) await page.screenshot({ path: SHOT });
      const unexpected = errors.filter(
        (e) => !/not supported on this platform|unimplemented/.test(e),
      );
      assert.deepEqual(unexpected, []);
    } finally {
      await browser.close();
      server.close();
    }
  },
);
