"use strict";
// The top sheet's data (S) for sheets.layout, from the sheet parts in sheet-data.js,
// profile-data.js, plugin-data.js and info-data.js; other plugins' sheets (PP.plugin_sheets) are
// drawn as rows: a sheet gives { title, rows: [{ label, sub, run }] } and a row with run is a tap.
// The extra rows some Settings sections have are here too (their taps are in sheet-functions.js).
// NOT TESTED, up for refinement (Gtex 2026-11-29: all PP UI on Iske, rushed for the release).

const parts_get = () => ({
  ...PP.sheet_parts_a,
  ...PP.sheet_parts_b,
  ...PP.sheet_parts_c,
  ...PP.sheet_parts_d,
});

// A plugin sheet's row (PLUGINS.md): { label, sub, right, run }; onClick is taken for run.
const item_render = (row) => ({
  label: row.label || "",
  sub: [row.sub, row.right].filter(Boolean).join(" · "),
  run: row.run || row.onClick,
});

// Another plugin's sheet: its rows as data; a tap finds the row again by its INDEX.
const plugin_sheet_get = (state, make, data) => {
  const sheet = make(state, data || {}) || {};
  return {
    TITLE: sheet.title || "",
    ITEMS: (sheet.rows || []).filter(Boolean).map((r, i) => ({
      NAME: item_render(r).label,
      SUB: item_render(r).sub,
      TAP: typeof item_render(r).run === "function",
      INDEX: i,
    })),
  };
};

const sheet_top_get = (state) => state.ui.sheets[state.ui.sheets.length - 1] || null;

// The top sheet's data; ONE when it's the only one (no ‹ back).
const sheet_data_get = (state) => {
  const top = sheet_top_get(state);
  if (!top || top.name === "find" || top.name === "group") return {};
  const own = parts_get()[top.name];
  const other = (PP.plugin_sheets || {})[top.name];
  const S = own
    ? own(state, top.data || {})
    : other
      ? plugin_sheet_get(state, other, top.data)
      : { TITLE: top.name, ITEMS: [{ NAME: "Not available", SUB: "", TAP: false }] };
  return { ...S, ONE: state.ui.sheets.length < 2 };
};

// ---------- which Iske group draws which sheet ----------

// The sheets by their group in the layouts (screen.layout, settings.layout, sheets.layout).
const GROUP_NAMES = {
  settings: "Settings",
  quick: "Quick edit",
  chat: "Chat sheet",
  move: "Move to",
  find: "Find",
  plugins: "Plugins",
  folder: "Folder menu",
  models: "Model and Options",
  provider: "Provider settings",
  profiles: "Profiles",
  profile: "Profile",
  block: "Block",
  block_add: "Add a block",
  text: "Text",
  preview: "What will be sent",
  prompts: "Prompt Library",
  prompt: "Prompt",
  plugin_guide: "Make a plugin with AI",
  plugin: "Plugin",
  plugin_settings: "Plugin settings",
  install: "Make a plugin with AI",
  credentials: "Credentials",
  credential_add: "Add a credential",
  storage_check: "Storage Check",
  log: "Logs",
  log_file: "Log file",
  help: "Shortcuts",
  quick_start: "Quick Start",
  guide: "Guide",
  site_chats: "On the site",
  turn: "Message",
};
const SECTIONS = [
  "Look",
  "Sites",
  "Chats and Storage",
  "Git",
  "Import and Export",
  "Local API",
  "Advanced",
  "Help",
];

// A sheet's group: its own, a section's name, a group the layout opened ("group"), or the
// rows of another plugin's sheet.
const group_of = (entry) => {
  const data = entry.data || {};
  if (entry.name === "section") return data.name;
  if (entry.name === "history") return data.path ? "History" : "All commits";
  if (entry.name === "group") return data.group;
  return GROUP_NAMES[entry.name] || "Plugin sheet";
};

// The sheet a group of the layout opens (a > or >> line): by its name, else the group itself.
const sheet_of_group = (state, group) => {
  const name = Object.keys(GROUP_NAMES).find((k) => GROUP_NAMES[k] === group);
  if (name === "block_add") return { name, data: { id: PP.profile_id_get(state) } };
  if (name) return { name, data: {} };
  if (SECTIONS.includes(group)) return { name: "section", data: { name: group } };
  if (group === "History")
    return { name: "history", data: { path: (PP.chat_get(state) || {}).file } };
  if (group === "All commits") return { name: "history", data: {} };
  return { name: "group", data: { group } };
};

const sheet_group_get = (state) => {
  const top = sheet_top_get(state);
  return top ? group_of(top) : null;
};

// ---------- the Settings sections' extra rows ----------

const EXTRAS = {
  "Chats and Storage": [
    [
      "deep_remove",
      "Remove the old app's nested history folders",
      "Copies the old app made of its chats folder inside itself, hundreds of levels deep",
    ],
    ["folder_move", "Move all chats to another folder…", ""],
    ["files_access", "Allow all files access", "Then restart the app"],
    ["storage_check", "Storage Check", ""],
  ],
  Git: [
    ["push", "Push now", ""],
    ["pull", "Pull", ""],
    ["commits", "All commits", ""],
  ],
  "Local API": [
    ["address", "Address", ""],
    ["token", "API token", ""],
    ["token_new", "Make a new token", "Apps using the old one need the new one"],
  ],
  Advanced: [
    [
      "first_launch",
      "Reset to first launch",
      "Shows the welcome again. Chats, profiles and plugins stay.",
    ],
    ["safe_mode", "", ""],
    [
      "logs",
      "Logs",
      "Every notice and error, failed sends, site problems; the core's log and crash record",
    ],
    ["service_stop", "Stop background service", ""],
    ["version", "Version", ""],
  ],
  Help: [
    ["shortcuts", "Shortcuts", ""],
    ["quick_start", "Quick Start", ""],
  ],
};

// Lines that say something of the State (the address, the token, safe mode, the version).
const extra_text_get = (state, id, name, sub) => {
  const address = `http://127.0.0.1:${state.app.port || 7790}/v1`;
  if (id === "address") return [name, address];
  if (id === "token") return [name, state.ui.token || "••••  · Show or Copy"];
  if (id === "safe_mode")
    return [state.app.safe_mode ? "Leave safe mode" : "Restart in safe mode", sub];
  if (id === "version") return [name, state.app.version || "?"];
  return [name, sub];
};

const section_extras_get = (state, name) => {
  if (name === "Import and Export")
    return PP.COMMANDS.filter((c) => c.place === "Settings › Import and Export").map((c) => ({
      NAME: c.label,
      SUB: "",
      ID: `command:${c.id}`,
    }));
  return (EXTRAS[name] || []).map(([id, label, sub]) => {
    const [NAME, SUB] = extra_text_get(state, id, label, sub);
    return { NAME, SUB, ID: id };
  });
};

PP.plugin_set({
  functions: {
    item_render,
    sheet_data_get,
    sheet_group_get,
    sheet_top_get,
    section_extras_get,
    group_of,
    sheet_of_group,
  },
});
