"use strict";
// The names the playground's PP layouts read (screen.layout's Chat sheet, Move to, Site menu,
// Site view, Quick edit, Edit profile; settings.layout's Settings, sections and Plugins), from
// the State. A section's names are its settings' keys: LOOK.STAY_AT_BOTTOM is
// look.stay_at_bottom (a choice by its label, a switch, a number, a text).
// NOT TESTED, up for refinement (Gtex 2026-11-29: all PP UI on Iske, rushed for the release).

const folder_of = (file) => (file.includes("/") ? file.slice(0, file.lastIndexOf("/")) : "");
const TOP = "Top level (no folder)";

const SECTION_KEYS = ["look", "sites", "storage", "git", "import", "help"];

// Every shown setting under its section's name: { LOOK: { MODE: "As the system", … }, … }.
const settings_data_get = (state) =>
  state.schemas.settings
    .filter((d) => !d.hidden && SECTION_KEYS.includes(d.key.split(".")[0]))
    .reduce((all, d) => {
      const [section, name] = d.key.toUpperCase().split(".");
      const value = PP.setting_get(state, d.key);
      const choice = d.type === "choice" && PP.choices_get(state, d).find((c) => c.value === value);
      const typed = PP.typed_get(state, `setting:${d.key}`, value ?? "");
      const shown =
        d.type === "choice" ? (choice ? choice.label : "") : d.type === "text" ? typed : value;
      return { ...all, [section]: { ...(all[section] || {}), [name]: shown } };
    }, {});

const chat_part_get = (state) => {
  const chat = PP.chat_get(state);
  const sheet = PP.sheet_parts_a.chat(state);
  const site = PP.sites_get(state, chat).find((s) => s.ON);
  if (!chat) return { NAME_EDIT: "", TAGS: [], SITE: site ? site.NAME : "", COMMITS: [] };
  const folder = folder_of(chat.file);
  const commits = PP.load_get(state, `history:${chat.file}`, () =>
    PP.call_send("commit_list", {
      folder: PP.setting_get(state, "storage.chats_folder"),
      path: chat.file,
      count: 200,
    }),
  );
  return {
    ...sheet,
    NAME_EDIT: PP.typed_get(state, "rename", chat.name),
    TAGS: (chat.tags || []).map((t) => `#${t}`),
    FOLDER: folder || TOP,
    SITE: site ? site.NAME : "",
    COMMITS: (Array.isArray(commits) ? commits : []).map((c) => ({
      NAME: c.message,
      TIME: new Date(c.time).toLocaleString(),
    })),
  };
};

const profile_part_get = (state) => {
  const chat = PP.chat_get(state);
  const quick = PP.profile_get(state, chat);
  const editing = PP.sheet_parts_c.plugins(state, {});
  const blocks = PP.blocks_get(state, quick, chat).filter((b) => !b.IS_MESSAGE);
  return {
    PROFILE: {
      NAME: PP.typed_get(state, "profile_name", editing.PROFILE),
      ID: editing.PROFILE_ID,
      BLOCKS: editing.BLOCKS,
    },
    QUICK_PROFILE: quick.name,
    BLOCKS: blocks.map((b) => ({ ...b, HELP: b.SUB })),
    PROFILES: state.config.profiles.map((p) => p.name),
    PROFILE_DOT: PP.raw_get(state),
  };
};

// The Plugins screen: the playground's names over plugin-data.js's.
const FILTERS = [
  ["all", "All"],
  ["provider", "AI sites"],
  ["plugin", "Message plugins"],
  ["theme", "Themes"],
  ["passive", "Tools"],
];
const plugins_part_get = (state) => {
  const sheet =
    (PP.sheet_top_get(state) || {}).name === "plugins" ? PP.sheet_top_get(state).data : {};
  const filter = sheet.filter || "all";
  const p = PP.sheet_parts_c.plugins(state, { filter });
  return {
    PLUGINS: {
      TAB: sheet.tab === "catalogue" ? "Library" : "Profile",
      FILTER: (FILTERS.find(([k]) => k === filter) || FILTERS[0])[1],
    },
    UPDATE_COUNT: Number(p.UPDATES || 0),
    UPDATE_TEXT: p.UPDATES ? `${p.UPDATES_TEXT} available` : "",
    INSTALLED: p.INSTALLED,
    OFFERS: p.OFFERS,
    FAILED: p.FAILED.map((f) => ({ NAME: f.NAME, ERROR: f.SUB })),
    SOURCES: p.SOURCES.map((s) => ({ ...s, URL: s.NAME, KEY: s.SUB })),
    RUNTIME: p.RUNTIME,
  };
};

const site_part_get = (state) => ({
  SITE_LIST: PP.sites_get(state, PP.chat_get(state)),
  PAGES: PP.site_pages_get(state),
});

const playground_data_get = (state) => {
  const app = state.app || {};
  const turns = PP.turns_shown(state, state.ui.chat);
  const last = turns[turns.length - 1];
  return {
    ...settings_data_get(state),
    ...profile_part_get(state),
    ...plugins_part_get(state),
    ...site_part_get(state),
    CHAT: chat_part_get(state),
    MOVE_TO: [TOP, ...PP.folder_list(state)],
    FULL_TEXT: last ? last.sent || "" : "",
    THEMES: PP.choices_get(state, { key: "", choices_from: "themes" }).map((c) => c.label),
    API: {
      ADDRESS: `http://127.0.0.1:${app.port || 7790}/v1`,
      TOKEN: state.ui.token || "••••  · Show or Copy",
      FOLDER: PP.typed_get(state, "setting:api.folder", PP.setting_get(state, "api.folder") || ""),
    },
    SAFE_MODE_LABEL: app.safe_mode ? "Leave safe mode" : "Restart in safe mode",
    PLUGIN_ROWS: PP.section_extras_get(state, "Import and Export").map((r) => ({
      LABEL: r.NAME,
      ID: r.ID,
    })),
  };
};

PP.plugin_set({ functions: { playground_data_get, PLAYGROUND_FILTERS: FILTERS, TOP_LEVEL: TOP } });
