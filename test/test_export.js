"use strict";
// Gtex's batch of 2026-12-09 on the real app (flow.js): ⤢ opens the message box full screen, and
// any plugin (built-in too) exports as a zip with the plugin guide, or as text for an AI, from its
// page and from Make a plugin with AI's Start from. NOT TESTED against the phone.
const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fflate = require("../runtime-plugins/vendor/fflate.js");
const { run_start, run_stop, problems_none, screen_text } = require("./flow.js");

const host = (page) => page.locator("#iske-host");
const sheet_names = (page) => page.evaluate(() => PP.state_get().ui.sheets.map((s) => s.name));
const draft_text = (page) =>
  page.evaluate(
    () => (PP.state_get().drafts.find((d) => d.id === PP.state_get().ui.chat) || {}).text,
  );

// ⤢ opens the page with what you typed, typing there is the same draft, ⤢ and Back close it.
const box_big = async (run) => {
  const { page } = run;
  await page.evaluate(() => PP.chat_open("c2"));
  await host(page).locator("textarea").first().fill("Kept");
  await host(page).locator("button", { hasText: "open_in_full" }).first().click();
  await host(page).getByText("Message box", { exact: true }).waitFor({ timeout: 3000 });
  assert.deepEqual(await sheet_names(page), ["composer"]);
  const box = host(page).locator("textarea:visible").first();
  assert.equal(await box.inputValue(), "Kept");
  assert.ok((await box.boundingBox()).height > 600, "the box fills the page");
  await box.fill("Kept and more");
  await page.waitForTimeout(300);
  assert.equal(await draft_text(page), "Kept and more");
  await host(page).locator("button", { hasText: "open_in_full" }).first().click();
  await page.waitForTimeout(300);
  assert.deepEqual(await sheet_names(page), []);
  await page.evaluate(() => PP.command_run("composer_big"));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  assert.deepEqual(await sheet_names(page), [], "Back makes it small again");
  await problems_none(run);
};

// The zip saved under export/, unpacked.
const zip_files = (run, path) => {
  const data = run.core.files[`app/${path}`];
  assert.ok(data, `${path} was saved`);
  const files = fflate.unzipSync(Buffer.from(data, "base64"));
  return Object.fromEntries(Object.entries(files).map(([n, b]) => [n, fflate.strFromU8(b)]));
};

// A built-in plugin from its page: the zip holds its files and the guide, and installs back
// without the guide; Copy for AI holds the guide, the request and every file.
const export_page = async (run) => {
  const { page } = run;
  const manifest = await page.evaluate(
    () => PP.state_get().plugins.find((p) => p.id === "memory").manifest,
  );
  await page.evaluate(() => PP.sheet_open("plugin", { id: "memory" }));
  await host(page).getByText("Export as zip", { exact: true }).click();
  await host(page)
    .getByText(/^Saved: \/storage\/emulated\/0\/Documents\/PromptPipe\/export\/memory-/)
    .waitFor({ timeout: 3000 });
  const files = zip_files(run, `export/memory-${manifest.version}.zip`);
  assert.deepEqual(
    Object.keys(files).sort(),
    ["plugin.json", ...manifest.files, "plugin-guide.md"].sort(),
  );
  assert.match(files["plugin-guide.md"], /plugin/i);
  await host(page).getByText("Copy for AI", { exact: true }).click();
  await page.waitForFunction(() => true);
  await page.waitForTimeout(500);
  const text = run.core.clipboard || "";
  assert.ok(text.startsWith(files["plugin-guide.md"].slice(0, 40)), "the guide comes first");
  assert.match(text, /change this promptpipe plugin, "Memory"/);
  const back = await page.evaluate((t) => PP.answer_parse(t.split("Its files now:")[1]), text);
  assert.deepEqual(Object.keys(back).sort(), ["plugin.json", ...manifest.files].sort());
  await page.evaluate(() => PP.sheets_close());
  await problems_none(run);
};

// Installing the exported zip keeps only the files the plugin lists.
const export_install = async (run) => {
  const { page } = run;
  const path = Object.keys(run.core.files).find((k) => k.startsWith("app/export/memory-"));
  const data = run.core.files[path];
  await page.evaluate(
    (b64) => PP.plugin_install(PP.state_get(), { zip: PP.base64_decode(b64), confirmed: true }),
    data,
  );
  const written = run.core.installed.memory;
  assert.ok(written["plugin.json"], "installed");
  assert.equal(written["plugin-guide.md"], undefined, "the guide stays out");
};

// Start from on Make a plugin with AI: every plugin is there; picking one shows its two exports.
const make_start = async (run) => {
  const { page } = run;
  await page.evaluate(() => PP.sheet_open("plugin_guide", {}));
  await host(page)
    .getByText("Copy the guide for an AI", { exact: true })
    .waitFor({ timeout: 3000 });
  const all = await page.evaluate(() => PP.sheet_data_get(PP.state_get()).STARTS.length);
  const count = await page.evaluate(() => PP.state_get().plugins.length);
  assert.equal(all, count + 1, "A new plugin, then every plugin");
  await page.evaluate(() => PP.sheet_write(PP.state_get(), ["START"], "Memory", {}));
  await host(page).getByText("Export as zip", { exact: true }).waitFor({ timeout: 3000 });
  assert.match(await screen_text(page), /Copy for AI/);
  assert.equal(await host(page).getByText("Copy the guide for an AI", { exact: true }).count(), 0);
  const sheets = await page.evaluate(() => PP.state_get().ui.sheets);
  assert.equal(sheets.at(-1).data.start, "memory");
  await page.evaluate(() => PP.sheets_close());
  await problems_none(run);
};

// Make a plugin with AI's Include (Gtex 2026-12-09): the core plugins under their ids, without
// libraries (vendor/) and media (images, fonts, a stylesheet carrying one) unless asked; the size.
const core_export = async (run) => {
  const { page } = run;
  await page.evaluate(() => PP.sheet_open("plugin_guide", {}));
  await host(page).getByText("Include", { exact: true }).click();
  await host(page).locator("label.item", { hasText: "Core plugins" }).first().click();
  await host(page)
    .getByText(/About \d+k tokens to paste/)
    .waitFor({ timeout: 3000 });
  const lean = (await page.evaluate(() => PP.plugin_export(PP.state_get(), { core: true }))).path;
  const names = Object.keys(zip_files(run, lean));
  assert.ok(names.includes("runtime-screen/screen.layout"), "a core plugin's file");
  assert.ok(!names.some((n) => n.includes("vendor/")), "no libraries");
  assert.ok(!names.includes("runtime-screen/icons.css"), "no media");
  const o = { core: true, libraries: true, media: true };
  await page.evaluate((x) => PP.plugin_export(PP.state_get(), x), o);
  const full = Object.keys(zip_files(run, lean));
  assert.ok(
    full.includes("runtime-screen/vendor/iske.js") && full.includes("runtime-screen/icons.css"),
  );
  await page.evaluate(() => PP.sheets_close());
  await problems_none(run);
};

describe("Gtex's batch: the full-screen message box and plugin export", () => {
  const run = {};
  before(() => run_start(run));
  after(() => run_stop(run));
  test("⤢ opens the message box full screen with the draft; ⤢ or Back closes it", () =>
    box_big(run));
  test("a built-in plugin exports from its page: zip with the guide, and Copy for AI", () =>
    export_page(run));
  test("the exported zip installs back without the guide", () => export_install(run));
  test("Make a plugin with AI: Start from lists every plugin and shows both exports", () =>
    make_start(run));
  test("Make a plugin with AI: Include exports the core plugins, libraries and media if asked", () =>
    core_export(run));
});
