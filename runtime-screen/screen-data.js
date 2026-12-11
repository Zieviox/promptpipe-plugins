"use strict";
/* global markdownit */
// The chat screen and the Chats drawer as Iske's data (screen.layout): the State turned into the
// names the layout reads. The rest of the screen's data is in app-data.js and sheet-data.js.
// NOT TESTED, up for refinement (Gtex 2026-11-29: all PP UI on Iske, rushed for the release).

const md_lib = markdownit({ html: false, linkify: true, breaks: true });
md_lib.renderer.rules.fence = (
  (fence) => (tokens, i, options, env, self) =>
    fence(tokens, i, options, env, self).replace(
      "<pre>",
      '<pre><button class="code-copy">Copy</button>',
    )
)(md_lib.renderer.rules.fence);
// Iske's Markdown wrapper speaks marked + DOMPurify; markdown-it with html off escapes HTML itself.
const ISKE_MD = {
  marked: { parse: (s) => md_lib.render(s), parseInline: (s) => md_lib.renderInline(s) },
  purify: { sanitize: (s) => s },
};

// The types of log entry that count as errors (marked, and a dot on ☰ while unseen).
const LOG_ERRORS = ["error", "send", "site", "history"];

const clock = (iso) =>
  iso
    ? new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false })
    : "";

// A list's time (Telegram, Gmail): the clock today, else the day and month.
const day_time = (iso) =>
  !iso || new Date(iso).toDateString() === new Date().toDateString()
    ? clock(iso)
    : new Date(iso).toLocaleDateString([], { day: "numeric", month: "short" });

const plugin_get = (state, chat) =>
  state.plugins.find((p) => p.id === PP.provider_get(state, chat)) || null;

// The site's dot: ready (green), busy (pulsing), off (amber), none (red), as the old header's.
const site_state_get = (state, chat) => {
  const page = state.pages.find((p) => p.provider === PP.provider_get(state, chat));
  if (state.sends.some((s) => s.chat === (chat && chat.id) && s.status === "sending"))
    return "busy";
  if (!page) return state.pages.length ? "off" : "none";
  return page.status === "ready" ? "ready" : page.status === "failed" ? "none" : "off";
};

const thinking_label_build = (text, ms, live) => {
  if (!text) return "";
  const secs = Math.max(1, Math.round((ms || 0) / 1000));
  return live ? `Thinking · ${secs} s` : ms ? `Thought for ${secs} s` : "Thought";
};

// A send on its way, queued or failed, as the turn it will be: a reply being written is the
// finished reply with loading, not a look of its own (Gtex 2026-12-11). `send` keeps what only a
// send has.
const send_turn_get = (send, model) => ({
  id: send.id,
  chat: send.chat,
  at: send.at,
  message: send.message || "",
  reply: send.reply || "",
  thinking: send.thinking || "",
  thought_ms: PP.thought_ms_get(send),
  model,
  send,
});

// What a send adds to the reply: loading (the busy dot where the text goes until it comes;
// waiting to send, the idle one), and the failed or queued buttons.
const send_state_get = (send, site) =>
  send
    ? {
        SOURCE: "send",
        BUSY: send.reply ? "" : { sending: "busy", queued: "idle" }[send.status] || "",
        FAILED: send.status === "failed",
        QUEUED: send.status === "queued" && !send.force,
        PROBLEM: send.status === "failed" ? PP.error_words(send.error, site) : "",
      }
    : { SOURCE: "turn", SAVED: true };

// Your message, then the reply, for a saved turn or a send shown as one.
const turn_item_build = (state, turn, site) => {
  const versions = turn.send ? { list: [] } : PP.versions_get(state, turn);
  const many = versions.list.length > 1;
  const live = !!(turn.send && turn.send.status === "sending" && !turn.reply);
  const reply = {
    ROLE: "reply",
    ID: turn.id,
    SITE: turn.model ? `${site} · ${turn.model}` : site,
    TEXT: turn.reply || "",
    THINKING: turn.thinking || "",
    TIME: clock(turn.at),
    THINK_LABEL: thinking_label_build(turn.thinking, turn.thought_ms, live),
    VERSION_TEXT: many ? `${versions.index + 1}/${versions.list.length}` : "",
    TAGS: (turn.tags || []).map((t) => ({ NAME: `#${t}` })),
    PROBLEM: turn.error ? "This reply was cut short. The site may have the rest." : "",
    ...send_state_get(turn.send, site),
  };
  const source = turn.send ? "send" : "turn";
  return [{ ROLE: "user", ID: turn.id, SOURCE: source, TEXT: turn.message || "" }, reply];
};

