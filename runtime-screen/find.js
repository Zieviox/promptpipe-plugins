"use strict";
// Find (UC18): chats, functions (the commands) and settings by name, and messages by their text,
// as the data of screen.layout's Find; a pick opens the chat, the setting's section or runs the
// function. Moved from the old lists.js.
// NOT TESTED, up for refinement (Gtex 2026-11-29: all PP UI on Iske, rushed for the release).

const TRY = ["model", "profile", "plugin", "prompt", "export", "folder"];

// Ranked by where each word falls: the name's start 4, a later word's start 3, inside 2, the
// place 1; commands before chats when tied.
const score = (entry, words) =>
  words.reduce((sum, w) => {
    const name = entry.label.toLowerCase();
    if (name.startsWith(w)) return sum + 4;
    if (name.split(/\s+/).some((x) => x.startsWith(w))) return sum + 3;
    if (name.includes(w)) return sum + 2;
    return sum + ((entry.place || "").toLowerCase().includes(w) ? 1 : 0);
  }, 0);
const result_compare = (words) => (a, b) =>
  score(b, words) - score(a, words) || (a.chat ? 1 : 0) - (b.chat ? 1 : 0);

// 40 characters before the first match, 140 after.
const snippet_build = (text, words) => {
  const lower = text.toLowerCase();
  const hits = words.map((w) => lower.indexOf(w)).filter((i) => i >= 0);
  const at = Math.max(0, Math.min(...hits, text.length));
  const start = Math.max(0, at - 40);
  const end = at + 140 < text.length ? "…" : "";
  return `${start ? "…" : ""}${text.slice(start, at + 140)}${end}`;
};

// Your last picks in Find, kept on this device (a convenience: it can be empty).
const recent_get = () => {
  try {
    return JSON.parse(localStorage.getItem("pp:find_recent") || "[]");
  } catch {
    return [];
  }
};
const recent_add = (entry) => {
  try {
    const list = [{ id: entry.id }, ...recent_get().filter((r) => r.id !== entry.id)];
    localStorage.setItem("pp:find_recent", JSON.stringify(list.slice(0, 4)));
  } catch {
    // storage blocked: Find just shows no recent picks
  }
};

// Where a setting's section is on the Settings page: four on show, the rest under Advanced.
const SHOWN = ["Profiles", "Plugins", "Prompt Library", "Provider settings"];
const section_path_get = (section) =>
  SHOWN.includes(section) ? `Settings › ${section}` : `Settings › Advanced › ${section}`;

// Everything Find knows: chats, functions (the commands) and settings, each with where it lives.
const find_entries = (state) => [
  ...state.chats.map((c) => ({ id: c.id, label: c.name, place: "Chat", chat: c })),
  ...[...PP.COMMANDS, ...(PP.plugin_commands || [])],
  ...(state.schemas.settings || [])
    .filter((d) => d.section && !d.hidden)
    .map((d) => ({
      id: `setting:${d.key}`,
      label: d.label,
      place: section_path_get(d.section),
      setting: d,
    })),
];

const entry_item = (e) => ({ ID: e.id, NAME: e.label, PLACE: e.place || "", KEY: e.key || "" });

const messages_build = (state, text, query) => {
  const found = text.length >= 2 ? state.ui.find_results || [] : [];
  const words = [...query.words, ...query.phrases];
  return found.slice(0, 200).map((m) => {
    const chat = state.chats.find((c) => c.id === m.chat) || { name: "?" };
    return {
      NAME: `${chat.name} · ${(m.turn.at || "").slice(0, 16).replace("T", " ")}`,
      SUB: snippet_build(`${m.turn.message} ⟶ ${m.turn.reply}`, words),
      SNIPPET: snippet_build(`${m.turn.message} ⟶ ${m.turn.reply}`, words),
      CHAT: m.chat,
    };
  });
};

const find_data_get = (state) => {
  const text = state.ui.find_query || "";
  const query = PP.query_parse(text);
  const words = query.words;
  const entries = find_entries(state);
  const matches = (e) =>
    words.length && words.every((w) => `${e.label} ${e.place || ""}`.toLowerCase().includes(w));
  const found = entries.filter(matches).sort(result_compare(words));
  const messages = messages_build(state, text, query);
  const ids = recent_get().map((r) => r.id);
  return {
    QUERY: text,
    RECENT: entries.filter((e) => ids.includes(e.id)).map(entry_item),
    TRY: TRY.map((w) => ({ NAME: w })),
    CHATS: found
      .filter((e) => e.chat)
      .slice(0, 8)
      .map(entry_item),
    FUNCTIONS: found
      .filter((e) => !e.chat && !e.setting)
      .slice(0, 25)
      .map(entry_item),
    SETTINGS: found
      .filter((e) => e.setting)
      .slice(0, 15)
      .map(entry_item),
    MESSAGES_TEXT: messages.length ? `Messages (${messages.length})` : "",
    MESSAGES: messages,
  };
};

// A pick: a chat opens; a setting opens its section; a function runs. Find closes first.
const find_pick = (state, id) => {
  const entry = find_entries(state).find((e) => e.id === id);
  if (!entry) return;
  recent_add(entry);
  PP.ui_set(() => ({ sheets: [] }));
  if (entry.chat) return PP.chat_open(entry.chat.id);
  if (entry.setting)
    return PP.ui_set(() => ({
      sheets: [{ name: "settings", data: {} }, PP.sheet_of_group(state, entry.setting.section)],
    }));
  return PP.command_run(entry.id);
};

// Typing in Find: the names at once, the messages shortly after (a timer handle, not data).
let find_timer = 0;
const find_search = (text) => {
  PP.ui_set(() => ({ find_query: text }));
  clearTimeout(find_timer);
  find_timer = setTimeout(async () => {
    const results =
      text.length >= 2
        ? await PP.chat_find(PP.state_get(), text).catch(
            PP.error_log("Find: searching the chats", []),
          )
        : [];
    PP.ui_set(() => ({ find_results: results }));
  }, 120);
};

PP.plugin_set({
  functions: { find_data_get, find_pick, find_search, snippet_build, result_compare },
});
