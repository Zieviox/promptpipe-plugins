"use strict";
// The chat's card: Quick edit's part for it (D36) with a toggle for each field and the lorebook
// that this chat keeps once changed (D38), the pick lists, "Use in this chat", "Start a new chat
// with it" (you pick an opening, D40), and "Add to this profile".

const sheet_data_get = (state) => PP.card_sheet_data_get(state);

const type_get = (state, use) => (PP.card_find(state, use.card) || {}).type;

const card_use_build = (card, opening) => ({ card, toggles: {}, opening: opening || 0 });

// The chat's uses with its card replaced (or added): its lorebooks stay.
const chat_card_use_set = (state, card, opening) => {
  const chat = PP.chat_get(state);
  const lorebooks = PP.chat_card_list(state, chat).filter((u) => type_get(state, u) === "lorebook");
  return PP.chat_card_set(chat, [card_use_build(card, opening), ...lorebooks]);
};

// ---------- Quick edit (D36) ----------

const chat_card_list_open = () => PP.sheet_open("Pick a card");

const chat_lorebook_list_open = () => PP.sheet_open("Pick a lorebook");

const chat_card_add = async (state, item) => {
  await chat_card_use_set(state, item.ID);
  PP.sheet_close();
};

const chat_lorebook_add = async (state, item) => {
  const chat = PP.chat_get(state);
  const uses = PP.chat_card_list(state, chat).filter((u) => u.card !== item.ID);
  await PP.chat_card_set(chat, [...uses, card_use_build(item.ID)]);
  PP.sheet_close();
};

// "Remove" on an item in Quick edit takes it out of this chat; "None" in the pick list takes the
// chat's card out and closes the list.
const chat_card_remove = async (state, item) => {
  const chat = PP.chat_get(state);
  const gone = (u) => (item && item.ID ? u.card === item.ID : type_get(state, u) === "card");
  await PP.chat_card_set(
    chat,
    PP.chat_card_list(state, chat).filter((u) => !gone(u)),
  );
  if ((PP.sheet_top_get(state) || {}).name === "Pick a card") PP.sheet_close();
};

// A toggle in Quick edit: this chat keeps its own value for it from now on (D38).
const card_field_set = (state, item) => {
  const flip = (u) => {
    const now = PP.toggle_get(PP.card_find(state, u.card).data, u, item.KEY);
    return { ...u, toggles: { ...(u.toggles || {}), [item.KEY]: !now } };
  };
  return PP.chat_card_item_set(state, PP.chat_get(state), item.CARD, flip);
};

// ---------- from a card's page (D40) ----------

const card_chat_add = async (state) => {
  await chat_card_use_set(state, sheet_data_get(state).id);
  PP.toast("This chat uses this card now");
};

// A new chat with the card, with the opening you pick when it has more than one.
const card_chat_start = (state) => {
  const { id } = sheet_data_get(state);
  const data = PP.card_find(state, id).data.data;
  const all = [data.first_mes, ...(data.alternate_greetings || [])];
  if (all.filter(Boolean).length < 2) return chat_start_run(state, { id, choice: "0" });
  const choices = all.map((text, i) => [String(i), `${i + 1}. ${String(text || "").slice(0, 60)}`]);
  PP.dialog_open({
    title: "Which opening?",
    choices,
    command: "card_chat_start_run",
    data: { id },
  });
};

const chat_start_run = async (state, { id, choice }) => {
  await PP.command_run("chat_new");
  await PP.chat_card_set(null, [card_use_build(id, Number(choice) || 0)]);
  PP.sheets_close();
};

// The chat's profile gets a Character card block above your message, when it has none.
const card_profile_add = (state) => {
  const profile = PP.profile_get(state, PP.chat_get(state));
  const blocks = state.config.blocks.filter((b) => b.profile === profile.id);
  if (blocks.some((b) => b.plugin === "cards"))
    return PP.toast(`“${profile.name}” has the card block`);
  const index = blocks.findIndex((b) => b.type === "message");
  const fields = { profile: profile.id, on: true, type: "plugin", plugin: "cards", scope: "above" };
  const create = (s) =>
    PP.record_create(s, { collection: "blocks", id: PP.id_create(), fields, index });
  return PP.apply_try(create, `card block added: ${profile.name}`).then(() =>
    PP.toast(`Added the card block to “${profile.name}”`),
  );
};

PP.plugin_set({
  screen: {
    functions: {
      chat_card_list_open,
      chat_lorebook_list_open,
      chat_card_add,
      chat_lorebook_add,
      chat_card_remove,
      card_field_set,
      card_chat_add,
      card_chat_start,
      card_profile_add,
    },
  },
  commands: [
    {
      id: "card_chat_start_run",
      label: "Start a chat with a card",
      place: "",
      key: "",
      run: chat_start_run,
    },
  ],
});
