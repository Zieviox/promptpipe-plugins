"use strict";
// Card sites (D44): a card site opens in the app's site view, and its card pages get an "Import
// to PP" button (card-sites-page.js, handed to the page like a provider's scripts, S9). A tap
// makes the page read the card itself and send it here: the card's PNG, or its public data. If
// the page could not read it, the app tries the same addresses itself (with Chub's Origin and
// Referer). Then the preview shows.
// Moved out of the Character card plugin (cards 2.0.3). The card itself is read and previewed by
// that plugin's shared functions (PP.card_bytes_read, card_node_read, card_preview_open).
// See CHANGELOG.md for what changed.
// The other sites (Character Tavern, WyvernChat, PepHop, NyaiMe, AI Character Cards) send the
// site's data and the card's picture; cards-sites-build.js makes the card (card-fetcher's site
// logic, MIT). Sites with no login first. NOT TESTED on a phone: the cloud can't reach the sites.

const ID = "card-sites";

// Chub's hosts for a card's public data, in the order tried, and its card picture address.
const NODE_HOSTS = ["gateway.chub.ai", "api.chub.ai"];
const picture_url_get = (path) => `https://avatars.charhub.io/avatars/${path}/chara_card_v2.png`;

// The screen's data (card-sites.layout): the sites, under this plugin's own name.
const screen_get = () => ({
  CARDSITES: { LIST: PP.card_site_list().map((s) => ({ ID: s.id, NAME: s.name, SUB: s.host })) },
});

// Whether the Character card plugin is there: its functions do the reading and the preview.
const card_plugin_verify = () => {
  const ready =
    PP.card_bytes_read && PP.card_node_read && PP.card_picture_create && PP.card_preview_open;
  if (!ready)
    PP.toast(
      "Card sites needs the Character card plugin (2.2.0 or newer). Install it first.",
      true,
    );
  return !!ready;
};

// The site's page in the site view: a page of the app's pool, its scripts this plugin's.
const card_site_open = async (state, item) => {
  if (!card_plugin_verify()) return;
  const site = PP.card_site_list().find((s) => s.id === item.ID);
  const scripts = [PP.content_read(ID, "card-sites-page.js")];
  const { name, url, card_pages } = site;
  const def = { id: ID, name, url, card_pages, site: site.id, scripts };
  const page = await PP.page_add(def, site.url).catch((error) =>
    PP.toast(`${site.name}: ${error.message}`, true),
  );
  if (page === undefined) return;
  if (!page)
    return PP.toast("That is the most pages at once. Close a page in the site view.", true);
  PP.ui_set(() => ({ site_view: { open: true, page: page.id }, sheets: [], drawer: false }));
};

const card_sites_open = () => PP.sheet_open("Card sites");

// "creator/project" from a card page's address, or null.
const path_get = (url) => {
  const m = String(url).match(/\/characters\/([^/?#]+)\/([^/?#]+)/);
  return m ? `${m[1]}/${m[2]}` : null;
};

// Chub's public data (`node`, with its `definition`) from the bytes of an answer.
const chub_data_parse = (bytes) => {
  const json = JSON.parse(new TextDecoder().decode(bytes));
  const node = json.node || json;
  if (!node || !node.definition) throw new Error("no definition in the answer");
  return node;
};

const error_text_get = (error) => String((error && error.message) || error).slice(0, 80);

// The card from what the page sent: `png` (the card's PNG, base64) or `node` (Chub's public
// data). Gives null when the page sent neither or they were no use.
const page_card_read = async (data, project) => {
  if (data.png) {
    try {
      return await PP.card_bytes_read(PP.base64_decode(data.png), `${project}.png`);
    } catch {
      // the PNG had no card in it: try the public data
    }
  }
  if (data.node) {
    try {
      return PP.card_node_read(data.node, project);
    } catch {
      // no usable data in it either
    }
  }
  return null;
};

// One address, asked by the app with the headers of Chub's own page.
const app_get = async (url) => {
  const r = await PP.call_send("http_fetch", {
    url,
    method: "GET",
    headers: {
      Accept: "application/json, image/*, */*",
      Origin: "https://chub.ai",
      Referer: "https://chub.ai/",
    },
    encoding: "base64",
  });
  if (!r || r.status >= 400) throw new Error(`answered ${r ? r.status : "nothing"}`);
  return PP.base64_decode(r.body);
};

// The app's own tries: the card picture, then the public data from each host. Pushes what went
// wrong to `problems`; gives the card or null.
const app_card_read = async (path, project, problems) => {
  const tries = [
    [
      "picture",
      async () => PP.card_bytes_read(await app_get(picture_url_get(path)), `${project}.png`),
    ],
    ...NODE_HOSTS.map((host) => [
      host,
      async () =>
        PP.card_node_read(
          chub_data_parse(await app_get(`https://${host}/api/characters/${path}?full=true`)),
          project,
        ),
    ]),
  ];
  for (const [label, run] of tries) {
    try {
      return await run();
    } catch (error) {
      problems.push(`${label}: ${error_text_get(error)}`);
    }
  }
  return null;
};

// "Import to PP" on a card page: the card from the page, else from the app's own tries, then the
// preview over the site view.
const card_site_import = async (data) => {
  if (!card_plugin_verify()) return;
  try {
    PP.ui_set(() => ({ site_view: { open: false, page: null } }));
    if (data.site && data.site !== "chub")
      return PP.card_preview_open([await PP.card_site_build(data)]);
    const path = path_get(data.url);
    if (!path) throw new Error("this is not a card page");
    const project = path.split("/")[1];
    const found = await page_card_read(data, project);
    if (found) return PP.card_preview_open([found]);
    const problems = [];
    const own = await app_card_read(path, project, problems);
    if (own) return PP.card_preview_open([own]);
    const page = data.error ? ` Page: ${data.error}.` : "";
    throw new Error(`could not read the card.${page} App: ${problems.join("; ")}.`);
  } catch (error) {
    PP.toast(`The card page: ${error.message}`, true);
  }
};

PP.plugin_set({
  events: { card_site_import },
  screen: { data: screen_get, functions: { card_site_open, card_sites_open } },
  commands: [
    {
      id: "card_sites_find",
      label: "Find cards on a site",
      place: "Profile",
      key: "",
      run: card_sites_open,
    },
  ],
});
