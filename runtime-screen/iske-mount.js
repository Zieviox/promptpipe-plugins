"use strict";
/* global Iske, preact */
// Mounts the Iske screen (iske-screen.js has the data) and runs its @functions as the app's
// commands. Each function gets the State and the list item its line sits in (or null).
// NOT TESTED, up for refinement (Gtex 2026-11-29, rushed for the release).

const LAYOUT = PP.content_read("runtime-screen", "iske-screen.layout");
const cmd = (id, data) => () => PP.command_run(id, data);
const copy = (text) => PP.call_try("clipboard_write", { text }, "Copied");
const send_get = (state, id) => state.sends.find((s) => s.id === id);
const turn_get = (state, id) => state.turns.find((t) => t.id === id);

const version_set = (state, item, by) => {
  const turn = turn_get(state, item.ID);
  const versions = turn && PP.versions_get(state, turn);
  const next = versions && versions.list[versions.index + by];
  if (next) PP.call_try("version_show", { turn: turn.id, id: next.id });
};

// Picks a site: asks first when the chat already has replies (a new conversation there).
const site_set = (state, item) => {
  const chat = PP.chat_get(state);
  if (!item || item.ON) return;
  if (chat && state.turns.some((t) => t.chat === chat.id))
    return PP.confirm_open(
      `Continue this chat on ${item.NAME}? It starts a new conversation there, and Memory carries the context.`,
      "Yes",
      "provider_switch",
      { chat: chat.id, provider: item.ID },
    );
  PP.apply_try((s) =>
    chat
      ? PP.record_set(s, {
          collection: "chats",
          id: chat.id,
          fields: { own: { provider: item.ID } },
        })
      : PP.record_set(s, { collection: "settings", fields: { "chats.provider": item.ID } }),
  );
};

const selection_set = (id) =>
  PP.ui_set((ui) => ({
    selection: {
      on: true,
      ids: ui.selection.ids.includes(id)
        ? ui.selection.ids.filter((x) => x !== id)
        : [...ui.selection.ids, id],
    },
  }));

// Opening a chat closes the drawer, as the old one did (iske_layer_close is below, called later).
const chat_open = (state, item) => {
  if (state.ui.selection.on) return selection_set(item.ID);
  PP.chat_open(item.ID);
  iske_layer_close();
};
const selection_close = () => PP.ui_set(() => ({ selection: { on: false, ids: [] } }));

const CHAT_FNS = {
  chat_sheet: cmd("chat_sheet"),
  find: cmd("find"),
  help: cmd("help_mode"),
  copy_mine: (s, item) => copy(item.TEXT),
  edit_mine: (s, item) =>
    PP.draft_set(item.TEXT, item.KIND === "turn" ? { replaces: item.ID } : {}),
  copy: (s, item) => copy(item.TEXT),
  quote: (s, item) =>
    PP.draft_set(
      `${PP.draft_get(s).text}${item.TEXT.split("\n")
        .map((l) => `> ${l}`)
        .join("\n")}\n\n`,
    ),
  send_again: (s, item) => {
    const turn = turn_get(s, item.ID);
    if (turn)
      PP.message_send({
        chat: turn.chat,
        message: turn.message,
        replaces: turn.id,
        regenerate: true,
      });
  },
  turn_more: (s, item) => PP.sheet_open("turn", { id: item.ID }),
  tag_add: (s, item) =>
    PP.dialog_open({
      title: "Tag this message (name# numbers it)",
      ok: "Add",
      command: "turn_tag_add",
      data: { id: item.ID },
    }),
  version_prev: (s, item) => version_set(s, item, -1),
  version_next: (s, item) => version_set(s, item, 1),
  retry: (s, item) => PP.call_try("failure_resolve", { send: item.ID, choice: "retry" }),
  fail_edit: (s, item) => PP.call_try("failure_resolve", { send: item.ID, choice: "edit" }),
  send_now: (s, item) => PP.send_now(item.ID),
  dismiss: (s, item) =>
    send_get(s, item.ID) &&
    PP.dialog_open({
      title: "Remove this message? Its text can go back in the message box.",
      choices: [
        ["back", "Put it back in the box"],
        ["discard", "Discard it"],
      ],
      command: "send_dismiss",
      data: { send: item.ID },
    }),
  edit_cancel: (s) => PP.draft_set(PP.draft_get(s).text, { replaces: null }),
  quick_edit: cmd("quick_edit"),
  bigger: cmd("composer_big"),
  send: cmd("send"),
  stop: cmd("stop"),
};

