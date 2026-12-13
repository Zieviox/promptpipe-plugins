# Character card: changelog

## 2.4.0 (2026-12-13)

From Gtex (07:43): "Can we have the options always there in message options?"
- Every reply's ⋮ menu has "Add to Characters" and "Add to Personas" (D52). A tap reads the reply
  and opens the preview, or a message says why the reply holds no card or persona.

## 2.3.0 (2026-12-12)

From Gtex (18:50 to 18:56): "a section in the library called personas", "a panel above the card
for persona instead of a block", "command list support where the user can make things with Ai".
- Personas (D47 to D50): the Library's Personas section, a persona's page, "You are" on top of
  Settings (in place of Your name), the persona panel in Quick edit above the card, the persona's
  text right above the card's text, {{user}} as its name. Import a SillyTavern personas file with
  its pictures; Export the same. New files: cards-personas.js, cards-personas-screen.js,
  cards-personas-import.js.
- `/character` and `/persona` in the message box (D51): the request goes in a new chat; a reply
  with a card or a persona gets "Add … to Characters" or "Add … to Personas". New file:
  cards-make.js.
- The block's details start with "persona", for a sub-reminder of it.

## 2.2.1 (2026-12-12)

- A card whose picture can't be made says why: `card_bytes_read` gives `picture_error`, and the
  preview shows "No picture: <reason>." (Gtex: an AI Character Cards card came in with no picture,
  and nothing said why.)

## 2.2.0 (2026-12-12)

- Shares `card_picture_create` (bytes of a picture with no card in it, to the card's picture).
  Card sites 1.2.0 uses it for sites whose picture has no card in it.

## 2.1.1 (2026-12-12)

- `card_node_read` (a card from Chub's public data) reads Chub's own field names, with
  card-fetcher's map: Chub's `personality` is the description, `tavern_personality` the
  personality, `first_message` the opening, `example_dialogs` the example dialogue and
  `description` the creator notes. Before, a card from Chub's data came in with no opening.
  It also keeps Chub's other openings, tags, creator and lorebook.

## 2.1.0 (2026-12-12)

The card sites code moved to its own plugin, Card sites (id `card-sites`, 1.0.0). Cards work as before.

Removed from this plugin (now in Card sites):
- `cards-sites.js` and `card-sites-page.js` (and `content_script` in plugin.json).
- In `cards.layout`: the "Find cards on a site" line in Characters, and the "# Card sites" group.
- In `cards-screen.js`: `CARDS.SITES` in the screen data.
- In GUIDE.md: the "Import to PP" part and the "Chub in the site view" part.

Kept, because Card sites calls them: `card_link_read`, `card_bytes_read`, `card_node_read` and
`card_preview_open` (in `cards-import.js`; only a comment changed there).

## 2.0.3

- Card sites: the page reads the card itself (Chub answered the app's request with 403) and sends
  the card's PNG or its public data. Added `card_bytes_read` and `card_node_read`, and an Accept
  header on `url_bytes_get`.

## 2.0.2

- Start of this changelog. Chub's bad saved value (`CHUBEVENTSOBJ`) is removed on Chub's hosts.
