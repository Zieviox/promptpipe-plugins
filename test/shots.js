"use strict";
// Pictures of every main screen and sheet, as the phone draws them (a Pixel 7 class phone,
// 412x915 dp at 2x): the real loader, Iske layouts and style, with the harness's sample, in light
// and dark, and the main views again with each theme. For an appearance review, not a test.
// Run: PP_LOADER=<promptpipe>/app/src/main/assets/ui node test/shots.js <folder>
// PP_SHOTS=chat,drawer takes only those views.
// NOT TESTED against the phone, up for refinement (Gtex 2026-12-07: visuals for the polish pass).
const fs = require("node:fs");
const path = require("node:path");
const { run_start, run_stop, problems_get } = require("./flow.js");

const PHONE = { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 };
const SECTIONS = ["Appearance", "Chats and Storage", "Git", "Import and Export", "Local API"];
const SHEETS = [
  ["settings", {}],
  ...SECTIONS.concat(["Troubleshooting", "Help"]).map((name) => ["section", { name }]),
  ["chat", {}],
  ["move", {}],
  ["provider", {}],
  ["models", {}],
  ["quick", {}],
  ["profiles", {}],
  ["profile", { id: "p1" }],
  ["block", { id: "b1" }],
  ["block_add", { id: "p1" }],
  ["prompts", {}],
  ["plugins", {}],
  ["plugin", { id: "memory" }],
  ["plugin_guide", {}],
  ["credentials", {}],
  ["credential_add", {}],
  ["log", {}],
  ["help", {}],
  ["quick_start", {}],
  ["preview", { id: "p1" }],
  ["Sub-chats", {}],
];
// The views shot again with each theme: the ones most of the app looks like.
const MAIN = ["chat", "drawer", "provider-menu", "quick", "settings", "plugins"];

// The screen as the setting has it: appearance.mode and appearance.theme, then a moment for the redraw.
const appearance_set = async (page, mode, theme) => {
  await page.evaluate(
    ([m, t]) =>
      PP.apply_try((s) =>
        PP.record_set(s, {
          collection: "settings",
          fields: { "appearance.mode": m, "appearance.theme": t },
        }),
      ),
    [mode, theme],
  );
  await page.waitForTimeout(400);
};

const reset = (page) =>
  page.evaluate(() => PP.ui_set(() => ({ sheets: [], drawer: false, menu: false, dialog: null })));

// The views that aren't sheets: the chat, the drawer, the provider menu, Find, a dialog.
const VIEWS = {
  chat: () => {},
  drawer: (page) => page.evaluate(() => PP.ui_set(() => ({ drawer: true }))),
  "provider-menu": (page) => page.evaluate(() => PP.ui_set(() => ({ menu: true }))),
  find: (page) => page.evaluate(() => PP.command_run("find")),
  "new-folder": (page) => page.evaluate(() => PP.command_run("folder_new")),
  message: (page) =>
    page.evaluate(() => PP.sheet_open("turn", { turn: PP.state_get().turns.at(-1).id })),
};
for (const [name, data] of SHEETS) {
  const file = name === "section" ? `settings-${data.name}` : name === "chat" ? "chat-sheet" : name;
  VIEWS[file.toLowerCase().replace(/\W+/g, "-")] = (page) =>
    page.evaluate(([n, d]) => PP.ui_set(() => ({ sheets: [{ name: n, data: d }] })), [name, data]);
}

// One view shot into the folder, as <view>-<appearance>.png, and its problems kept.
const view_shoot = async (run, folder, view, appearance, problems) => {
  const { page } = run;
  await reset(page);
  await page.evaluate(() => PP.chat_open(PP.state_get().chats[0].id));
  await VIEWS[view](page);
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(folder, `${view}-${appearance}.png`) });
  for (const p of await problems_get(page, run.errors)) problems.add(`${view}-${appearance}: ${p}`);
};

const APPEARANCES = [
  ["light", "light", "", Object.keys(VIEWS)],
  ["dark", "dark", "", Object.keys(VIEWS)],
  ["ember-light", "light", "ember", MAIN],
  ["ember-dark", "dark", "ember", MAIN],
  ["paper-light", "light", "paper", MAIN],
  ["paper-dark", "dark", "paper", MAIN],
];

const main = async (folder) => {
  fs.mkdirSync(folder, { recursive: true });
  const run = {};
  await run_start(run, PHONE);
  const problems = new Set();
  for (const [appearance, mode, theme, views] of APPEARANCES) {
    await appearance_set(run.page, mode, theme);
    const only = (process.env.PP_SHOTS || "").split(",").filter(Boolean);
    for (const view of views.filter((v) => !only.length || only.includes(v)))
      await view_shoot(run, folder, view, appearance, problems);
  }
  await run_stop(run);
  console.log(`${fs.readdirSync(folder).length} shots in ${folder}`);
  for (const p of problems) console.log(`problem: ${p}`);
};

main(process.argv[2] || "shots").catch((e) => {
  console.error(e);
  process.exit(1);
});
