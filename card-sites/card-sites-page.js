"use strict";
// In a card site's page (D44), handed by the app like a provider's scripts (S9): on a card's page,
// an "Import to PP" button at the bottom right. A tap reads the card from inside the page and
// sends it to the app, which shows its preview. `PP` is the page's helpers, `provider` the page's
// description from the app ({ card_pages: patterns of a card page's address }).
// M3 extended FAB: 56 high, corner 16, label 14/20 medium, primary container colours.
// It never throws into the site's own code (GeckoView showed a site crash beside it): the button
// starts after the page has loaded (or after 6 s), does nothing until the body exists, and wraps
// its work and the tap in try/catch.
//
// Reading the card in the page (1.1.0): api.chub.ai answered the app 403 and the page's own
// request failed with "NetworkError" (blocked before any answer). So the page tries, in order:
//   1. the addresses the Chub page itself asked for this card (the browser's own list of
//      requests), the ones Chub's own code gets answered;
//   2. the card's picture on Chub's image host (a PNG with the card in it);
//   3. the card's public data on gateway.chub.ai, then api.chub.ai;
//   4. Chub's download on gateway.chub.ai, then api.chub.ai (a PNG, what SillyTavern asks for).
// What it gets goes to the app as { url, png } or { url, node }; if all fail, as { url, error }
// (each try and what it got). Only the page reads Chub's card (Gtex 2026-12-12).
//
// The other sites (1.2.0): the site's data and the card's picture, read here with the site
// logic of card-fetcher v1.0.77 (https://github.com/digital-foxy/card-fetcher, MIT, Copyright
// (c) 2025 digital-foxy; the full licence is in cards-sites-build.js). The page sends
// { url, site, id, data, more, pictures, png }; a picture that the page cannot get, the app gets.
//
// 1.5.0: every request goes with the page's own fetch (`page_fetch`), so the sites' API hosts
// see their own page. Before, all requests to another host failed on the phone.
//
// Card sites 1.0.0: moved out of the Character card plugin. The event is "card_site_import" and
// the page's flags are __pp_cardsites*, so the old copy in cards 2.0.3 can't clash with it.
//
// Chub fix (found with the diagnostic, 2026-12-12): Chub's App code reads localStorage
// "CHUBEVENTSOBJ" and then _M().active.length. A saved value with no `active` list (such as "{}")
// crashes Chub's page on every load ("_M().active is undefined"). So on Chub's hosts the bad
// value is removed at once, before the app renders, and once per tab more if the error screen
// still shows (then the page reloads).
const ID = "pp-card-import";
const pages = (provider.card_pages || []).map((p) => new RegExp(p));

// ---------- Chub's saved value ----------

const CHUB_HOST = /(^|\.)(chub\.ai|characterhub\.org)$/;
const CHUB_KEY = "CHUBEVENTSOBJ";
const RELOADED = "pp-cards-chub-reloaded";

// Whether Chub's saved value is good: no value, or one with an `active` list.
const chub_value_validate = () => {
  try {
    const raw = localStorage.getItem(CHUB_KEY);
    if (raw === null) return true;
    const value = JSON.parse(raw);
    return !!(value && Array.isArray(value.active));
  } catch {
    return false; // a value that cannot be read at all is bad too
  }
};

// Removes Chub's saved value when it is bad.
const chub_value_remove = () => {
  try {
    if (!chub_value_validate()) localStorage.removeItem(CHUB_KEY);
  } catch {
    // storage is not reachable: nothing to do
  }
};

// Whether Chub shows its error screen.
const chub_error_find = () => {
  const h = document.querySelector("h2");
  return !!h && /Unexpected Application Error/.test(h.textContent);
};

// Chub's error screen: remove the saved value and load the page again, once per tab.
const chub_error_resolve = () => {
  try {
    if (!chub_error_find() || sessionStorage.getItem(RELOADED)) return;
    sessionStorage.setItem(RELOADED, "1");
    localStorage.removeItem(CHUB_KEY);
    location.reload();
  } catch {
    // look again at the next turn
  }
};

// ---------- reading the card in the page ----------

const NODE_HOSTS = ["gateway.chub.ai", "api.chub.ai"];

