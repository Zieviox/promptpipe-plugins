"use strict";
// Card sites' page script in Chromium, on stand-in card pages (every request answered here, no
// network): a tap on Import to PP reads the site's data and card picture the way card-fetcher
// does, and sends it to the app. The real sites are not reached. Run: node --test <this file>
const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const CODE = fs.readFileSync(
  path.join(__dirname, "..", "card-sites", "card-sites-page.js"),
  "utf8",
);
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
};
const PNG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0, 73, 69, 78, 68, 0, 0, 0, 0]);
const run = {};

// The stand-in web: `answers` maps an address to { json } or { png } (anything else is 404);
// each request is kept, with its method and body.
const web_set = async (page, answers) => {
  run.requests = [];
  await page.route("**/*", (route) => {
    const r = route.request();
    if (r.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    run.requests.push({
      url: r.url(),
      method: r.method(),
      body: r.postData(),
      headers: r.headers(),
    });
    const answer = answers[r.url()];
    if (r.resourceType() === "document")
      return route.fulfill({ body: "<html><body></body></html>" });
    if (!answer) return route.fulfill({ status: 404, headers: CORS, body: "" });
    if (answer.png) return route.fulfill({ headers: CORS, contentType: "image/png", body: PNG });
    return route.fulfill({
      headers: CORS,
      contentType: "application/json",
      body: answer.text ?? JSON.stringify(answer.json),
    });
  });
};

// Opens the card page, starts the script as the app hands it over, taps the button. The page
// report after it goes in `run.report`.
const card_import = async (url, site, card_pages, answers) => {
  const page = await run.browser.newPage();
  await web_set(page, answers);
  await page.goto(url);
  await page.evaluate(
    ([code, provider]) => {
      window.__sent = [];
      window.__own = 0;
      // Firefox's page fetch (`content.fetch`), as a content script sees it on the phone.
      window.content = { fetch: (...a) => (window.__own++, fetch(...a)) };
      const PP = { event_send: (name, data) => window.__sent.push({ name, data }) };
      window.__stages = new Function("PP", "provider", code)(PP, provider);
    },
    [CODE, { site, card_pages }],
  );
  await page.click("#pp-card-import");
  await page.waitForFunction(() => window.__sent.length, null, { timeout: 20000 });
  const sent = await page.evaluate(() => window.__sent[0]);
  run.report = await page.evaluate(() => window.__stages.site_report_build());
  run.own = await page.evaluate(() => window.__own);
  await page.close();
  return sent;
};

describe("Card sites' page script on stand-in card pages", () => {
  before(async () => {
    run.browser = await chromium.launch();
  });
  after(() => run.browser.close());

  test("NyaiMe: the post's number in the request, then the post's picture", async () => {
    const answers = {
      "https://api.nyai.me/": {
        json: { Post: { Title: "Aru", ImageURL: "https://i.nyai.me/a.png" } },
      },
      "https://i.nyai.me/a.png": { png: true },
    };
    const pages = ["^https?://(?:www\\.)?nyai\\.me/ai/bots/([^/?#]+)"];
    const sent = await card_import("https://nyai.me/ai/bots/Test_aru", "nyaime", pages, answers);
    const post = run.requests.find((r) => r.url === "https://api.nyai.me/");
    assert.equal(post.method, "POST");
    assert.deepEqual(JSON.parse(post.body), { PostID: 1165 }, "a=1, r=18, u=21 in base 26");
    assert.equal(post.headers.requesttype, "PstGetPostPage");
    assert.equal(sent.name, "card_site_import");
    assert.equal(sent.data.site, "nyaime");
    assert.equal(sent.data.id, "Test_aru");
    assert.equal(sent.data.data.Title, "Aru");
    assert.equal(Buffer.from(sent.data.png, "base64").subarray(0, 4).toString("hex"), "89504e47");
    assert.equal(run.own, 2, "both requests went with the page's own fetch");
  });

  // Character Tavern's own page data (SvelteKit's __data.json, devalue format), 2026-12-12.
  test("Character Tavern: the card in the page data, a name with a space, its picture", async () => {
    const devalue = [
      { card: 1 },
      { inChatName: 2, definition_character_description: 3 },
      "Kai",
      "A cook.",
    ];
    const answers = {
      "https://character-tavern.com/character/ann/Kai%20V4/__data.json?x-sveltekit-invalidated=001":
        {
          json: { type: "data", nodes: [null, { type: "data", data: devalue }] },
        },
      "https://cards.character-tavern.com/ann/Kai%20V4.png?action=download": { png: true },
    };
    const pages = ["^https?://(?:www\\.)?character-tavern\\.com/character/([^/?#]+/[^/?#]+)"];
    const url = "https://character-tavern.com/character/ann/Kai%20V4";
    const sent = await card_import(url, "character-tavern", pages, answers);
    assert.deepEqual(sent.data.data, {
      inChatName: "Kai",
      definition_character_description: "A cook.",
    });
    assert.ok(sent.data.png, "the card picture");
    assert.equal(sent.data.note, "");
  });

  // Gtex's report (2026-12-12 17:06): the page data came as JSON lines (a promise's value on its
  // own line), and the download address answered 404.
  test("Character Tavern: page data as JSON lines, the picture from the data", async () => {
    const nodes = [{ card: 1 }, ["Promise", 2], 1];
    const later = [
      { inChatName: 1, definition_character_description: 2, image: 3 },
      "Vivian",
      "A host.",
      "https://cdn.character-tavern.com/ann/vivian-full.png",
    ];
    const text = [
      JSON.stringify({ type: "data", nodes: [null, { type: "data", data: nodes }] }),
      JSON.stringify({ type: "chunk", id: 1, data: later }),
      "",
    ].join("\n");
    const answers = {
      "https://character-tavern.com/character/ann/vivian/__data.json?x-sveltekit-invalidated=001": {
        text,
      },
      "https://cdn.character-tavern.com/ann/vivian-full.png": { png: true },
    };
    const pages = ["^https?://(?:www\\.)?character-tavern\\.com/character/([^/?#]+/[^/?#]+)"];
    const url = "https://character-tavern.com/character/ann/vivian";
    const sent = await card_import(url, "character-tavern", pages, answers);
    assert.equal(sent.data.data.inChatName, "Vivian");
    assert.equal(sent.data.data.definition_character_description, "A host.");
    assert.ok(sent.data.png, "the picture named in the data");
    assert.equal(sent.data.note, "");
  });

  test("Character Tavern: a failed page data read still reads the picture", async () => {
    const answers = {
      "https://cards.character-tavern.com/ann/Kai.png?action=download": { png: true },
    };
    const pages = ["^https?://(?:www\\.)?character-tavern\\.com/character/([^/?#]+/[^/?#]+)"];
    const sent = await card_import(
      "https://character-tavern.com/character/ann/Kai",
      "character-tavern",
      pages,
      answers,
    );
    assert.ok(sent.data.png, "the card picture");
    assert.equal(sent.data.note, "page data: answered 404");
  });

  test("AI Character Cards: the version's fields from the card's data", async () => {
    const api = "https://api.aicharactercards.com/api/cards/4575";
    const answers = {
      [api]: { json: { id: 4575, versions: [{ id: 5388 }] } },
      [`${api}/versions/5388/fields`]: { json: [{ key: "name", value: "Nora" }] },
    };
    const pages = ["^https?://(?:www\\.)?aicharactercards\\.com/cards/(\\d+)"];
    const sent = await card_import(
      "https://aicharactercards.com/cards/4575",
      "aicc",
      pages,
      answers,
    );
    assert.deepEqual(sent.data.data, { name: "Nora" });
  });

  test("WyvernChat: a picture the page cannot get goes to the app as an address", async () => {
    const answers = {
      "https://api.wyvern.chat/characters/_abc": {
        json: { avatar: "https://img.wyvern.chat/x.png" },
      },
    };
    const pages = ["^https?://(?:[a-z0-9-]+\\.)?wyvern\\.chat/characters/([^/?#]+)"];
    const sent = await card_import(
      "https://app.wyvern.chat/characters/_abc",
      "wyvern",
      pages,
      answers,
    );
    assert.equal(sent.data.png, undefined);
    assert.deepEqual(sent.data.pictures, ["https://img.wyvern.chat/x.png"]);
  });

  test("a site that does not answer: the page sends what went wrong", async () => {
    const pages = ["^https?://(?:www\\.)?pephop\\.ai/characters/([0-9a-fA-F-]{36})"];
    const url =
      "https://pephop.ai/characters/75882045-96ef-41eb-bb23-ca1a3fe67aee_character-jessie";
    const sent = await card_import(url, "pephop", pages, {});
    assert.equal(sent.data.id, "75882045-96ef-41eb-bb23-ca1a3fe67aee");
    assert.match(sent.data.error, /answered 404/);
  });

  test("the page report: each request of the last read with its answer (Gtex 2026-12-12)", () => {
    assert.equal(run.report.url.split("/")[2], "pephop.ai");
    const lines = run.report.report.split("\n");
    assert.ok(lines.includes("Site: pephop"));
    assert.ok(lines.includes("Card page: yes"));
    assert.ok(lines.includes("Page fetch: yes"));
    const want =
      "GET https://api.eosai.chat/characters/75882045-96ef-41eb-bb23-ca1a3fe67aee -> 404";
    assert.ok(lines.includes(want), run.report.report);
  });
});
