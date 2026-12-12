# Character card

Character cards are the files that roleplay sites share: V1, V2 and V3, as a PNG picture with the card in it, or as
JSON. The app reads a card. It does not run it: it ignores the scripts and extensions in a card. The app keeps the
fields that it does not use, and writes them back when you export the card.

## Add a card

1. Open Settings › Library › Characters.
2. Tap **Import** to pick .png or .json files. Or tap **Import from a link**, and type the link of a card file or of a
   card's page on Chub.
3. Read the preview: the picture, the name, the format, the fields, the lorebook entries, the openings, the fields that
   the app keeps as they are, and the words. A card with more than 1,500 words gets a warning.
4. Tap **Add to the library**. When a card with the same name is in the library, the library keeps both.

To find cards on a card site (Chub) and import them with one tap, add the **Card sites** plugin. It needs this plugin.
Its **Import to PP** button hands the card to the same preview.

## Use a card in a chat

1. Open Quick edit (⊕ in the chat bar). Tap **Pick a card** under "Card for this chat".
2. Or open the card's page and tap **Start a new chat with it**. When the card has more than one opening, pick one.

The character's picture and name start its opening and each reply. The picture also shows on ⊕. The opening shows
as the character's first message, with "not sent yet". It goes with your first message, and then it looks sent.
To hide the opening, set this plugin's "Show the opening in the chat" to off. The opening still goes with your
first message.

## What goes in the message

- The profile's card block sets where the card goes. To add the block, open the card's page and tap **Add to this
  profile**. With no card block in the profile, the card goes right above your message.
- The card sends the fields that are on, in this order: Description, Personality, Scenario, Example dialogue, System
  prompt. Then the lorebook entries that apply. The opening goes once, with your first message.
- Post-history instructions go at depth 0: after the earlier messages, right before your message.
- `{{char}}` is the card's name. `{{user}}` is your persona's name (see Personas).

## Personas

A persona is who you are in a chat: a name, pronouns, a description and a picture.

1. Open Settings › Library › Personas. Tap **New**, or tap **Import** to pick a SillyTavern personas file (the backup
   that its Persona Management saves) together with the persona pictures. The app matches a picture to its persona by
   the file name. A preview comes first.
2. On a persona's page, tap **Use in each chat**. Then Settings shows "You are: ‹name›" at the top. Tap it to pick
   another persona.
3. To use another persona in one chat, open Quick edit. The panel "Persona for this chat" is above the card. Tap
   **Replace**.

- The persona's text goes right above the card's text: "[The user is ‹name› (‹pronouns›)]", then its description.
  It has no block of its own. A reminder of the card block has a sub-reminder for the persona too.
- `{{user}}` in a card, an opening or a description becomes the persona's name. With no persona, it is the name that
  you set before personas came, else "User".
- **Export** saves a SillyTavern personas file and a PNG picture for each persona in the export folder, in `personas`.

## Make a character or a persona with AI

Type `/character` or `/persona` in the message box, then what it is like. For example: `/persona a calm kitsune
librarian`. To start from a picture, attach it with ⊕ › Attach files first. Send.

The app starts a new chat on the same provider and sends the request as you typed it (no profile). The request asks
for one JSON code block. Under a reply that has it, tap **Add … to Characters** or **Add … to Personas**. The
preview opens. The first picture that you attached becomes the picture. To get another version, tap Send again on the
reply.

## Toggles

Each field and the lorebook has a toggle. On the card's page, a toggle sets what the card sends in each chat. In
Quick edit, a toggle changes only this chat. After you change a toggle in a chat, that chat keeps its own value for
that toggle.

## Lorebooks

- The app sends an entry when it is "Always on", or when one of its keys is in your message or in the last messages
  and replies. This plugin's setting "Look for lorebook keys in the last N messages" sets how many.
- The app sends always-on entries first, then the other entries in the card's order. It does not leave out an entry
  to make the message shorter. "Sent with" under a reply shows which entries went.
- Settings › Library › Lorebooks has the lorebooks that you keep, and the lorebooks in your cards. **Import** reads a
  SillyTavern World Info file. **Export** saves World Info files in the export folder.
- To use a lorebook that you keep in a chat, open Quick edit and tap **Add a lorebook**.
- Chinese, Japanese and Korean text counts as one word for each two characters.

## Reminders and the context limit

- The Reminders plugin can send the card again every N messages or at depth N. A reminder of the card block has a
  sub-reminder for each field and for the lorebook.
- The Context limit plugin sets the largest message. The app does not cut a card to make it fit.

## Export

On a card's page, open **Export**: a PNG card, JSON V3 or JSON V2. The files go in the app's export folder, in
`cards`. A PNG card keeps its own picture. A card that came as JSON gets its picture, or a plain square.

## For other plugins

This plugin shares `PP.card_link_read(url)`, `PP.card_bytes_read(bytes, name)`, `PP.card_node_read(node, project)`
(a card from Chub's public data), `PP.card_picture_create(bytes)` (a card's picture from a picture file)
and `PP.card_preview_open([found])`. The Card sites plugin uses them.

## Not in this version

Shorter versions of cards for the context limit (they come in the next update), lorebook priorities, groups, regex
keys and secondary keys.