// "creator/project" from the address of a card page, or null.
const chub_path_get = () => {
  const m = location.pathname.match(/^\/characters\/([^/?#]+)\/([^/?#]+)/);
  return m ? `${m[1]}/${m[2]}` : null;
};

const base64_read = (blob) =>
  new Promise((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result).split(",")[1] || "");
    reader.onerror = () => fail(reader.error || new Error("could not read the file"));
    reader.readAsDataURL(blob);
  });

// An address for the page report: its query keys stay, their values go (they can hold a token).
// Plain text work: on the phone, the URL object gave no keys here and the values showed.
const report_url_get = (url) => {
  const [base, query = ""] = String(url).split("#")[0].split("?");
  const keys = query.split("&").map((kv) => kv.split("=")[0]);
  return `${base}${keys.some(Boolean) ? `?${keys.filter(Boolean).join("&")}` : ""}`.slice(0, 200);
};

// The requests of the last read, each with its answer, for the page report (the newest 30).
// Kept on the page's window: the app hands this script again at each hello, and the button (from
// the first run) and the report (from the newest run) must see the same list.
const reads = (window.__pp_cardsites_reads = window.__pp_cardsites_reads || []);
const read_add = (options, url, answer) => {
  reads.push(`${(options && options.method) || "GET"} ${report_url_get(url)} -> ${answer}`);
  if (reads.length > 30) reads.shift();
};

// The page's own fetch (Firefox's `content.fetch`): the request goes as the site's own page
// sends it, with the page's origin and cookies. This script runs as a content script, and its
// plain fetch is not the page's: on the phone, every request to another host (api.chub.ai,
// api.wyvern.chat, api.eosai.chat, api.nyai.me) failed with "NetworkError" (2026-12-12).
// The options are copied into the page (`cloneInto`). Plain fetch where there is no page fetch.
const page_fetch = (url, options) => {
  const page = globalThis.content;
  if (!page || !page.fetch) return fetch(url, options);
  const own = options && globalThis.cloneInto ? globalThis.cloneInto(options, page) : options;
  return page.fetch(url, own);
};

// A request with a time limit, so a stuck request does not hold the button.
const url_fetch = async (url, options) => {
  let timer = null;
  const late = new Promise((done, fail) => {
    timer = setTimeout(() => fail(new Error("no answer in 15 s")), 15000);
  });
  try {
    const r = await Promise.race([page_fetch(url, options), late]);
    read_add(options, url, r.status);
    return r;
  } catch (error) {
    read_add(options, url, error_text_get(error));
    throw error;
  } finally {
    clearTimeout(timer);
  }
};

// An answer's JSON, read as text here, so the data belongs to this script and not to the page.
// Its keys go in the page report, to see a site's data when the site changes.
const json_read = async (r) => {
  const json = JSON.parse(await r.text());
  const first = Array.isArray(json) ? json[0] : json;
  const keys = first && typeof first === "object" ? Object.keys(first).slice(0, 25) : [];
  reads.push(`  ${Array.isArray(json) ? `list of ${json.length}, first: ` : ""}${keys.join(", ")}`);
  return json;
};

const error_text_get = (error) => String((error && error.message) || error).slice(0, 80);

// The public data (`node`, with its `definition`) in an answer's JSON.
const chub_data_get = (json) => {
  const node = (json && json.node) || json;
  if (!node || !node.definition) throw new Error("no definition in the answer");
  return node;
};

// The addresses this page itself asked for this card (the browser's list of requests): Chub's
// own code got them answered. Only the ones that name the card and look like the card's data.
const page_url_list_get = (path) => {
  try {
    const names = performance.getEntriesByType("resource").map((e) => e.name);
    const wanted = names.filter(
      (n) => n.includes(path) && /(gateway|api)\.chub\.ai/.test(n) && n.includes("/characters"),
    );
    return [...new Set(wanted)];
  } catch {
    return [];
  }
};

// The tries, in order: each gives { png } or { node } or throws.
const source_list_build = (path) => {
  const json_node = async (url) => {
    const r = await url_fetch(url);
    if (!r.ok) throw new Error(`answered ${r.status}`);
    return { node: chub_data_get(await json_read(r)) };
  };
  const png_get = async (url, options) => {
    const r = await url_fetch(url, options);
    if (!r.ok) throw new Error(`answered ${r.status}`);
    return { png: await base64_read(await r.blob()) };
  };
  const seen = page_url_list_get(path).map((url) => [
    `seen ${new URL(url).host}`,
    () => json_node(url),
  ]);
  const download = NODE_HOSTS.map((host) => [
    `download ${host}`,
    () =>
      png_get(`https://${host}/api/characters/download`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ format: "tavern", fullPath: path, version: "main" }),
      }),
  ]);
  const node = NODE_HOSTS.map((host) => [
    `data ${host}`,
    () => json_node(`https://${host}/api/characters/${path}?full=true`),
  ]);
  const picture = [
    ["picture", () => png_get(`https://avatars.charhub.io/avatars/${path}/chara_card_v2.png`)],
  ];
  return [...seen, ...picture, ...node, ...download];
};