// What plugins add before and after a turn (a sub-chat's divider, a note): their `turn_render`
// hooks give { before, after }, each { text, run }; the text goes on the turn's items.
const turn_notes_get = (state, chat, turns, index) => {
  const hooks = state.plugins.map((p) => PP.hook_get(p.id, "turn_render")).filter(Boolean);
  const ctx = { chat, turns, index };
  return hooks
    .map((h) => h(turns[index], ctx) || {})
    .reduce((n, h) => ({ before: n.before || h.before, after: n.after || h.after }), {});
};

// Appearance › Quick actions under replies: open on the newest reply only, on every reply, or on none.
// The footer (⋯, version arrows, time) shows on every reply; ACTIONS only says if it starts open.
const actions_on = (state, i, count) => {
  const mode = PP.setting_get(state, "appearance.quick_actions");
  return mode === "every" || (mode !== "off" && i === count - 1);
};

// Plugins' notes go on saved turns only; the sends come after them.
const turn_items_build = (state, chat, turns, site) => {
  const saved = turns.filter((t) => !t.send);
  return turns.flatMap((t, i) => {
    const [mine, reply] = turn_item_build(state, t, site);
    const notes = chat && !t.send ? turn_notes_get(state, chat, saved, i) : {};
    return [
      { ...mine, BEFORE: (notes.before && notes.before.text) || "", INDEX: i },
      {
        ...reply,
        AFTER: (notes.after && notes.after.text) || "",
        INDEX: i,
        ACTIONS: actions_on(state, i, turns.length),
      },
    ];
  });
};

const messages_get = (state) => {
  const id = state.ui.chat;
  const chat = PP.chat_get(state);
  const plugin = plugin_get(state, chat);
  const site = plugin ? plugin.manifest.name : "AI";
  const model = chat ? PP.model_get(state, chat) : "";
  const sends = state.sends.filter((s) => s.chat === id && s.chat);
  const turns = [...PP.turns_shown(state, id), ...sends.map((s) => send_turn_get(s, model))];
  return turn_items_build(state, chat, turns, site);
};

// ---------- the Chats drawer ----------

const pinned_get = (state) =>
  (state.folders.find((f) => f.id === "") || { pinned: [] }).pinned || [];
const file_folder_get = (file) => (file.includes("/") ? file.slice(0, file.lastIndexOf("/")) : "");

const chat_status_format = (state, chat) => {
  if (state.sends.some((s) => s.chat === chat.id && s.status === "failed")) return "Didn't send";
  if (state.sends.some((s) => s.chat === chat.id && s.status === "sending")) return "Replying…";
  if (state.ui.unseen[chat.id]) return "Reply ready";
  return (chat.tags || []).map((t) => `#${t}`).join(" ");
};

const chat_item_build = (state, chat) => ({
  ID: chat.id,
  NAME: chat.name,
  SUB: chat_status_format(state, chat),
  STATUS: chat_status_format(state, chat).startsWith("#") ? "" : chat_status_format(state, chat),
  TAGS_TEXT: (chat.tags || []).map((t) => `#${t}`).join(" "),
  WHEN: day_time(chat.updated),
  // Marked (M3 active indicator): the open chat, or while picking, the picked ones.
  MARK: state.ui.selection.on
    ? state.ui.selection.ids.includes(chat.id)
    : chat.id === state.ui.chat,
});

// A folder's chats in its own order (the Folder record's, set by dragging), then the rest newest
// first.
const chats_in = (state, path, pinned) => {
  const order = (state.folders.find((f) => f.id === path) || { order: [] }).order || [];
  const at = (c) => (order.includes(c.id) ? order.indexOf(c.id) : Infinity);
  return state.chats
    .filter((c) => file_folder_get(c.file) === path && !pinned.includes(c.id))
    .sort((a, b) => at(a) - at(b) || (b.updated || "").localeCompare(a.updated || ""))
    .map((c) => chat_item_build(state, c));
};

