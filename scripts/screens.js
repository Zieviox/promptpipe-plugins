"use strict";
// Screenshots of the screen with the wireframe's sample content (design/ux/wireframe.html), for
// comparing the two side by side: node scripts/screens.js <folder> [light]
const path = require("node:path");
const { chromium } = require("playwright");
const { core_build, server_start, sample_put } = require("../test/standin.js");

const OUT = process.argv[2] || ".";
const LIGHT = process.argv[3] === "light";
(async () => {
  const core = core_build(
    (id) =>
      id.startsWith("runtime-") ||
      ["qwen-chat", "deepseek", "memory", "sub-chats", "base64"].includes(id),
  );
  sample_put(core);
  const server = await server_start(core);
  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: 360, height: 740 },
    colorScheme: LIGHT ? "light" : "dark",
    deviceScaleFactor: 1,
  });
  page.on("pageerror", (e) => console.log("page error:", e.message));
  const shot = async (name) => {
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(OUT, `${name}.png`) });
  };
  const base = `http://127.0.0.1:${server.address().port}/`;
  // Each screen reached through the app itself (the State and its commands), as a tap would.
  const run = (f, arg) => page.evaluate(f, arg);
  const chat_open = () =>
    run(() => PP.chat_open(PP.state_get().chats.find((c) => c.name === "Harbour story draft").id));
  const page_put = () =>
    run(() =>
      PP.state_set((s) => ({
        ...s,
        pages: [
          {
            id: "pg1",
            provider: "qwen-chat",
            url: "https://chat.qwen.ai/c/8f21",
            title: "Harbour story draft",
            status: "ready",
          },
        ],
      })),
    );
  const screens = [
    ["1-chat", chat_open],
    ["2-drawer", () => run(() => PP.command_run("drawer"))],
    ["3-find", () => run(() => PP.command_run("find"))],
    ["3b-find-typed", () => run(() => (PP.command_run("find"), PP.find_search("scale")))],
    ["4-quick", async () => (await chat_open(), run(() => PP.command_run("quick_edit")))],
    ["5-chatsheet", async () => (await chat_open(), run(() => PP.command_run("chat_sheet")))],
    ["6-pill", () => run(() => PP.ui_set(() => ({ menu: true })))],
    ["7-settings", () => run(() => PP.command_run("settings"))],
    ["8-plugins", () => run(() => PP.command_run("plugins"))],
    [
      "9-site",
      async () => (await chat_open(), await page_put(), run(() => PP.command_run("site_view"))),
    ],
    ["11-help", async () => (await chat_open(), run(() => PP.command_run("help_mode")))],
  ];
  for (const [name, go] of screens) {
    try {
      await page.goto(base);
      await page.locator("#iske-host .topbar").first().waitFor({ timeout: 15000 });
      await go();
      await shot(name);
    } catch (e) {
      console.log(name, e.message.split("\n")[0]);
    }
  }
  await browser.close();
  server.close();
})();