// What to send the app: { url, png } or { url, node } or { url, error } for Chub, and the
// site's own read for the other sites.
const card_read = async () => {
  const url = location.href;
  reads.length = 0;
  if (provider.site && provider.site !== "chub") return site_card_read(url, provider.site);
  const path = chub_path_get();
  if (!path) return { url, error: "not a card page" };
  const problems = [];
  for (const [label, run] of source_list_build(path)) {
    try {
      return { url, ...(await run()) };
    } catch (error) {
      problems.push(`${label}: ${error_text_get(error)}`);
    }
  }
  return { url, error: problems.join("; ") };
};

// ---------- the other card sites (card-fetcher's site logic) ----------

const json_get = async (url, options) => {
  const r = await url_fetch(url, options);
  if (!r.ok) throw new Error(`answered ${r.status}`);
  return json_read(r);
};

const png_get = async (url) => {
  const r = await url_fetch(url);
  if (!r.ok) throw new Error(`answered ${r.status}`);
  return base64_read(await r.blob());
};

// One part of an address with its own escapes once (Character Tavern's names have spaces).
const part_encode = (part) => {
  try {
    return encodeURIComponent(decodeURIComponent(part));
  } catch {
    return encodeURIComponent(part);
  }
};

// SvelteKit's page data (`__data.json`, "devalue" format): a flat list where index 0 is the root
// and each object or list names its values by their index. Negative indexes are special values
// (undefined, NaN, Infinity); a list that starts with a type name ("Date", "Map") is kept as null,
// a Date as its text, a Promise as its value from a later line (`later`, page_data_parse).
const page_data_read = (values, later = new Map()) => {
  const seen = new Map();
  const get = (i) => {
    if (typeof i !== "number" || i < 0) return undefined;
    if (seen.has(i)) return seen.get(i);
    const v = values[i];
    if (v === null || typeof v !== "object") return v;
    if (Array.isArray(v) && v[0] === "Promise") {
      const data = later.get(get(v[1]));
      return Array.isArray(data) ? page_data_read(data, later) : null;
    }
    if (Array.isArray(v) && typeof v[0] === "string") return v[0] === "Date" ? v[1] : null;
    const out = Array.isArray(v) ? [] : {};
    seen.set(i, out);
    for (const [k, x] of Object.entries(v)) out[k] = get(x);
    return out;
  };
  return get(0);
};

// The first object in a tree that passes `test` (depth-limited: devalue data can loop).
const data_find = (node, test, depth = 0) => {
  if (!node || typeof node !== "object" || depth > 12) return null;
  if (!Array.isArray(node) && test(node)) return node;
  for (const value of Object.values(node)) {
    const found = data_find(value, test, depth + 1);
    if (found) return found;
  }
  return null;
};

// SvelteKit's page data comes as JSON lines (Gtex's report, 2026-12-12: "unexpected
// non-whitespace character after JSON data at line 2"): the first line has the nodes, each later
// line the value of a promise in them ({ type: "chunk", id, data }).
const page_data_parse = (text) => {
  const lines = text
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line));
  const later = new Map(lines.filter((l) => l.type === "chunk").map((l) => [l.id, l.data]));
  reads.push(`  page data: ${lines.length} lines, ${later.size} later values`);
  return { nodes: (lines.find((l) => l.nodes) || {}).nodes || [], later };
};

