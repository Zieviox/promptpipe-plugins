"use strict";
// Cards: the plugin's block (what a chat's cards send), the opening shown at the top of a chat,
// and bringing cards in from files. The card's own screens are in cards-screen.js.
const ID = "cards";

// ---------- the block ----------

// The text the lorebook's keys are looked for in: the last messages and replies, then this message.
const turn_text_get = (state, context, last) => {
  const own = context.chat ? state.turns.filter((t) => t.chat === context.chat.id) : [];
  const said = own.slice(-last).flatMap((t) => [t.message, t.reply]);
  return [...said, String((context.message || {}).text ?? context.message ?? "")].join("\n");
};

const block_build = (state, use, ctx, context) => {
  const item = PP.card_find(state, use.card);
  if (!item) return "";
  const built = PP.card_block_build(item.data, use, ctx);
  if (context.note) PP.lorebook_notes_get(item.data, built).forEach((n) => context.note(n));
  return built.text;
};

// A new chat keeps the card picked in the blank chat: saved in the chat on its second message.
const chat_card_save = (state, chat, uses) => {
  if (chat && uses.length && !PP.chat_data_get(state, chat.id, ID)) PP.chat_card_set(chat, uses);
};

const block_text = (context) => {
  const state = PP.state_get();
  const get = (key) => PP.plugin_setting_get(state, context.chat, ID, key);
  const scan = turn_text_get(state, context, get("lookback"));
  const ctx = { user: get("user_name"), limit: get("limit"), first: !!context.first, scan };
  const uses = PP.chat_card_list(state, context.chat);
  chat_card_save(state, context.chat, uses);
  return uses.map((u) => block_build(state, u, ctx, context)).filter(Boolean).join("\n\n");
};

// ---------- the opening ----------

// The chat's first card's opening, above its first message (shown here, and sent once as the
// block's text on the first message).
const turn_render = (turn, { chat, index }) => {
  const state = PP.state_get();
  const item = index === 0 && PP.card_find(state, (PP.chat_card_list(state, chat)[0] || {}).card);
  const opening = item && item.data.data.first_mes;
  if (!opening) return { before: null, after: null };
  const user = PP.plugin_setting_get(state, chat, ID, "user_name");
  const text = opening.replace(/\{\{char\}\}/gi, item.data.data.name).replace(/\{\{user\}\}/gi, user);
  return { before: { text: `**${item.data.data.name}** opens:\n\n${text}` }, after: null };
};

// ---------- bringing cards in ----------

// A card's picture, 96 dp square from the top of the image, as a small data URL.
const picture_create = async (bytes) => {
  const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = new OffscreenCanvas(96, 96);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, side, side, 0, 0, 96, 96);
  const blob = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.85 });
  return new Promise((done) => {
    const reader = new FileReader();
    reader.onload = () => done(reader.result);
    reader.readAsDataURL(blob);
  });
};

// One picked file as { card, picture, name }, or an error for the toast.
const file_read = async (file) => {
  const bytes = PP.base64_decode(file.data);
  const card = PP.card_parse({ bytes });
  const picture = bytes[1] === 80 ? await picture_create(bytes).catch(() => "") : "";
  return { card, picture, name: file.name };
};

// The cards in the files picked, one preview after another (the screen's Card preview).
const card_read = async (files) => {
  const found = [];
  for (const file of files) {
    try {
      found.push(await file_read(file));
    } catch (error) {
      PP.toast(`${file.name}: ${error.message}`, true);
    }
  }
  return found;
};

const card_import = async () => {
  const files = await PP.call_send("picker_open", { types: ["image/png", "application/json"], many: true });
  const found = await card_read(files || []);
  if (found.length) PP.sheet_open("Card preview", { cards: found });
};

PP.plugin_set({
  hooks: { block_text, turn_render },
  functions: { card_import },
  commands: [
    { id: "card_import", label: "Import a card…", place: "Profile", key: "", run: card_import },
    {
      id: "cards_library",
      label: "Cards in the Prompt Library",
      place: "Block",
      key: "",
      run: () => PP.sheet_open("Prompt Library"),
    },
  ],
});
