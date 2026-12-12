# Card sites: changelog

To diff against the old code: compare `cards-sites.js` and `card-sites-page.js` here with the same
files in Character card 2.0.3 (they kept their names), or with 1.0.0 of this plugin.

## 1.7.0 (2026-12-12)

From Gtex's page report (17:06):
- Character Tavern: the page data comes as JSON lines (the first line has the nodes, each later
  line the value of a promise in them). It is read line by line, and a promise takes its value
  from its line. The report lists the card's keys (or the nodes' keys when no card is found).
- Character Tavern: the download address answered 404. Then a picture address in the card's data,
  then a picture on the page whose address names the card, is tried.
- The page report call takes `whole`: then it gives the page's own HTML (the site view's "Save
  page code").
- A card picture with no card in it that can't be made says why (`picture_error`; the preview
  shows it).

## 1.6.0 (2026-12-12)

From Gtex's page reports:
- Character Tavern: its `/api/character/` answered 404. The card's data now comes from the
  site's own page data (`/character/<path>/__data.json`, SvelteKit's "devalue" format). A failed
  data read no longer stops the card picture; the message gives the page's note.
- AI Character Cards: card pages moved to `/cards/<number>`. The fields come from
  `api.aicharactercards.com/api/cards/<number>/versions/<version>/fields` (the version from the
  page's own requests, else from the card's data); the "Download for SillyTavern" link is tried
  as the card picture. The field names are not known yet: each card field takes the first name
  found (V2 names first).
- The page report lists the keys of each JSON answer, and removes query values with plain text
  work (the URL object showed the values on the phone).
- The list of requests is kept on the page's window, so the report sees the button's requests
  after the app hands the script again.

## 1.5.0 (2026-12-12)

- Every request of the page goes with the page's own fetch (Firefox's `content.fetch`), with the
  page's origin and cookies. On the phone, all requests to another host failed with
  "NetworkError" (Chub, WyvernChat, PepHop, NyaiMe): the script runs as a content script, and
  its plain fetch is not the page's. Answers are read as text, so the data belongs to the script.
- A request with no answer stops after 15 s with "no answer in 15 s".

## 1.4.0 (2026-12-12)

- The page report (the site view's ⋮ menu › Copy page report) works on card site pages. It
  gives the page's address, the site, whether the address is a card page, each request of the
  last read with its answer, and the site's own requests (fetch and XHR). Query values are
  removed from the addresses (they can hold a token). "Page fetch" tells if the browser gives
  this script the page's own fetch.

## 1.3.0 (2026-12-12)

- The sites are lines in the Library's Card sites section (Gtex: "sites should be on the same
  page, not new one"). The "Card sites" sheet is gone. "Find cards on a site" opens the Library.

## 1.2.1 (2026-12-12)

- Only the page reads Chub's card (Gtex's choice). Removed from `cards-sites.js`: the app's own
  tries with Chub's Origin and Referer (`app_card_read`, `app_get`, `picture_url_get`,
  `chub_data_parse`, `NODE_HOSTS`, `error_text_get`). They went against the rule "no
  bot-protection bypass". When the page could not read the card, the message gives the page's
  tries only.

## 1.2.0 (2026-12-12)

New sites, with the site logic of card-fetcher v1.0.77 (MIT, Copyright (c) 2025 digital-foxy):
Character Tavern, WyvernChat, PepHop, NyaiMe and AI Character Cards (sites with no login).
- `cards-sites-build.js` (new): the site list (`card_site_list`, moved from `cards-sites.js`),
  each site's field map, and `card_site_build`, which makes the card from what the page sent.
  The card in the picture comes first; a site field that is not blank replaces it (card-fetcher's
  SetIf). WyvernChat's lorebooks and lexicon become one lorebook; its character note becomes a
  depth prompt. The full MIT licence of card-fetcher is at the top of this file.
- `card-sites-page.js`: `SITE_READS` reads each site's data in the page, then `site_card_read`
  gets the first card picture that loads. It sends { url, site, id, data, more, pictures, png }.
- `cards-sites.js`: the page's `def` has `site`; `card_site_import` sends a site's payload to
  `card_site_build`. If the page could not get the picture, the app gets it (an ordinary request).
- Chub's card page pattern has one group now (the card's id), like the other sites.
- Needs Character card 2.2.0 (`card_picture_create`).

