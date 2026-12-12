# Card sites

Opens a card site in the app's site view and adds an **Import to PP** button on its card pages. The card goes to the
preview of the Character card plugin. This plugin needs the Character card plugin (2.2.0 or newer): install that
first. The sites: Chub, Character Tavern, WyvernChat, PepHop, NyaiMe and AI Character Cards.

## Import a card from a site

1. Open Settings › Library › Card sites and tap **Find cards on a site**. Or find the same command in Find.
2. Tap a site. It opens in the site view.
3. On a card's page, tap **Import to PP** (bottom right). The button says "Reading…" while it works.
4. Read the preview, then tap **Add to the library**.

## How the card is read

Chub refuses the app's own request ("The link answered 403"), and the page's request to `api.chub.ai` can be blocked
too ("NetworkError"). So the page tries several ways, in this order, and uses the first that works:

1. The addresses that Chub's own page asked for this card.
2. The card's picture on Chub's image host: a PNG with the card in it (you get the picture).
3. The card's public data on `gateway.chub.ai`, then `api.chub.ai` (a card with no picture).
4. Chub's download, on `gateway.chub.ai`, then `api.chub.ai`.

If the page gets nothing, the app tries the picture and the public data itself, with Chub's Origin and Referer.
If all of that fails, the message lists each try and what it got (for example "data gateway.chub.ai: answered 403").
Send that message to whoever fixes the plugin.

## The other sites

On a card's page of Character Tavern, WyvernChat, PepHop, NyaiMe or AI Character Cards, the page asks the site for
the card's data and its card picture. If the page cannot get the picture, the app gets it. The card in the picture
comes first. The site's own fields replace its fields when they are not blank, because the site's data is newer.

- Character Tavern: the site's fields and the other openings.
- WyvernChat: the site's fields, the character note (as a note at depth 4), the lorebooks and the lexicon.
- PepHop: the site's fields.
- NyaiMe: the post's text goes in front of the creator notes.
- AI Character Cards: the card picture only.

The site logic is a port of card-fetcher v1.0.77 (https://github.com/digital-foxy/card-fetcher), MIT licence,
Copyright (c) 2025 digital-foxy. The licence text is in `cards-sites-build.js`.

## Chub in the site view

If Chub shows "Unexpected Application Error ... _M().active is undefined", a bad saved value is the cause. The plugin
removes that value when it opens Chub from **Find cards on a site**, and reloads the page once if the error still shows.

## Not in this version

Sites that need a login (Pygmalion) or a browser check (JannyAI). None of the sites was tested on a phone yet.
