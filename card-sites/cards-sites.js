"use strict";
// Card sites (D44): a card site opens in the app's site view, and its card pages get an "Import
// to PP" button (card-sites-page.js, handed to the page like a provider's scripts, S9). A tap
// makes the page read the card itself and send it here: the card's PNG, or its public data. Then
// the preview shows. Only the page reads Chub's card (Gtex 2026-12-12: the app does not try again
// with Chub's Origin and Referer, as that goes against "no bot-protection bypass").
// Moved out of the Character card plugin (cards 2.0.3). The card itself is read and previewed by
// that plugin's shared functions (PP.card_bytes_read, card_node_read, card_preview_open).
// See CHANGELOG.md for what changed.
// The other sites (Character Tavern, WyvernChat, PepHop, NyaiMe, AI Character Cards) send the
// site's data and the card's picture; cards-sites-build.js makes the card (card-fetcher's site
// logic, MIT). Sites with no login first. NOT TESTED on a phone: the cloud can't reach the sites.

const ID = "card-sites";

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

// "Find cards on a site" (Find, the plugin's page): the Library, where the sites are listed.
const card_sites_open = () => PP.sheet_open("prompts");

// "creator/project" from a card page's address, or null.
const path_get = (url) => {
  const m = String(url).match(/\/characters\/([^/?#]+)\/([^/?#]+)/);
  return m ? `${m[1]}/${m[2]}` : null;
};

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

// "Import to PP" on a card page: the card from what the page sent, then the preview over the site
// view. If the page could not read it, the message says what each of the page's tries got.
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
    const page = data.error ? ` Page: ${data.error}.` : "";
    throw new Error(`could not read the card.${page}`);
  } catch (error) {
    PP.toast(`The card page: ${error.message}`, true);
  }
};

PP.plugin_set({
  events: { card_site_import },
  screen: { data: screen_get, functions: { card_site_open } },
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
