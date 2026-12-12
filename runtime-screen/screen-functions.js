"use strict";
// What the chat screen's and the Chats drawer's @functions do (screen.layout): each gets the State
// and the list item its line sits in (or null), and runs the app's own command.
// NOT TESTED, up for refinement (Gtex 2026-11-29: all PP UI on Iske, rushed for the release).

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

// Picking (D21, D30): the picked chats (ids) and folders (their paths).
const PICK_NONE = { on: false, ids: [], folders: [] };
// One more picked, or one fewer (a list with `id` in it or taken out).
const picked_set = (list, id) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
const selection_set = (id) =>
  PP.ui_set((ui) => ({
    selection: { ...ui.selection, on: true, ids: picked_set(ui.selection.ids, id) },
  }));

// Opening a chat closes the drawer (chat_open does); while selecting, a tap picks it instead.
const chat_open = (state, item) =>
  state.ui.selection.on ? selection_set(item.ID) : PP.chat_open(item.ID);
const selection_close = () => PP.ui_set(() => ({ selection: PICK_NONE }));
// A hold on a chat: picking starts with it, or it joins the picked ones.
const selection_add = (state, item) =>
  PP.ui_set((ui) => ({
    selection: {
      ...ui.selection,
      on: true,
      ids: [...ui.selection.ids.filter((x) => x !== item.ID), item.ID],
    },
  }));
// A hold on a folder picks it, or unpicks it (a tap opens and closes a folder, also while picking).
const selection_folder_set = (state, item) =>
  PP.ui_set((ui) => ({
    selection: {
      ...ui.selection,
      on: true,
      folders: picked_set(ui.selection.folders || [], item.PATH),
    },
  }));
// ✎ on a picked chat or folder (D30): editing it ends picking, unless several are picked. A chat
// opens with its sheet (the sheet edits the open chat); a folder's menu opens over the drawer.
const picked_get = (state) => [...state.ui.selection.ids, ...(state.ui.selection.folders || [])];
const chat_sheet_open = (state, item) => {
  if (picked_get(state).length < 2) selection_close();
  return PP.chat_open(item.ID).then(() => PP.sheet_open("chat"));
};
const folder_menu_open = (state, item) => {
  if (picked_get(state).length < 2) selection_close();
  PP.sheet_open("folder", { path: item.PATH });
};

const CHAT_FNS = {
  chat_sheet: cmd("chat_sheet"),
  find: cmd("find"),
  help: cmd("help_mode"),
  copy_mine: (s, item) => copy(item.MESSAGE),
  edit_mine: (s, item) => PP.draft_set(item.MESSAGE, item.SAVED ? { replaces: item.ID } : {}),
  copy: (s, item) => copy(item.TEXT),
  quote: (s, item) =>
    PP.draft_set(
      `${PP.draft_get(s).text}${item.TEXT.split("\n")
        .map((l) => `> ${l}`)
        .join("\n")}\n\n`,
    ),
  // While the reply is written too (D11, Gtex 2026-12-12: "yes I want the options").
  send_again: (s, item) => {
    const turn = turn_get(s, item.ID);
    const send = s.sends.find((x) => x.turn === item.ID);
    if (!turn) return send && PP.call_try("version_send", { send: send.id });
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
      label: "Tag",
      ok: "Add",
      command: "turn_tag_add",
      data: { id: item.ID },
    }),
  version_prev: (s, item) => version_set(s, item, -1),
  version_next: (s, item) => version_set(s, item, 1),
  retry: (s, item) => PP.call_try("failure_resolve", { send: item.SEND, choice: "retry" }),
  fail_edit: (s, item) => PP.call_try("failure_resolve", { send: item.SEND, choice: "edit" }),
  send_now: (s, item) => PP.send_now(item.SEND),
  queue_pause: (s) => PP.queue_pause(s.ui.chat, true),
  queue_resume: (s) => PP.queue_pause(s.ui.chat, false),
  dismiss: (s, item) =>
    send_get(s, item.SEND) &&
    PP.dialog_open({
      title: "Remove this message? Its text can go back in the message box.",
      choices: [
        ["back", "Put it back in the box"],
        ["discard", "Discard it"],
      ],
      command: "send_dismiss",
      data: { send: item.SEND },
    }),
  edit_cancel: (s) => PP.draft_set(PP.draft_get(s).text, { replaces: null }),
  quick_edit: cmd("quick_edit"),
  bigger: cmd("composer_big"),
  send: cmd("send"),
  // A command from the list over the box: its word in the box, for the words after it (D51).
  draft_command_set: (s, item) => item && PP.draft_set(`/${item.WORD} `),
  // Send from the full-screen box: back to the chat to see the reply come in.
  send_big: () => {
    PP.sheet_close();
    PP.command_run("send");
  },
  stop: cmd("stop"),
};

