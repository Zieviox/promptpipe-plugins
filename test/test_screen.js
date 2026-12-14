"use strict";
// The screen (the playground's PP layouts in Iske, in a shadow root on #iske-host) in a real browser page with the real loader,
// every runtime plugin and a stand-in core: it starts with no guide, every sheet opens
// with its title and no missing function, Find finds, a dialog runs its command, Settings and
// Quick Edit write back, and the page reports no errors.
// NOT a full check: up for refinement (Gtex 2026-11-29: all PP UI on Iske, rushed for the release).
const test = require("node:test");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { core_build, server_start, sample_put } = require("./standin.js");

const SHOT = process.env.PP_SHOT || "";

// A page on a stand-in core; `put` fills the core first. Errors and the screen's own log lines
// ("Screen: no function …") are collected.
const page_open = async (browser, put) => {
  const core = core_build();
  if (put) put(core);
  const server = await server_start(core);
  const page = await browser.newPage({ viewport: { width: 400, height: 800 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForSelector("#iske-host", { timeout: 15000 });
  await page.locator("#iske-host .topbar").first().waitFor({ timeout: 5000 });
  return { page, server, errors, core };
};

const problems_get = (page, errors) =>
  page.evaluate(
    (errs) => [
      ...errs.filter((e) => !/not supported on this platform|unimplemented/.test(e)),
      ...(PP.state_get().log || { entries: [] }).entries
        .filter((e) => /^Screen: no function|^[a-z_]+: /.test(e.text) && e.type === "ui")
        .map((e) => e.text),
    ],
    errors,
  );

// Where a sheet's title shows: a screen's top bar, a drawer, a pop-up panel.
const TITLED = "#iske-host :is(.topbar, .drawer, .scrim)";

const SHEETS = [
  ["settings", {}, "Settings"],
  ["section", { name: "Appearance" }, "Appearance"],
  ["section", { name: "Troubleshooting" }, "Troubleshooting"],
  ["chat", {}, "Copy the whole chat"],
  ["move", {}, "Move to folder"],
  ["provider", {}, "Provider settings"],
  ["quick", {}, "Quick edit"],
  ["profiles", {}, "Profiles"],
  ["profile", { id: "p1" }, "Profile"],
  ["block", { id: "b1" }, "Block"],
  ["block_add", { id: "p1" }, "Add a block"],
  ["prompts", {}, "Library"],
  ["plugins", {}, "Plugins"],
  ["plugins", {}, "Plugins"],
  ["plugin_guide", {}, "Make a plugin with AI"],
  ["plugin", { id: "runtime-screen" }, "Plugin"],
  ["install", {}, "Make a plugin with AI"],
  ["credentials", {}, "Credentials"],
  ["credential_add", {}, "Add a credential"],
  ["log", {}, "Logs"],
  ["help", {}, "Shortcuts"],
  ["quick_start", {}, "Quick Start"],
  ["preview", { id: "p1" }, "What will be sent"],
];

test(
  "a first start shows no guide, and the provider button opens its menu",
  { timeout: 60000 },
  async () => {
    const browser = await chromium.launch();
    try {
      const { page, server, errors } = await page_open(browser);
      await page.waitForTimeout(500);
      assert.equal(await page.locator("#iske-host .gcard").count(), 0);
      await page.locator("#iske-host .chip", { hasText: "No provider" }).click();
      await page
        .locator("#iske-host :text('Provider settings')")
        .first()
        .waitFor({ timeout: 3000 });
      assert.deepEqual(await problems_get(page, errors), []);
      server.close();
    } finally {
      await browser.close();
    }
  },
);

test(
  "with no chat yet, a provider picked in the menu becomes the pill",
  { timeout: 60000 },
  async () => {
    const core = core_build(
      (id) => id.startsWith("runtime-") || id === "deepseek" || id === "qwen-chat",
    );
    const server = await server_start(core);
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage({ viewport: { width: 400, height: 800 } });
      await page.goto(`http://127.0.0.1:${server.address().port}/`);
      await page.locator("#iske-host .topbar").first().waitFor({ timeout: 8000 });
      await page.locator("#iske-host .chip", { hasText: "No provider" }).click();
      await page.waitForTimeout(600);
      await page.locator("#iske-host :text('Qwen Chat')").first().click({ force: true });
      await page.waitForFunction(
        () => PP.setting_get(PP.state_get(), "chats.provider") === "qwen-chat",
      );
      await page.locator("#iske-host .chip", { hasText: /Qwen/ }).waitFor({ timeout: 3000 });
    } finally {
      await browser.close();
      server.close();
    }
  },
);

test("every sheet opens with its title (sheets.layout)", { timeout: 90000 }, async () => {
  const browser = await chromium.launch();
  try {
    const { page, server, errors } = await page_open(browser, sample_put);
    for (const [name, data, title] of SHEETS) {
      await page.evaluate(
        ([n, d]) => PP.ui_set(() => ({ sheets: [{ name: n, data: d }] })),
        [name, data],
      );
      await page
        .locator(TITLED, { hasText: title })
        .first()
        .waitFor({ timeout: 3000 })
        .catch(() => assert.fail(`the ${name} sheet shows “${title}”`));
      if (SHOT) await page.screenshot({ path: SHOT.replace(/\.png$/, `-${name}.png`) });
    }
    await page.evaluate(() => PP.sheets_close());
    await page.waitForFunction(() => !PP.state_get().ui.sheets.length);
    assert.deepEqual(await problems_get(page, errors), []);
    server.close();
  } finally {
    await browser.close();
  }
});

test("Find finds a function and a dialog runs its command (UC18)", { timeout: 60000 }, async () => {
  const browser = await chromium.launch();
  try {
    const { page, server, errors } = await page_open(browser, sample_put);
    await page.evaluate(() => PP.command_run("find"));
    await page.locator("#iske-host input").first().fill("folder");
    await page
      .locator("#iske-host .drawer", { hasText: "New folder" })
      .first()
      .waitFor({ timeout: 3000 });
    await page.locator("#iske-host .drawer >> text=New folder").first().click();
    await page.locator("#iske-host", { hasText: "Create" }).first().waitFor({ timeout: 3000 });
    await page.waitForFunction(
      () => PP.state_get().ui.dialog && PP.state_get().ui.sheets.length === 0,
    );
    await page.locator("#iske-host input").first().fill("Drafts");
    await page.locator("#iske-host >> text=Create").first().click();
    await page.waitForFunction(() => PP.state_get().folders.some((f) => f.id === "Drafts"), null, {
      timeout: 3000,
    });
    assert.deepEqual(await problems_get(page, errors), []);
    server.close();
  } finally {
    await browser.close();
  }
});

test(
  "a setting and a block toggle write back (Settings, Quick Edit)",
  { timeout: 60000 },
  async () => {
    const browser = await chromium.launch();
    try {
      const { page, server, errors } = await page_open(browser, sample_put);
      await page.evaluate(() => PP.sheet_open("quick"));
      await page
        .locator("#iske-host .drawer", { hasText: "Story voice" })
        .first()
        .waitFor({ timeout: 5000 });
      await page
        .locator("#iske-host .drawer .row", { hasText: "Story voice" })
        .locator("input[type=checkbox]")
        .click();
      await page.waitForFunction(
        () => PP.state_get().config.blocks.find((b) => b.id === "b1").on === false,
        null,
        {
          timeout: 3000,
        },
      );
      await page.evaluate(() =>
        PP.ui_set(() => ({ sheets: [{ name: "section", data: { name: "Appearance" } }] })),
      );
      await page.locator(TITLED, { hasText: "Appearance" }).first().waitFor({ timeout: 5000 });
      assert.deepEqual(await problems_get(page, errors), []);
      server.close();
    } finally {
      await browser.close();
    }
  },
);