// A folder and the folders inside it (the layout's Folder group uses itself, one level each).
const folder_item_build = (state, path) => {
  const prefix = `${path}/`;
  const all = [
    ...new Set([
      ...state.chats.map((c) => file_folder_get(c.file)),
      ...state.folders.map((f) => f.id),
    ]),
  ];
  const kids = [
    ...new Set(
      all
        .filter((f) => f.startsWith(prefix))
        .map((f) => prefix + f.slice(prefix.length).split("/")[0]),
    ),
  ];
  const chats = chats_in(state, path, pinned_get(state));
  const folders = kids.sort().map((f) => folder_item_build(state, f));
  return {
    PATH: path,
    NAME: path.split("/").pop(),
    CHATS: chats,
    FOLDERS: folders,
    COUNT: folders.reduce((n, f) => n + f.COUNT, chats.length),
  };
};

// The chats whose name or tags hold what's typed in the drawer's search.
const found_get = (state, query) =>
  state.chats
    .filter((c) =>
      `${c.name} ${(c.tags || []).map((t) => `#${t}`).join(" ")}`.toLowerCase().includes(query),
    )
    .map((c) => chat_item_build(state, c));

const drawer_get = (state) => {
  const pinned = pinned_get(state);
  const query = (state.ui.query || "").toLowerCase();
  const top = [
    ...new Set([
      ...state.chats.map((c) => file_folder_get(c.file)),
      ...state.folders.map((f) => f.id),
    ]),
  ]
    .filter((f) => f && !f.includes("/"))
    .sort();
  const sel = state.ui.selection;
  return {
    UI: { QUERY: state.ui.query || "", SELECTING: sel.on, MOVING: !!state.ui.moving },
    TAGS: [...new Set(state.chats.flatMap((c) => c.tags || []))]
      .sort()
      .slice(0, 12)
      .map((t) => `#${t}`),
    FOUND: query ? found_get(state, query) : [],
    PINNED: pinned
      .map((id) => state.chats.find((c) => c.id === id))
      .filter(Boolean)
      .map((c) => chat_item_build(state, c)),
    FOLDERS: top.map((f) => folder_item_build(state, f)),
    LOOSE: chats_in(state, "", pinned),
    SEL_TEXT: `${sel.ids.length} picked`,
  };
};

// ---------- State → data ----------

const sites_get = (state, chat) =>
  state.plugins
    .filter((p) => (p.manifest.tags || []).includes("provider"))
    .map((p) => ({
      ID: p.id,
      NAME: p.manifest.name,
      STATE: site_state_get(state, { own: { provider: p.id } }),
      MODEL: PP.model_get(state, { own: { provider: p.id } }) || "Model as the site has it",
      ON: p.id === PP.provider_get(state, chat),
    }));

const data_get = (state) => {
  const chat = PP.chat_get(state);
  const plugin = plugin_get(state, chat);
  const model = PP.model_get(state, chat);
  const draft = PP.draft_get(state);
  const busy = state.sends.some(
    (s) => s.chat === state.ui.chat && s.chat && ["waiting", "sending"].includes(s.status),
  );
  const log = state.log || { entries: [], seen_at: "" };
  return {
    TITLE: chat ? chat.name : "New chat",
    // The model alone (Gemini's "Gemini Flash ▾") so the title keeps its room: the provider is
    // named above every reply and in the menu this opens.
    SITE_PILL: [model || (plugin ? plugin.manifest.name : "No provider")],
    SITE_STATE: site_state_get(state, chat),
    UNREAD: Object.values(state.ui.unseen || {}).some(Boolean),
    LOG_ERROR: log.entries.some((e) => LOG_ERRORS.includes(e.type) && e.at > (log.seen_at || "")),
    HELP_BUTTON: !!PP.setting_get(state, "help.button"),
    MESSAGES: messages_get(state),
    DRAFT: draft.text,
    EDITING: !!(draft.replaces && state.turns.find((t) => t.id === draft.replaces)),
    STOP: busy && !draft.text.trim(),
    UPDATES: ((state.catalogue && state.catalogue.updates) || []).length,
    ...drawer_get(state),
  };
};

PP.plugin_set({
  functions: {
    LOG_ERRORS,
    chat_screen_data_get: data_get,
    sites_get,
    iske_md: ISKE_MD,
    turn_notes_get,
    md_render: (t) => md_lib.render(t || ""),
  },
});