const DRAWER_FNS = {
  site_pick: site_set,
  site_view: cmd("site_view"),
  site_chats: cmd("site_chats"),
  provider_sheet: () => PP.sheet_open("provider"),
  get_providers: () => PP.sheet_open("plugins", { filter: "provider" }),
  // Reorder mode for a list of blocks: handles and arrows show only in it (M3 lists: one
  // trailing control; WCAG 2.5.7's arrows stay, inside the mode).
  move_toggle: (s) => PP.ui_set(() => ({ moving: !s.ui.moving })),
  select: (s) =>
    s.ui.selection.on
      ? selection_close()
      : PP.ui_set(() => ({ selection: { ...PICK_NONE, on: true } })),
  chat_new: cmd("chat_new"),
  folder_new: cmd("folder_new"),
  tag_pick: (s, item) => PP.ui_set(() => ({ query: item.NAME })),
  pin_picked: (s) =>
    PP.chats_move(s.ui.selection.ids, { pinned: 0 }, "chats: pinned").then(selection_close),
  move_picked: (s) => PP.sheet_open("move", { ids: s.ui.selection.ids }),
  delete_picked: (s) => PP.chats_delete_ask(s.ui.selection.ids),
  chat_open,
  selection_add,
  selection_folder_set,
  chat_sheet_open,
  folder_menu_open,
  pin: (s, item) => PP.chats_move([item.ID], { pinned: 0 }, "chats: pinned"),
  unpin: (s, item) => PP.chats_move([item.ID], { folder: "" }, "chats: unpinned"),
  settings: cmd("settings"),
  quick_start: cmd("quick_start"),
};

// ---------- the site view ----------

const shown_get = (state) => PP.page_shown_get(state);
const navigate = (state, to) => {
  const page = shown_get(state);
  if (page) PP.call_try("page_navigate", { page: page.id, to });
};

// Reload, or go to the address typed in the bar (it isn't sent on each key).
const page_reload = (state) => {
  const page = shown_get(state);
  if (!page) return;
  const typed = PP.typed_get(state, `url:${page.id}`, page.url);
  PP.typed_clear(`url:${page.id}`);
  navigate(state, typed && typed !== page.url ? typed : "reload");
};

// The site view closed, with the menu or a sheet open over it.
const site_view_close = () => {
  PP.ui_set(() => ({ site_view: { open: false, page: null }, sheets: [] }));
};

// A page not linked to a chat: a chat linked to it (made if there's none), then opened.
const site_chat_here = async (state) => {
  const page = shown_get(state);
  const chat = page && (await PP.call_try("site_chat_open", { page }));
  if (!chat) return;
  site_view_close();
  PP.chat_open(chat.id);
};

const site_chat_linked = (state) => {
  const page = shown_get(state);
  const chat = page && state.chats.find((c) => c.site_url && page.url.startsWith(c.site_url));
  if (!chat) return;
  site_view_close();
  PP.chat_open(chat.id);
};

