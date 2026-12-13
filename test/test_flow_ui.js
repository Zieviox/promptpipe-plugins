"use strict";
// The screen's regressions (Prism's list, 2026-11-30), on the real app (flow.js): dragging chats
// into, out of and within lists, the New folder dialog, Quick edit's Edit, typed text through a
// redraw, the chat's place when a reply comes, and Appearance. Run: npm run flow. NOT TESTED against the
// phone, up for refinement.
const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { run_start, run_stop, message_send, problems_none, screen_text } = require("./flow.js");

// A chat by its own name (not the folder that holds it), and the chats' order as drawn.
const row_get = (page, name) =>
  page.locator("#iske-host .row:not(:has(.row))", { hasText: name }).first();
const file_get = (page, id) =>
  page.evaluate((c) => PP.state_get().chats.find((x) => x.id === c).file, id);
const names_get = (page) =>
  page.evaluate(() =>
    [...document.querySelector("#iske-host").shadowRoot.querySelectorAll(".row:not(:has(.row))")]
      .map((r) => r.innerText.split("\n")[0])
      .filter(Boolean),
  );

// A chat dragged by its handle and dropped on another (a little below its middle: after it).
const drag = async (page, from, to, below = 0) => {
  await to.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const a = await from.locator(".handle").boundingBox();
  const b = await to.boundingBox();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 + below, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(300);
};

// The Chats drawer open and done sliding in (a drag measures where the chats are).
const drawer_open = async (page) => {
  const open = await page.evaluate(() => Boolean(PP.state_get().ui.drawer));
  if (!open) await page.evaluate(() => PP.command_run("drawer"));
  await row_get(page, "Plain test").waitFor({ timeout: 3000 });
  await page.waitForTimeout(900);
};

// Select mode on: the chats' handles only show in it (m@UI.SELECTING).
const select_on = async (page) => {
  await page.evaluate(() => PP.ui_set(() => ({ selection: { on: true, ids: [] } })));
  await page.locator("#iske-host .handle").first().waitFor({ timeout: 3000 });
  await page.waitForTimeout(300);
};

// A folder's own row (its header), to drop a chat on.
const folder_get = (page, name) => page.locator("#iske-host .exh", { hasText: name }).first();