// Character Tavern's card from its own page data (2026-12-12: its /api/character/ answered 404;
// the site's own page asks for /character/<path>/__data.json). The report lists the keys the
// data has, to see the site's names when it changes them.
const tavern_data_get = async (path) => {
  const url = `https://character-tavern.com/character/${path}/__data.json?x-sveltekit-invalidated=001`;
  const r = await url_fetch(url);
  if (!r.ok) throw new Error(`answered ${r.status}`);
  const { nodes, later } = page_data_parse(await r.text());
  const read = nodes.map((n) => (n && n.data ? page_data_read(n.data, later) : null));
  const card = (o) => "definition_character_description" in o || "inChatName" in o;
  const data = data_find(read, card);
  const keys = (o) =>
    Object.keys(o || {})
      .slice(0, 40)
      .join(", ");
  reads.push(`  ${data ? `card keys: ${keys(data)}` : `node keys: ${read.map(keys).join(" | ")}`}`);
  if (!data) throw new Error("no card in the page data");
  return data;
};

// Addresses of pictures in a card's data (any field: each site names it its own way).
const data_picture_list_get = (data) =>
  Object.values(data || {}).filter(
    (v) => typeof v === "string" && /^https?:\/\/[^\s"]+\.(?:png|webp|jpe?g)(?:[?#]|$)/i.test(v),
  );

// The pictures this page shows whose address names the card (its last part).
const page_picture_list_get = (id) => {
  const name = part_encode(String(id).split("/").pop()).toLowerCase();
  return [...document.images]
    .map((img) => img.currentSrc || img.src)
    .filter((src) => src && src.toLowerCase().includes(name));
};

// The addresses this page loaded (the browser's list of requests).
const url_list_get = () => {
  try {
    return performance.getEntriesByType("resource").map((e) => e.name);
  } catch {
    return [];
  }
};

// AI Character Cards: the fields of the card's version that the page itself asked for, else the
// first version named in the card's data.
const aicc_fields_url_get = async (id) => {
  const api = `https://api.aicharactercards.com/api/cards/${id}`;
  const seen = url_list_get().find((u) => u.startsWith(`${api}/versions/`));
  if (seen) return seen.replace(/\/fields.*$/, "/fields");
  const text = JSON.stringify(await json_get(api));
  const m =
    text.match(/"versions":\[\{"id":(\d+)/) ||
    text.match(/"(?:current|latest)?_?version_?id":(\d+)/i);
  if (!m) throw new Error("no version in the card's data");
  return `${api}/versions/${m[1]}/fields`;
};

// Fields as one object: a list of { key or name or field, value or content } becomes keys.
const field_data_get = (json) => {
  const body =
    json && !Array.isArray(json) && (json.fields || json.data) ? json.fields || json.data : json;
  if (!Array.isArray(body)) return body || {};
  const name = (f) => f.key || f.name || f.field || f.slug;
  const value = (f) => f.value ?? f.content ?? f.text ?? "";
  return Object.fromEntries(body.filter((f) => f && name(f)).map((f) => [name(f), value(f)]));
};

// Each site's data for a card id: { data, more, pictures } (the addresses of the card picture).
const SITE_READS = {
  // The card picture holds the whole card; the page data adds what the site shows. A failed data
  // read does not stop the picture (`note` says what failed).
  "character-tavern": async (id) => {
    const path = id.split("/").map(part_encode).join("/");
    const picture = `https://cards.character-tavern.com/${path}.png?action=download`;
    let note = "";
    const data = await tavern_data_get(path).catch((error) => {
      note = `page data: ${error_text_get(error)}`;
      return {};
    });
    // The download address answered 404 on 2026-12-12: then a picture in the data or on the page.
    const pictures = [picture, ...data_picture_list_get(data), ...page_picture_list_get(id)];
    return { data, more: {}, pictures: [...new Set(pictures)], note };
  },
  wyvern: async (id) => {
    const data = await json_get(`https://api.wyvern.chat/characters/${id}`);
    return { data, pictures: [data.avatar] };
  },
  pephop: async (id) => {
    const data = await json_get(`https://api.eosai.chat/characters/${id}`);
    const bucket = "https://sp.eosai.chat//storage/v1/object/public/bot-avatars";
    return { data, pictures: [data.avatar && `${bucket}/${data.avatar}`] };
  },
  // The post's number: the last word after "_", as letters in base 26 (a = 1).
  nyaime: async (id) => {
    const post = [...id.split("_").pop()].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 96, 0);
    const headers = { RequestType: "PstGetPostPage", IsGuest: "1" };
    const body = JSON.stringify({ PostID: post });
    const data = (await json_get("https://api.nyai.me/", { method: "POST", headers, body })).Post;
    return { data: data || {}, pictures: [data && data.ImageURL] };
  },
  // AI Character Cards moved to /cards/<number> (2026-12-12). Its page asks the API for a
  // version's fields; the "Download for SillyTavern" link, when it has an address, is the card.
  aicc: async (id) => {
    const data = field_data_get(await json_get(await aicc_fields_url_get(id)));
    const link = [...document.querySelectorAll("a[href]")].find((a) =>
      /sillytavern/i.test(a.textContent),
    );
    return { data, pictures: [link && link.href] };
  },
};

// A site's card (not Chub): its data, then the first card picture that loads, as base64.
const site_card_read = async (url, site) => {
  const m = pages.map((p) => url.match(p)).find(Boolean);
  if (!m || !SITE_READS[site]) return { url, site, error: "not a card page" };
  const id = m[1];
  try {
    const found = await SITE_READS[site](id);
    for (const picture of found.pictures.filter(Boolean)) {
      const png = await png_get(picture).catch(() => "");
      if (png) return { url, site, id, ...found, png };
    }
    return { url, site, id, ...found };
  } catch (error) {
    return { url, site, id, error: error_text_get(error) };
  }
};

// ---------- the page report ----------

// The site's own requests (fetch and XHR) to its hosts: how the site's code reads its cards.
const site_url_list_get = () => {
  try {
    const list = performance
      .getEntriesByType("resource")
      .filter((e) => /fetch|xmlhttprequest/.test(e.initiatorType))
      .map((e) => report_url_get(e.name));
    return [...new Set(list)].slice(-40);
  } catch {
    return [];
  }
};

// The page report (the site view's menu, Gtex 2026-12-12): the page, the last read's requests
// with their answers, and the site's own requests. "Page fetch" tells if the requests go with the
// page's own fetch (`content.fetch`, Firefox). With `whole`: the page's own HTML (the site view's
// "Save page code", Gtex 2026-12-12).
const site_report_build = (data) => {
  if (data && data.whole) return { url: location.href, report: document.documentElement.outerHTML };
  const own = !!(globalThis.content && globalThis.content.fetch);
  const lines = [
    `Site: ${provider.site || "chub"}`,
    `Card page: ${pages.some((p) => p.test(location.href)) ? "yes" : "no"}`,
    `Page fetch: ${own ? "yes" : "no"}`,
    "",
    "== the requests of the last read ==",
    ...(reads.length ? reads : ["(no read yet: tap Import to PP first)"]),
    "",
    "== the site's own requests (fetch and XHR) ==",
    ...site_url_list_get(),
  ];
  return { url: location.href, report: lines.join("\n") };
};

// ---------- the Import to PP button ----------

const button_build = () => {
  const b = document.createElement("button");
  b.id = ID;
  b.type = "button";
  b.textContent = "Import to PP";
  const look =
    "position:fixed;right:16px;bottom:16px;z-index:2147483647;height:56px;min-width:80px;";
  const text = "padding:0 20px;border:0;border-radius:16px;font:500 14px/20px sans-serif;";
  const colour = "background:#d0bcff;color:#21005d;box-shadow:0 3px 6px rgba(0,0,0,.3);";
  b.style.cssText = look + text + colour;
  b.addEventListener("click", async () => {
    if (b.disabled) return;
    b.disabled = true;
    b.textContent = "Reading…";
    try {
      PP.event_send("card_site_import", await card_read());
    } catch {
      // the app can't be reached from this page right now
    }
    b.disabled = false;
    b.textContent = "Import to PP";
  });
  return b;
};

// The button shows on a card's page only; single-page sites change the address without a load.
const button_set = () => {
  try {
    if (!document.body) return;
    const on = pages.some((p) => p.test(location.href));
    const shown = document.getElementById(ID);
    if (on && !shown) document.body.appendChild(button_build());
    if (!on && shown) shown.remove();
  } catch {
    // the page is not ready or changed under us: look again at the next turn
  }
};

const start = () => {
  if (window.__pp_cardsites_started) return;
  window.__pp_cardsites_started = true;
  setInterval(button_set, 1000);
  button_set();
};

if (!window.__pp_cardsites) {
  window.__pp_cardsites = true;
  const chub = CHUB_HOST.test(location.hostname);
  if (chub) {
    chub_value_remove();
    setInterval(chub_error_resolve, 1000);
  }
  if (document.readyState === "complete") start();
  else {
    window.addEventListener("load", start, { once: true });
    setTimeout(start, 6000); // a page that never reports "load"
  }
}
return { site_report_build };
