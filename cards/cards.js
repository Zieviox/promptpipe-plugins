"use strict";
// Cards: the plugin's block (what the chat's card sends), who speaks for the AI side in a chat
// with a card, and bringing cards in from files or a link. Screens: cards-screen.js.
const ID = "cards";

// ---------- the block ----------

// The text the lorebook's keys are looked for in: the last messages and replies, then this message.
const turn_text_get = (state, context, last) => {
  const own = context.chat ? state.turns.filter((t) => t.chat === context.chat.id) : [];
  const said = own.slice(-last).flatMap((t) => [t.message, t.reply]);
  return [...said, String((context.message || {}).text ?? context.message ?? "")].join("\n");
};

// Your name for {{user}}: Settings › Your name (D23), else "User".
const user_name_get = (state) => PP.setting_get(state, "user.name") || "User";

const block_build = (state, use, ctx, context) => {
  const item = PP.card_find(state, use.card);
  if (!item) return { text: "", details: [], depth: [] };
  const built = PP.card_block_build(item.data, use, ctx);
  if (context.note) PP.lorebook_notes_get(item.data, built).forEach(context.note);
  return built;
};

// The chat's cards' text, their post-history instructions at depth 0, and their details for a
// reminder of this block (D42). With no Card block in the profile, the app puts it right above
// your message (`default_place`, D37).
const block_text = (context) => {
  const state = PP.state_get();
  const lookback = PP.plugin_setting_get(state, context.chat, ID, "lookback");
  const ctx = {
    user: user_name_get(state),
    first: !!context.first,
    scan: turn_text_get(state, context, lookback),
  };
  if (context.first) PP.chat_card_save(state, context.chat);
  const built = PP.chat_card_list(state, context.chat).map((u) =>
    block_build(state, u, ctx, context),
  );
  return {
    text: built
      .map((b) => b.text)
      .filter(Boolean)
      .join("\n\n"),
    depth: built.flatMap((b) => b.depth),
    details: built.flatMap((b) => b.details),
  };
};

// ---------- who speaks ----------

// The AI side of a chat with a card is the character (D35): its name and picture (a picture's
// address, or the name's first letter) beside its opening and each reply. The opening shows as
// its first message (D39): `sent` false until your first message goes with it (`opened`). Settings › "Show
// the opening in the chat" off: no opening shown (it is still sent).
const character_get = (input, { chat }) => {
  const state = PP.state_get();
  const uses = PP.chat_card_list(state, chat);
  const use = uses.find((u) => (PP.card_find(state, u.card) || {}).type === "card");
  const item = use && PP.card_find(state, use.card);
  if (!item) return input;
  const fresh = !chat || !state.turns.some((t) => t.chat === chat.id);
  const show = PP.plugin_setting_get(state, chat, ID, "opening") !== false && (fresh || use.opened);
  const opening = show ? PP.opening_get(item.data, use, user_name_get(state)) : "";
  return {
    name: item.name,
    picture: item.data.picture || item.name.slice(0, 1).toUpperCase(),
    opening,
    sent: !!use.opened || !fresh,
  };
};

PP.plugin_set({
  hooks: { block_text, character_get },
  functions: { card_user_name_get: user_name_get },
});