## 1.1.1 (2026-12-12)

Merged into the plugins repository by Spec Ops. Only names and the format changed (the names
follow design/3-terms.md); the code does the same.
- `cards-sites.js`: `avatar_url_get` is `picture_url_get`, `cards_ready` is `card_plugin_verify`,
  `node_parse` is `chub_data_parse`, `short_get` is `error_text_get`.
- `card-sites-page.js`: `card_collect` is `card_read`, `tries_build` is `source_list_build`,
  `fetch_timed` is `url_fetch`, `blob_base64_get` is `base64_read`, `node_find` is
  `chub_data_get`, `seen_urls_get` is `page_url_list_get`, `short_get` is `error_text_get`,
  `chub_heal` is `chub_value_remove`, `chub_crashed` is `chub_error_find`, `chub_watch` is
  `chub_error_resolve`. `chub_value_bad` is `chub_value_validate`, which now gives true when the
  value is good.
- The Character card plugin's `card_node_read` now reads Chub's field names (2.1.1).
- plugin.json: `"order": 60`, so this plugin loads after the Character card plugin (50) and its
  Library section comes after Characters and Lorebooks, also when both are built in.

## 1.1.0 (2026-12-12)

Why: with 1.0.0 the app got 403 from api.chub.ai and the page's own requests failed with
"NetworkError" (blocked before any answer), so no card came in.

`card-sites-page.js`:
- `card_collect` now runs a list of tries (`tries_build`) and uses the first that works:
  the addresses the page itself asked for this card (`performance.getEntriesByType("resource")`),
  the card's picture on avatars.charhub.io (`chara_card_v2.png`), the public data on
  gateway.chub.ai then api.chub.ai, then the download POST on gateway.chub.ai then api.chub.ai.
- Each try has a 15 s limit (`fetch_timed`) and a label; when all fail the error lists each one
  ("label: what it got").
- Removed: `chub_png_get` and `chub_node_get` (replaced by the tries).
- Added `NODE_HOSTS`, `short_get`, `node_find`, `seen_urls_get`.

`cards-sites.js`:
- When the page sent nothing usable, the app now tries the card picture and the public data itself
  (`app_card_read`, `app_get`) with Origin and Referer set to Chub's.
- Removed the last fallback `PP.card_link_read` (it only repeated the 403).
- The error message lists the page's tries and the app's tries.
- Added `NODE_HOSTS`, `avatar_url_get`, `path_get`, `node_parse`, `short_get`; `project_get` is gone.

Not changed: `card-sites.layout`, the event name, the page flags. Character card stays at 2.1.0.

## 1.0.0 (2026-12-12)

First version. Split out of Character card 2.0.3 (which is now 2.1.0, with no site code).

`cards-sites.js`, changed from 2.0.3:
- Added `const ID = "card-sites"`; `PP.content_read` and the page's `def.id` use it (they were "cards").
- Added `screen_get`: the screen data now comes from this plugin, under `CARDSITES.LIST`
  (it was `CARDS.SITES`, built in cards-screen.js with `PP.card_site_list()`).
- Added `cards_ready()`: a toast if the Character card plugin's functions are missing. Called in
  `card_site_open` and `card_site_import`.
- The event `card_page_import` is now `card_site_import`.
- Added the command "Find cards on a site" (`card_sites_find`, place "Profile"), which opens the
  "Card sites" sheet from Find or the plugin's page.
- `screen` now has `data` as well as `functions`.
- Header comment says it was moved.

`card-sites-page.js`, changed from 2.0.3:
- The event it sends is `card_site_import` (was `card_page_import`).
- Page flags are `__pp_cardsites` and `__pp_cardsites_started` (were `__pp_cards`, `__pp_cards_started`).
- Header comment says it was moved. The code is otherwise the same.

`card-sites.layout` is new. It holds what was in cards.layout, with `@CARDS.SITES` renamed `@CARDSITES.LIST`:
- the "Find cards on a site" line, now in a "Card sites" section added to the Library;
- the "# Card sites" group (the sheet).

plugin.json: id `card-sites`, tag `passive`, `content_script` is still `card-sites-page.js`.
No `requires` field (the guide has none); the dependency is in the description and checked at run time.

GUIDE.md and CHANGELOG.md are new.
