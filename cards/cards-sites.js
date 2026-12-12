"use strict";
// Card sites (D44): a card site opens in the app's site view, and its card pages get an "Import
// to PP" button (card-sites-page.js, handed to the page like a provider's scripts, S9). A tap
// sends the page's address here; the card is read as from a link, then the preview shows.
// Sites with no login first. NOT TESTED on a phone: the cloud can't reach the sites.

const SITES = [
  {
    id: "chub",
    name: "Chub",
    host: "chub.ai",
    url: "https://chub.ai/characters",
    card_pages: ["^https?://(www\\.)?(chub\\.ai|characterhub\\.org)/characters/[^/?#]+/[^/?#]+"],
  },
];

const card_site_list = () => SITES;

// The site's page in the site view: a page of the app's pool, its scripts this plugin's.
const card_site_open = async (state, item) => {
  const site = SITES.find((s) => s.id === item.ID);
  const scripts = [PP.content_read("cards", "card-sites-page.js")];
  const def = { id: "cards", name: site.name, url: site.url, card_pages: site.card_pages, scripts };
  const page = await PP.page_add(def, site.url).catch((error) =>
    PP.toast(`${site.name}: ${error.message}`, true),
  );
  if (page === undefined) return;
  if (!page)
    return PP.toast("That is the most pages at once. Close a page in the site view.", true);
  PP.ui_set(() => ({ site_view: { open: true, page: page.id }, sheets: [], drawer: false }));
};

const card_sites_open = () => PP.sheet_open("Card sites");

// "Import to PP" on a card page: the card from its address, then the preview over the site view.
const card_page_import = async ({ url }) => {
  try {
    PP.ui_set(() => ({ site_view: { open: false, page: null } }));
    PP.card_preview_open([await PP.card_link_read(url)]);
  } catch (error) {
    PP.toast(`The card page: ${error.message}`, true);
  }
};

PP.plugin_set({
  functions: { card_site_list },
  events: { card_page_import },
  screen: { functions: { card_site_open, card_sites_open } },
});