const DRAWER_FNS = {
  site_pick: site_set,
  site_view: cmd("site_view"),
  site_chats: cmd("site_chats"),
  provider_sheet: () => PP.sheet_open("provider"),
  get_providers: () => PP.sheet_open("plugins", { tab: "catalogue", filter: "provider" }),
  select: (s) =>
    s.ui.selection.on ? selection_close() : PP.ui_set(() => ({ selection: { on: true, ids: [] } })),
  chat_new: cmd("chat_new"),
  folder_new: cmd("folder_new"),
  tag_pick: (s, item) => PP.ui_set(() => ({ query: item.NAME })),
  pin_picked: (s) =>
    PP.chats_move(s.ui.selection.ids, { pinned: 0 }, "chats: pinned").then(selection_close),
  move_picked: (s) => PP.sheet_open("move", { ids: s.ui.selection.ids }),
  delete_picked: (s) => PP.chats_delete_ask(s.ui.selection.ids),
  chat_open,
  pin: (s, item) => PP.chats_move([item.ID], { pinned: 0 }, "chats: pinned"),
  unpin: (s, item) => PP.chats_move([item.ID], { folder: "" }, "chats: unpinned"),
  folder_edit: (s, item) => item && PP.sheet_open("folder", { path: item.PATH }),
  settings: cmd("settings"),
  quick_start: cmd("quick_start"),
};
const FNS = { ...CHAT_FNS, ...DRAWER_FNS };

// A tap on an @function: found in FNS with the row's item (by its data path), else logged.
const effect_run = (e, store) => {
  if (e.type !== "run") return;
  const f = FNS[e.fn];
  const item = e.at ? Iske.walk(store.data, e.at) : null;
  if (!f) return void PP.log_add("ui", `Iske screen: no function ${e.fn}`);
  Promise.resolve(f(PP.state_get(), item)).catch((err) =>
    PP.log_add("ui", `${e.fn}: ${PP.error_words(err)}`, err.message),
  );
};

// What Iske's controls wrote into the data goes back through the app.
const value_set = (store, action) => {
  if (!action || action.t !== "set" || !action.path) return;
  const [name] = action.path;
  if (name === "DRAFT") PP.draft_type(String(action.value ?? ""));
  if (name === "QUERY") PP.ui_set(() => ({ query: String(action.value ?? "") }));
};

// ---------- mounting ----------
// Iske draws in a shadow root, so the old screen's classes (.drawer, .item, .chips) don't reach it.

const STYLE = PP.content_read("runtime-screen", "iske-screen.style");
const FULL = ".phone.full{width:100%;height:100%;border:0;border-radius:0;margin:0}";
const live = { ui: null, host: null, dark: null };

const theme_dark_get = (state) => {
  const mode = PP.setting_get(state, "look.mode");
  return (
    mode === "dark" || (mode === "system" && matchMedia("(prefers-color-scheme: dark)").matches)
  );
};

const iske_screen_open = (host, state) => {
  const root = host.shadowRoot || host.attachShadow({ mode: "open" });
  root.innerHTML = `<style>${Iske.css}\n${FULL}</style><div class="phone full"></div>`;
  const app = Iske.createApp({ layout: LAYOUT, style: STYLE });
  app.warnings.forEach((w) => PP.log_add("ui", `Iske screen: ${w}`));
  live.dark = theme_dark_get(state);
  return Iske.mount(root.querySelector(".phone"), {
    preact,
    app,
    store: { state: Iske.initState(app), data: PP.iske_data_get(state) },
    env: { dark: live.dark },
    md: PP.iske_md,
    msym: false,
    onEffect: (e) => effect_run(e, live.ui.store),
    onStore: value_set,
  });
};

// After each draw of the old screen: the Iske screen gets the State's data (or is mounted the
// first time). The old "drawer" command (Ctrl+B, Back) opens and closes Iske's Chats drawer.
const iske_screen_set = (state) => {
  const host = document.getElementById("iske-host");
  if (!host) {
    if (live.ui) live.ui.unmount();
    live.ui = null;
    live.host = null;
    return;
  }
  if (live.host !== host) {
    live.host = host;
    live.ui = iske_screen_open(host, state);
  } else live.ui.dispatch({ t: "data", data: PP.iske_data_get(state) });
  if (theme_dark_get(state) !== live.dark) {
    live.dark = theme_dark_get(state);
    live.ui.update({ env: { dark: live.dark } });
  }
  if (state.ui.drawer) {
    PP.ui_set(() => ({ drawer: false }));
    live.ui.dispatch({ t: "go", nav: { type: ">", to: "Chats" }, label: "Chats" });
  }
};

// Back: closes what Iske has open (the drawer, the site menu) first. True when it did.
const iske_layer_close = () => {
  const s = live.ui && live.ui.store.state;
  if (!s || !(s.pops.length || s.stack.length)) return false;
  live.ui.dispatch({ t: "back" });
  return true;
};

PP.plugin_set({ functions: { iske_screen_set, iske_layer_close } });
