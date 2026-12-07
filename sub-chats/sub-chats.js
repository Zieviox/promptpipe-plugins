"use strict";
// Sub-chats (UC44): a sub-chat is a run of turns that went to one site chat (the turn's
// `page_url`). Before a message goes out, `chat_route` sends it to a new site chat (on the
// provider you picked, the chat's own plugins still running), back to an earlier one, or where
// it was. "New sub-chat here" under a reply starts one that sees the chat up to that reply, then
// only its own turns (Memory asks `sub_chat_turns_get`). The pending choice is screen state; the
// branches are the plugin's chat data.

const ID = "sub-chats";
const SHEET = "Sub-chats"; // its group in sub-chats.layout
const same = (a, b) => PP.url_same(a, b);
const site_name = (url) => PP.site_name_get(url);

// Runs of turns with one site chat, each numbered by its site chat in first-seen order.
const segments_get = (turns) => {
  const urls = [];
  return turns.reduce((list, t, i) => {
    const last = list[list.length - 1];
    if (last && (!t.page_url || same(last.url, t.page_url))) {
      last.count += 1;
      return list;
    }
    if (!urls.some((u) => same(u, t.page_url))) urls.push(t.page_url);
    const number = urls.findIndex((u) => same(u, t.page_url)) + 1;
    return [...list, { url: t.page_url, start: i, count: 1, number, model: t.model }];
  }, []);
};

const want_get = (state, chat) => (state.ui.sub_chats || {})[chat] || null;
const want_set = (chat, want) =>
  PP.ui_set((ui) => ({ sub_chats: { ...(ui.sub_chats || {}), [chat]: want } }));
const turns_get = (state, chat) =>
  PP.turns_shown ? PP.turns_shown(state, chat) : state.turns.filter((t) => t.chat === chat);

// What the next message's site chat can see: all of it, or up to a branch's reply and then its own.
const sub_chat_turns_get = (state, chat) => {
  const turns = turns_get(state, chat.id);
  const want = want_get(state, chat.id);
  if (want && want.mode === "new")
    return Number.isInteger(want.cut) ? turns.slice(0, want.cut) : [];
  const segments = segments_get(turns);
  const current = segments[segments.length - 1];
  const branch =
    current &&
    ((PP.chat_data_get(state, chat.id, ID) || {}).branches || []).find(
      (b) => b.start === current.start,
    );
  return branch ? [...turns.slice(0, branch.cut), ...turns.slice(current.start)] : turns;
};

const chat_route = (_, { chat }) => {
  const state = PP.state_get();
  const want = chat && want_get(state, chat.id);
  if (!want) return null;
  want_set(chat.id, null);
  if (want.mode === "go") return { url: want.url, provider: want.provider };
  if (Number.isInteger(want.cut)) {
    const data = PP.chat_data_get(state, chat.id, ID) || { branches: [] };
    const branch = { start: turns_get(state, chat.id).length, cut: want.cut };
    PP.apply_try((s) => PP.chat_data_set(s, chat.id, ID, { branches: [...data.branches, branch] }));
  }
  return { url: "new", provider: want.provider };
};

const note_text = (w) =>
  w.mode === "new"
    ? `Next message: a new sub-chat${w.cut ? `, after message ${w.cut}` : ""} · tap to cancel`
    : "Next message: back to an earlier sub-chat · tap to cancel";

// A divider where each sub-chat starts, and where the next message goes under the last turn:
// { before, after }, each { text, run } (the screen draws the text; a tap runs it).
const turn_render = (turn, { chat, turns, index }) => {
  const segments = segments_get(turns);
  const starts = segments.find((s) => s.start === index);
  const want = want_get(PP.state_get(), chat.id);
  return {
    before:
      segments.length > 1 && starts
        ? {
            text: `Sub-chat ${starts.number} · ${site_name(starts.url)}`,
            run: () => PP.sheet_open(SHEET),
          }
        : null,
    after:
      want && index === turns.length - 1
        ? { text: note_text(want), run: () => want_set(chat.id, null) }
        : null,
  };
};

// The Sub-chats sheet (sub-chats.layout): a new sub-chat on each web provider, then this chat's.
const provider_list = (state) =>
  state.plugins.filter((p) => (p.manifest.tags || []).includes("web"));
const provider_find = (state, url) =>
  (provider_list(state).find((p) => site_name(p.manifest.provider.url) === site_name(url)) || {})
    .id;
const item_build = (state, s, now) => ({
  NAME: `Sub-chat ${s.number} · ${site_name(s.url)} · ${s.count} message${s.count === 1 ? "" : "s"}`,
  NOW: now,
  URL: s.url,
  PROVIDER: provider_find(state, s.url),
});

// The sheet's data (the plugin's screen.data), only while it is the top sheet.
const screen_data_get = (state) => {
  const top = PP.sheet_top_get(state);
  if (!top || top.name !== SHEET) return {};
  const chat = PP.chat_get(state);
  const cut = (top.data || {}).cut;
  const segments = chat ? segments_get(turns_get(state, chat.id)) : [];
  return {
    SUB_CHATS: {
      HAS_CHAT: !!chat,
      NEW: provider_list(state).map((p) => ({
        NAME: `New sub-chat on ${p.manifest.name}`,
        SUB: cut ? `After message ${cut}` : "",
        PROVIDER: p.id,
      })),
      SEGMENTS: segments.map((s, i) => item_build(state, s, i === segments.length - 1)),
    },
  };
};

// A row tapped: where the next message goes is kept, and the sheet closes.
const pick = (state, want) => {
  const chat = PP.chat_get(state);
  if (!chat) return;
  want_set(chat.id, want);
  PP.sheet_close();
};
const route_create = (state, item) => {
  const top = PP.sheet_top_get(state);
  if (item) pick(state, { mode: "new", provider: item.PROVIDER, cut: (top.data || {}).cut });
};
const route_back_set = (state, item) =>
  item && pick(state, { mode: "go", url: item.URL, provider: item.PROVIDER });

PP.plugin_set({
  functions: { sub_chat_turns_get },
  hooks: { chat_route, turn_render },
  screen: { data: screen_data_get, functions: { route_create, route_back_set } },
  commands: [
    { id: "sub_chats", label: "Sub-chats", place: "Chat", run: () => PP.sheet_open(SHEET) },
    {
      id: "sub_chat_here",
      label: "New sub-chat here",
      place: "Reply",
      run: (state, { turn }) =>
        PP.sheet_open(SHEET, {
          cut: turns_get(state, turn.chat).findIndex((t) => t.id === turn.id) + 1,
        }),
    },
  ],
});
