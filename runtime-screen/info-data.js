"use strict";
// The reading sheets' data (sheets.layout): the storage check, history, logs, a log file, help,
// Quick Start and its guides, the site's chats and a message's sheet. Ported from the old sheets.js.
// NOT TESTED, up for refinement (Gtex 2026-11-29: all PP UI on Iske, rushed for the release).

// The guides: each is a "+ gd" group of screen.layout, by its title; help.seen keeps the ids.
const GUIDES = [
  { id: "welcome", title: "Welcome", tips: 4 },
  { id: "profiles", title: "Profiles and blocks", tips: 2 },
  { id: "site", title: "The AI Page", tips: 1 },
];

const LOG_TYPES = [
  ["all", "All"],
  ["errors", "Errors"],
  ["send", "Sends"],
  ["site", "Sites"],
  ["history", "History"],
  ["import", "Imports"],
  ["notice", "Notices"],
];

const TOUCH = [
  "Swipe a reply right: quote it",
  "Swipe a reply left: copy it",
  "Press and hold a chat: select",
  "Drag a grip: reorder",
  "Back: closes what is on top",
];

const storage_check_get = (state) => {
  const tests = PP.load_get(state, "storage_check", () => PP.call_send("storage_verify", {}));
  return {
    TITLE: "Storage Check",
    TESTS: (tests || [{ name: "Checking…", ok: true }]).map((s) => ({
      NAME: `${s.ok ? "✓" : "✕"} ${s.name}`,
      SUB: s.why || "",
    })),
  };
};

const history_get = (state, { path }) => {
  const folder = PP.setting_get(state, "storage.chats_folder");
  const read = () => PP.call_send("commit_list", { folder, path, count: path ? 200 : 30 });
  const commits = PP.load_get(state, `history:${path || ""}`, read);
  return {
    TITLE: "History",
    LOADED: commits !== undefined,
    COMMITS: (commits && commits.error ? [] : commits || []).map((c) => ({
      NAME: c.message,
      SUB: `${new Date(c.time).toLocaleString()} · ${c.id}`,
    })),
  };
};

// The log's entries of the type picked (ui.log_type), newest first.
const log_shown_get = (state) => {
  const log = state.log || { entries: [], seen_at: "" };
  const type = state.ui.log_type || "all";
  const errors = PP.LOG_ERRORS;
  return log.entries
    .filter(
      (e) => type === "all" || e.type === type || (type === "errors" && errors.includes(e.type)),
    )
    .slice()
    .reverse();
};

const log_text_build = (shown) =>
  shown
    .map(
      (e) =>
        `${new Date(e.at).toLocaleString()} · ${e.type}: ${e.text}${e.detail ? `\n  ${e.detail}` : ""}`,
    )
    .join("\n");

const log_get = (state) => {
  const type = state.ui.log_type || "all";
  return {
    TITLE: "Logs",
    TYPES: LOG_TYPES.map(([, l]) => ({ NAME: l })),
    TYPE: (LOG_TYPES.find(([k]) => k === type) || LOG_TYPES[0])[1],
    ENTRIES: log_shown_get(state)
      .slice(0, 200)
      .map((e) => ({
        TEXT: e.text,
        WHEN: `${new Date(e.at).toLocaleString()} · ${e.type}`,
        DETAIL: e.detail || "",
        ERROR: PP.LOG_ERRORS.includes(e.type),
      })),
  };
};

const log_file_get = (state, { root, path, title }) => {
  const file = PP.load_get(state, `file:${root}:${path}`, () =>
    PP.call_send("file_read", { root, path }).then((f) => (f[0] ? f[0].data : "")),
  );
  const text =
    typeof file === "string" ? file || "Empty, or not there yet." : file ? file.error : "…";
  return { TITLE: title, TEXT: text.length > 60000 ? `…${text.slice(-60000)}` : text };
};

const help_get = () => ({
  TITLE: "Shortcuts and Help",
  KEYS: PP.COMMANDS.filter((c) => c.key).map((c) => ({ NAME: c.label, KEY: c.key })),
  TOUCH: TOUCH.map((t) => ({ NAME: t })),
});

const quick_start_get = (state) => {
  const seen = PP.setting_get(state, "help.seen") || [];
  return {
    TITLE: "Quick Start",
    GUIDES: GUIDES.map((g) => ({
      NAME: g.title,
      SUB: `${PP.plural(g.tips, "tip")} · ${seen.includes(g.id) ? "Seen" : "New"}`,
      ID: g.id,
    })),
  };
};

const guide_get = (state, { name }) => {
  const text = PP.load_get(state, `guide:${name}`, () =>
    fetch(`/docs/${name}`).then((r) => (r.ok ? r.text() : "Guide not found.")),
  );
  return { TITLE: name.replace(".md", ""), TEXT: typeof text === "string" ? text : "Loading…" };
};

const site_chats_get = (state) => {
  const page = state.pages[0];
  const read = () => (page ? PP.call_send("site_chat_list", { page: page.id }) : []);
  const chats = PP.load_get(state, "site_chats", read);
  return {
    TITLE: "On the site",
    ERROR: (chats && chats.error) || "",
    LOADED: chats !== undefined,
    CHATS: (Array.isArray(chats) ? chats : []).map((c) => ({ NAME: c.name, URL: c.url })),
  };
};

// How the reply came in, in numbers (never text), for finding where live updates stop.
const live_build = (turn) => {
  const d = turn.diagnostics || {};
  if (!d.log) return "";
  const rows = d.log.map(
    (e) =>
      `${String(e.at_s).padStart(4)} s  reply ${String(e.reply_length).padStart(5)}  thinking ${String(e.thinking_length).padStart(5)}${e.thinking_from ? ` (from ${e.thinking_from})` : ""}  stop ${e.stop ? "yes" : "no "}  hidden ${e.hidden ? "yes" : "no"}`,
  );
  const drawn = (PP.ui_get().draws || {})[turn.id];
  const head = `Updates: the page sent ${d.sent}, the app got ${d.got}${drawn === undefined ? "" : `, the screen drew ${drawn} times`}`;
  return [head, ...rows].join("\n");
};

// The Message page of a saved reply, or of one on its way (WRITING: what needs the saved reply,
// Run the reply plugins again and Delete, is not there; D11).
const turn_get = (state, { id }) => {
  const turn = PP.turn_view_get(state, id);
  if (!turn) return { TITLE: "Message", COMMANDS: [] };
  return {
    TITLE: "Message",
    WRITING: !!turn.send,
    THINKING: !!turn.thinking,
    COMMANDS: (PP.plugin_commands || [])
      .filter((c) => c.place === "Reply")
      .map((c) => ({ NAME: c.label, ID: c.id })),
    SENT_WITH: (turn.blocks || []).join(", ") || "Your message only",
    NOTES: (turn.notes || []).join("\n"),
    LIVE: live_build(turn),
    SENT: turn.sent || "",
    RECEIVED: turn.received || "",
  };
};

PP.plugin_set({
  functions: {
    GUIDES,
    LOG_TYPES,
    log_shown_get,
    log_text_build,
    live_build,
    sheet_parts_d: {
      storage_check: storage_check_get,
      history: history_get,
      log: log_get,
      log_file: log_file_get,
      help: help_get,
      quick_start: quick_start_get,
      guide: guide_get,
      site_chats: site_chats_get,
      turn: turn_get,
    },
  },
});