// Regressions 3 and 4 (in select mode): a loose chat onto a folder's row goes into it, and back out to the top.
const drag_folders = async (run) => {
  const { page } = run;
  await drawer_open(page);
  await select_on(page);
  await drag(page, row_get(page, "Plain test"), folder_get(page, "Drafts"));
  assert.match(await file_get(page, "c5"), /^Drafts\//, "dropped on the folder: inside it");
  await drag(page, row_get(page, "Plain test"), row_get(page, "Feedback on chapter 3"), 10);
  assert.doesNotMatch(await file_get(page, "c5"), /\//, "dropped on the loose list: at the top");
  await problems_none(run);
};

// A hold on a chat, let go without moving (Gtex 2026-12-09): picking starts with it.
const hold = async (page, row) => {
  const a = await row.boundingBox();
  await page.mouse.move(a.x + 40, a.y + a.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
  await page.waitForTimeout(300);
};

// Holding picks chats (no ✓ in the header); dragging one picked chat moves them all, and picking
// ends; the bar's ✕ ends it too.
const hold_pick = async (run) => {
  const { page } = run;
  await drawer_open(page);
  await hold(page, row_get(page, "Plain test"));
  await hold(page, row_get(page, "Feedback on chapter 3"));
  const picked = () => page.evaluate(() => PP.state_get().ui.selection);
  assert.deepEqual((await picked()).ids, ["c5", "c4"], "both picked, in order");
  await drag(page, row_get(page, "Plain test"), folder_get(page, "Drafts"));
  assert.match(await file_get(page, "c5"), /^Drafts\//, "the dragged one in Drafts");
  assert.match(await file_get(page, "c4"), /^Drafts\//, "the other picked one too");
  assert.equal((await picked()).on, false, "picking ends after the move");
  await hold(page, row_get(page, "Plain test"));
  await page.locator("#iske-host .split .iconbtn", { hasText: "close" }).first().click();
  await page.waitForTimeout(1100); // a panel opened within 1 s of an icon tap hangs from that icon
  assert.equal((await picked()).on, false, "✕ stops picking");
  await page.evaluate(() => PP.chats_move(["c4", "c5"], { folder: "" }, "back"));
  await problems_none(run);
};

// Regression 5: loose chats reordered stay in that order through a redraw (not date order).
const drag_order = async (run) => {
  const { page } = run;
  await drawer_open(page);
  await select_on(page);
  const first = (await names_get(page)).filter((n) => /Plain test|Feedback/.test(n));
  await drag(page, row_get(page, first[0]), row_get(page, first[1]), 10);
  const moved = (await names_get(page)).filter((n) => /Plain test|Feedback/.test(n));
  assert.deepEqual(moved, [first[1], first[0]], "the order changed");
  await page.evaluate(() => PP.state_set((s) => ({ ...s })));
  await page.waitForTimeout(200);
  const after_redraw = (await names_get(page)).filter((n) => /Plain test|Feedback/.test(n));
  assert.deepEqual(after_redraw, moved, "a redraw keeps it");
  await problems_none(run);
};

// Regression 8: New folder's dialog: the field focused, labelled "Folder name", Create inside a
// box at most 560 wide.
const folder_dialog = async (run) => {
  const { page } = run;
  await page.evaluate(() => PP.command_run("folder_new"));
  const dialog = page.locator("#iske-host .dialog, #iske-host [role=dialog]").first();
  await dialog.waitFor({ timeout: 3000 });
  assert.match(await dialog.innerText(), /Folder name/, "the field's label");
  assert.doesNotMatch(await dialog.innerText(), /\bValue\b/, "not the generic label");
  const focused = await page.evaluate(
    () => document.querySelector("#iske-host").shadowRoot.activeElement?.tagName,
  );
  assert.equal(focused, "TEXTAREA", "the field has the focus (a text field grows, D55)");
  assert.ok((await dialog.boundingBox()).width <= 560, "at most 560 wide");
  assert.equal((await dialog.locator("text=Create").count()) > 0, true, "Create inside the dialog");
  await page.keyboard.press("Escape");
  await problems_none(run);
};

// Regression 9: Quick edit's Edit opens the whole Profile sheet with its blocks.
const quick_edit = async (run) => {
  const { page } = run;
  await page.evaluate(() => PP.chat_open("c1"));
  await page.evaluate(() => PP.command_run("quick_edit"));
  await page.locator('#iske-host .drawer >> text="Edit profile"').first().click();
  await page.locator("#iske-host >> text=Story voice").first().waitFor({ timeout: 3000 });
  assert.match(await screen_text(page), /No clichés/, "the profile's blocks are listed");
  await page.evaluate(() => PP.sheets_close());
  await problems_none(run);
};

// Regression 10: what you typed, the caret and the box's scroll stay through a redraw.
const typed_kept = async (run) => {
  const { page } = run;
  const box = page.locator("#iske-host textarea").first();
  await box.fill("Half a thought, still typing");
  await box.evaluate((b) => b.setSelectionRange(5, 5));
  await page.evaluate(() => PP.state_set((s) => ({ ...s, turns: [...s.turns] })));
  await page.waitForTimeout(200);
  const kept = await box.evaluate((b) => [b.value, b.selectionStart]);
  assert.deepEqual(kept, ["Half a thought, still typing", 5]);
  await box.fill("");
  await problems_none(run);
};

// Regression 12: scrolled up, a reply arriving doesn't move you, and "Jump to latest" shows.
const scroll_kept = async (run) => {
  const { page } = run;
  await page.evaluate(() => PP.command_run("chat_new"));
  for (let i = 0; i < 6; i += 1) await message_send(run, `Line ${i} ${"words ".repeat(60)}`);
  // The chat's scroller (the screen's, since the bar sits outside it), not the list in it.
  const list = page.locator("#iske-host .scroll:has(.follow)").first();
  await list.evaluate((l) => l.scrollTo(0, 0));
  await page.waitForTimeout(200);
  await message_send(run, "One more");
  assert.equal(await list.evaluate((l) => l.scrollTop), 0, "your place stays");
  assert.match(await screen_text(page), /Jump to latest|new ↓/, "Jump to latest shows");
  await problems_none(run);
};

// Quick edit (wireframe plusDrawer): the chat's profile by name, its dropdown, blocks with their
// type and "Your message" without a toggle, rename in place, change the profile.
const drawer_root = (page) =>
  page.locator("#iske-host .drawer", { hasText: "This chat's profile" }).first();
const quick_blocks = async (run) => {
  const { page } = run;
  await page.evaluate(() => PP.sheets_close());
  await page.evaluate(() => PP.chat_open("c1"));
  await page.evaluate(() => PP.command_run("quick_edit"));
  const drawer = drawer_root(page);
  await drawer.locator("text=Quick edit · tap the name to rename").waitFor({ timeout: 3000 });
  const text = await drawer.innerText();
  for (const want of ["Story writing", "This chat's profile · tap to change", "System prompt"])
    assert.ok(text.includes(want), `shows “${want}”`);
  assert.ok(!/\bSelect\b|\bSettings\b/.test(text), "no Select or Settings");
  const mine = drawer.locator(".row", { hasText: "Your message" });
  assert.equal(await mine.locator("input[type=checkbox]").count(), 0, "Your message: no toggle");
  assert.equal(await mine.locator(".handle").count(), 0, "no handle out of reorder mode");
  await drawer.getByText("Reorder", { exact: true }).click();
  await mine.locator(".handle").waitFor({ timeout: 3000 }); // Your message moves
  await page.keyboard.press("Escape"); // Back leaves reorder mode, the sheet stays
  await drawer.getByText("Reorder", { exact: true }).waitFor({ timeout: 3000 });
  assert.equal(await mine.locator(".handle").count(), 0, "Back ends reorder mode");
  await problems_none(run);
};

// The chat's profile by name, read in the page.
const profile_name = (page) =>
  page.evaluate(() => PP.profile_get(PP.state_get(), PP.chat_get(PP.state_get())).name);
const profile_name_set = (page, id, name) =>
  page.evaluate(
    ([i, n]) =>
      PP.apply_try((s) => PP.record_set(s, { collection: "profiles", id: i, fields: { name: n } })),
    [id, name],
  );

// Quick edit's title renames the profile in place; the dropdown changes the chat's profile.
const quick_rename_change = async (run) => {
  const { page } = run;
  const drawer = drawer_root(page);
  await page.locator("#iske-host [role=button]", { hasText: "Story writing" }).first().click();
  await drawer.locator("textarea").first().fill("Story work");
  await drawer.locator("button", { hasText: "Save" }).first().click();
  await page.waitForTimeout(200);
  assert.equal(await profile_name(page), "Story work", "renamed in place");
  await profile_name_set(page, "p1", "Story writing");
  await drawer.locator(".dd").first().click();
  await page.locator("#iske-host >> text=Plain").first().click();
  await page.waitForTimeout(200);
  assert.equal(await profile_name(page), "Plain", "the chat's profile switched");
  await page.evaluate(() => PP.profile_pick(PP.chat_get(PP.state_get()), "p1"));
  await page.evaluate(() => PP.sheets_close());
  await problems_none(run);
};

// The provider menu under the header's provider button: each provider with its model, "Profile and
// provider…" and nothing else; the site page, site chats and Get providers are in that sheet.
const site_menu = async (run) => {
  const { page } = run;
  await page.evaluate(() => PP.sheets_close());
  await page.evaluate(() => PP.chat_open("c1"));
  await page.locator("#iske-host .topbar >> text=test-model").first().click();
  await page.locator("#iske-host >> text=Provider settings…").first().waitFor();
  const text = await screen_text(page);
  for (const want of ["Qwen Chat", "Qwen3-Max", "DeepSeek", "test-model"])
    assert.ok(text.includes(want), `the menu shows “${want}”`);
  assert.ok(!/Get providers/.test(text), "Get providers is in the sheet");
  await page.locator("#iske-host >> text=Provider settings…").first().click();
  await page.locator("#iske-host >> text=Get providers").first().waitFor({ timeout: 3000 });
  assert.match(await screen_text(page), /Get providers/, "the rest is in the sheet");
  await page.evaluate(() => PP.sheets_close());
  await problems_none(run);
};

// Regression 13: Appearance's accent and UI scale reach Iske's style (its primary colour and --u).
const look_follows = async (run) => {
  const { page } = run;
  const style_get = () =>
    page.evaluate(() => {
      const el = document.querySelector("#iske-host").shadowRoot.querySelector(".phone, .app, div");
      const css = getComputedStyle(el);
      return [css.getPropertyValue("--u").trim(), css.getPropertyValue("--m-primary").trim()];
    });
  const was = await style_get();
  await page.evaluate(() =>
    PP.apply_try((s) =>
      PP.record_set(s, {
        collection: "settings",
        fields: { "appearance.scale": 120, "appearance.accent": "rose" },
      }),
    ),
  );
  await page.waitForTimeout(300);
  const now = await style_get();
  assert.notEqual(now[0], was[0], `the scale changed --u (${was[0]} → ${now[0]})`);
  assert.notEqual(now[1], was[1], `the accent changed the primary (${was[1]} → ${now[1]})`);
  await problems_none(run);
};

// The Profile page's dropdown changes which profile you edit; Plugins is plugins only, with
// their types in words and the Manage rows (Gtex 2026-11-30).
const profile_page = async (run) => {
  const { page } = run;
  await page.evaluate(() => PP.sheet_open("profile", { id: "p1" }));
  await page.locator("#iske-host .dd").first().click();
  await page.locator("#iske-host >> text=Plain").first().click();
  await page.waitForFunction(() => PP.state_get().ui.sheets.at(-1).data.id === "p2");
  await page.evaluate(() => PP.sheet_open("plugins", {}));
  await page.locator("#iske-host >> text=Reload plugins").first().waitFor({ timeout: 3000 });
  const text = await screen_text(page);
  assert.match(text, /Provider · 3\.0\.0/, "a provider says so in words");
  assert.ok(!/Sent top to bottom|· web ·/.test(text), "no profile tab, no raw tags");
  await page.evaluate(() => PP.sheets_close());
  await problems_none(run);
};

// Plugins focus on the profile (Gtex 2026-12-09): a "Profile" command in its plugin's panel on the
// profile page, closed until opened; a "Block" one on the block's page; each runs with its profile.
// Two commands of the Memory plugin, one per profile place; what they run with goes in window.ran.
const places_add = (page) =>
  page.evaluate(() => {
    window.ran = [];
    const run = (s, d) => window.ran.push(d);
    PP.plugin_commands.push(
      { id: "t_card", label: "Import a card", place: "Profile", plugin: "memory", run },
      { id: "t_lore", label: "Edit the lorebook", place: "Block", plugin: "memory", run },
    );
  });

const profile_places = async (run) => {
  const { page } = run;
  await places_add(page);
  await page.evaluate(() => PP.sheet_open("profile", { id: "p1" }));
  const card = page.locator("#iske-host .item", { hasText: "Import a card" });
  const panel = page.locator("#iske-host .exh", { hasText: "Memory" }).first();
  await panel.waitFor();
  assert.equal(await card.count(), 0, "the panel starts closed");
  await panel.click();
  await card.first().click();
  await page.evaluate(() => PP.sheet_open("block", { id: "b2" }));
  await page.locator("#iske-host .item", { hasText: "Edit the lorebook" }).first().click();
  const ran = await page.evaluate(() => window.ran);
  assert.deepEqual(
    ran.map((d) => [d.profile, d.block]),
    [
      ["p1", undefined],
      ["p1", "b2"],
    ],
  );
  await page.evaluate(() => PP.plugin_commands.splice(-2) && PP.sheets_close());
  await problems_none(run);
};

// A block dragged by its handle lands where it's dropped, every time (Gtex 2026-11-30: drags
// moved the first block; Iske's move kept its start in `from`, which the drag's source key took).
const block_drag = async (page, from, to) => {
  const rows = page.locator("#iske-host .row.card");
  const a = await rows.nth(from).locator(".handle").boundingBox();
  const b = await rows.nth(to).boundingBox();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + 5, b.y + b.height * (to > from ? 0.75 : 0.25), { steps: 8 });
  await page.mouse.up();
};
const blocks_order = (page) =>
  page.evaluate(() =>
    PP.state_get()
      .config.blocks.filter((b) => b.profile === "p1")
      .map((b) => b.id)
      .join(","),
  );
const drag_blocks = async (run) => {
  const { page } = run;
  await page.evaluate(() => PP.sheet_open("profile", { id: "p1" }));
  await page.evaluate(() => PP.ui_set(() => ({ moving: true }))); // reorder mode: handles show
  await page.locator("#iske-host .row.card .handle").first().waitFor({ timeout: 3000 });
  await page.waitForTimeout(900); // the sheet done sliding in (a drag measures the rows)
  const start = (await blocks_order(page)).split(",");
  const want = (ids) => ids.join(",");
  await block_drag(page, 3, 0);
  const one = [start[3], start[0], start[1], start[2], ...start.slice(4)];
  await page.waitForTimeout(500);
  assert.equal(await blocks_order(page), want(one));
  await block_drag(page, 1, 3);
  const two = [one[0], one[2], one[3], one[1], ...one.slice(4)];
  await page.waitForTimeout(500);
  assert.equal(await blocks_order(page), want(two));
  await page.evaluate(() => PP.sheets_close());
  await problems_none(run);
};

// The site view's ⋮ menu (Gtex 2026-12-12: "a copy page report option in the browser burger",
// "the ability to close it", "How about you give a page code option?"). While the menu is open, the site page is hidden: the page is the
// platform's view over the screen and would cover the menu.
const site_view_menu = async (run) => {
  const { page } = run;
  run.core.views = [];
  await page.evaluate(() => PP.command_run("site_view"));
  await page.locator("#iske-host button.iconbtn", { hasText: "more_vert" }).first().click();
  const item = (text) => page.locator("#iske-host .item", { hasText: text }).first();
  for (const text of ["Copy page report", "Close this page"]) await item(text).waitFor();
  await item("Save page code").click();
  // The menu closes first; the file is written once the page's HTML has come.
  const saved_get = () =>
    Object.keys(run.core.files).find((k) => k.startsWith("app/export/pages/"));
  for (let i = 0; i < 30 && !saved_get(); i += 1) await page.waitForTimeout(100);
  const saved = saved_get();
  assert.match(saved || "", /^app\/export\/pages\/[a-z-]+-\d{4}-\d\d-\d\dT[\d-]+\.html$/);
  assert.match(run.core.files[saved], /^<!-- https:\/\/chat\.qwen\.ai\/c\/1 -->\n<html>/);
  await page.locator("#iske-host button.iconbtn", { hasText: "more_vert" }).first().click();
  await item("Close the site view").click();
  await page.waitForTimeout(400);
  const ui = await page.evaluate(() => PP.state_get().ui);
  assert.equal(ui.site_view.open, false, "the site view closed");
  assert.deepEqual(ui.sheets, [], "the menu closed with it");
  assert.ok(run.core.views[0], "the site page showed first");
  assert.equal(run.core.views[1], null, "the menu hid the site page");
  await problems_none(run);
};

// A message (toast) in the site view shows above the page: the page is the platform's view over
// the screen, and it hid every message (Gtex 2026-12-12: Copy page report "doing NOTHING").
const site_view_toast = async (run) => {
  const { page } = run;
  await page.evaluate(() => PP.command_run("site_view"));
  await page.waitForTimeout(500);
  run.core.regions = [];
  await page.evaluate(() => PP.toast("Reading the page…"));
  await page.waitForTimeout(500);
  const toast_top = await page.evaluate(() => {
    const t = document.querySelector("#iske-host").shadowRoot.querySelector(".toast");
    return t.offsetTop / innerHeight;
  });
  const up = run.core.regions.at(-1);
  assert.ok(up && up.b < 1 && up.b <= toast_top + 0.001, `the page ends above it: ${up && up.b}`);
  await page.waitForTimeout(3800);
  assert.equal(run.core.regions.at(-1).b, 1, "the page goes to the bottom again after it");
  await page.evaluate(() => PP.ui_set(() => ({ site_view: { open: false, page: null } })));
  await page.waitForTimeout(500); // the page hidden before the next check counts views
  await problems_none(run);
};

describe("the screen's regressions (the real app, Prism's list)", () => {
  const run = {};
  before(() => run_start(run));
  after(() => run_stop(run));
  const slow = { timeout: 60000 };
  test("drag a chat into a folder and back out (3, 4)", () => drag_folders(run));
  test("reordered chats keep their order through a redraw (5)", () => drag_order(run));
  test("D21, D22: a hold picks chats; dragging a picked one moves them all", () => hold_pick(run));
  test("New folder's dialog: focus, label, Create inside, width (8)", () => folder_dialog(run));
  test("Quick edit's Edit opens the whole profile (9)", () => quick_edit(run));
  test("typed text and caret survive a redraw (10)", () => typed_kept(run));
  test("scrolled up, a reply doesn't move you (12)", slow, () => scroll_kept(run));
  test("Appearance's accent and scale reach the style (13)", () => look_follows(run));
  test("Quick edit: the profile's blocks as the wireframe has them", () => quick_blocks(run));
  test("Quick edit: rename in place, change the profile", () => quick_rename_change(run));
  test("the provider menu: providers with their models, the rest in the sheet", () =>
    site_menu(run));
  test("the Profile page changes profile; Plugins is plugins only", () => profile_page(run));
  test("a dragged block lands where it's dropped, every drag", () => drag_blocks(run));
  test("a message in the site view shows above the page", () => site_view_toast(run));
  test("D46: the site view's menu: page report, page code, Close this page, Close the site view", () =>
    site_view_menu(run));
  test("a plugin's commands on its block and in its closed panel on the profile", () =>
    profile_places(run));
});
