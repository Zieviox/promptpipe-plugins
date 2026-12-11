# Character card

Cards are the files roleplay sites share (V1, V2 and V3; a PNG with the card inside, or JSON). A card
is read, never run: scripts and extensions in it are ignored, and what this plugin doesn't use is
kept and written back unchanged when you copy the card out.

## Using it

1. **Add a card.** Prompt Library › Cards › Import cards…, or Edit profile › Character card ›
   Import a card…. A preview shows the name, the format, the size in words, the lorebook entries and
   what isn't used, before you add it.
2. **Put the block in a profile.** Add a block › Plugins › Character card. Its position in "Sent top to
   bottom" is where the card's text goes. A profile without the block sends no card.
3. **Pick the card for a chat.** Quick edit › Card for this chat › Pick a card (or Replace). The chat's
   card has a toggle for each field and for the lorebook: turn off what you don't want sent. A card
   picked in a new, empty chat is the card of the chat you start from it.

## What is sent

The fields that are on, in this order: Description, Personality, Scenario, Example dialogue, the card's
own system prompt, post-history instructions; then the card's opening on a chat's first message; then the
lorebook entries that apply. `{{char}}` is the card's name and `{{user}}` is the name in Settings.

**Lorebook.** An entry is sent when it is "Always on", or when one of its keys is in your message or the last
few messages and replies (Settings: how many). Always-on entries come first, then the others in the card's
order, until the limit in words is reached; an entry that doesn't fit is left out whole. "Sent with" says
which entries were sent and which were left out. Chinese, Japanese and Korean text counts one word per two
characters.

**The opening** shows above your first message, and goes once with it.

## Not here yet

Standalone lorebook files, personas, groups, regex and secondary keys, the card's picture beside replies, and
copying a card out as a PNG (V2 and V3 JSON are copied).