// The site view's menu (Gtex 2026-12-12): each item closes the menu first. "Close this page" is
// for pages with no ✕ on their tab; the site view closes with the last page.
const site_report_copy = (state) => {
  PP.sheet_close();
  return PP.page_report_copy((shown_get(state) || {}).id);
};

const site_page_save = (state) => {
  PP.sheet_close();
  return PP.page_save((shown_get(state) || {}).id);
};

const view_page_close = async (state) => {
  PP.sheet_close();
  const page = shown_get(state);
  if (page) await PP.call_try("page_close", { page: page.id });
  if (!page || !state.pages.some((p) => p.id !== page.id)) site_view_close();
};

const SITE_FNS = {
  site_view_close,
  site_report_copy,
  site_page_save,
  view_page_close,
  page_add: (s) => PP.view_page_add(s),
  page_close: (s, item) => item && PP.call_try("page_close", { page: item.ID }),
  page_back: (s) => navigate(s, "back"),
  page_reload,
  page_report: (s) => PP.page_report_copy((shown_get(s) || {}).id),
  site_chat_linked,
  site_chat_here,
};

// ---------- toasts, banners, dialogs, Find, the sheets ----------

const toast_top_get = (state) => state.ui.toasts[state.ui.toasts.length - 1] || null;
const toast_close = (id) => PP.ui_set((ui) => ({ toasts: ui.toasts.filter((t) => t.id !== id) }));
const help_off = () => PP.ui_set(() => ({ help: false }));

// The dialog's command runs with the text typed (value) and the button pressed (choice).
const dialog_run = (state, choice) => {
  const d = state.ui.dialog;
  if (!d) return;
  const value = PP.typed_get(state, "dialog", d.value || "");
  PP.typed_clear("dialog");
  PP.ui_set(() => ({ dialog: null }));
  return PP.command_run(d.command, { ...(d.data || {}), value, choice });
};

const change_answer = (choice) => (state) =>
  state.changes[0] && PP.call_try("change_resolve", { change: state.changes[0], choice });

// What a plugin added before or after a turn, tapped: its hook asked again, its run run.
const turn_note_run = (where) => (state, item) => {
  const chat = PP.chat_get(state);
  if (!chat || !item) return;
  const notes = PP.turn_notes_get(state, chat, PP.turns_shown(state, chat.id), item.INDEX);
  const note = notes[where];
  if (note && typeof note.run === "function") return note.run();
};

const APP_FNS = {
  drawer: cmd("drawer"),
  toast_action: (s) => {
    const t = toast_top_get(s);
    if (!t || !t.action) return;
    toast_close(t.id);
    return PP.command_run(t.action.command);
  },
  toast_open: (s) => {
    const t = toast_top_get(s);
    if (!t) return;
    toast_close(t.id);
    if (t.open) return PP.chat_open(t.open);
  },
  safe_leave: () => PP.call_try("app_start", { mode: "normal" }),
  failed_seen: () => PP.ui_set(() => ({ failed_seen: true })),
  help_quick_start: () => {
    help_off();
    return PP.command_run("quick_start");
  },
  help_done: help_off,
  dialog_choice: (s, item) => item && dialog_run(s, item.VALUE),
  dialog_ok: (s) => dialog_run(s, undefined),
  dialog_cancel: () => PP.ui_set(() => ({ dialog: null })),
  change_theirs: change_answer("theirs"),
  change_ours: change_answer("ours"),
  change_both: change_answer("both"),
  find_run: (s, item) => item && PP.find_pick(s, item.ID),
  find_try: (s, item, e) => PP.find_search(item ? item.NAME : e.label),
  find_message: (s, item) => {
    if (!item) return;
    PP.ui_set(() => ({ sheets: [] }));
    return PP.chat_open(item.CHAT);
  },
  sheets_close: () => PP.sheets_close(),
  sheet_back: () => PP.sheet_close(),
  turn_before: turn_note_run("before"),
  turn_after: turn_note_run("after"),
};

PP.plugin_set({ functions: { CHAT_FNS, DRAWER_FNS, SITE_FNS, APP_FNS } });
