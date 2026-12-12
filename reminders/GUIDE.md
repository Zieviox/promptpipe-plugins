# Reminders

A reminder sends a text again while the chat continues. Use it to keep the AI on track in a long chat.

## Add a reminder

1. Open the profile (Settings › Profiles, or Edit profile in Quick edit).
2. Tap **Add a block**, then tap **Reminders**.
3. Tap the new block to set it.

## Set a reminder

- **Remind of**: select "Its own text", or select another block of the profile. A reminder of a block sends the text of that block again.
- **Name**: the name in the list of blocks.
- **Text**: the text that the reminder sends. You see this line only for "Its own text".
- **Send it**: when the reminder goes.
  - **Every N messages**: the reminder goes with the first message and with each Nth message. It goes in the place of its block.
  - **At depth N**: the reminder goes with each message, N messages up from the newest. Depth 0 is just before your message. When a block (such as Memory) sends the earlier chat, the reminder goes into that chat. If not, it goes just before your message.

## Details

Some blocks give details. For example, the Character card gives its Description, Personality, Scenario, Example dialogue, System prompt, Post-history instructions and Lorebook. A reminder of such a block shows each detail. Each detail can go at its own time:

- **With the whole reminder** (the default): the detail goes when the reminder goes.
- **Every N messages** or **At depth N**: the detail goes at this time, also between the times of the reminder.
- **Off**: the detail does not go with the reminder.

Example: a reminder of the Character card every 10 messages, with Personality every 2 messages. Then the full card goes with each 10th message, and the personality goes with each 2nd message.
