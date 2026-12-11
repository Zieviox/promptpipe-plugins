"use strict";
// The top sheet's data (S) for sheets.layout, from the sheet parts in sheet-data.js,
// profile-data.js, plugin-data.js and info-data.js. Another plugin's sheet is a group of its own
// layout, opened by the group's name (PP.sheet_open("Sub-chats", data)); its data comes from the
// plugin's screen.data (mount.js).
// The extra rows some Settings sections have are here too (their taps are in sheet-functions.js).
// NOT TESTED, up for refinement (Gtex 2026-11-29: all PP UI on Iske, rushed for the release).

const parts_get = () => ({
  ...PP.sheet_parts_a,
  ...PP.sheet_parts_b,
  ...PP.sheet_parts_c,
  ...PP.sheet_parts_d,
});

const sheet_top_get = (state) => state.ui.sheets[state.ui.sheets.length - 1] || null;

// The top sheet's data; ONE when it's the only one (no ‹ back). A plugin's sheet has none here.
const sheet_data_get = (state) => {
  const top = sheet_top_get(state);
  const own = top && parts_get()[top.name];
  return own ? { ...own(state, top.data || {}), ONE: state.ui.sheets.length < 2 } : {};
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
  composer: "Message box",
};
const SECTIONS = [
  "Appearance",
  "Chats and Storage",
  "Git",
  "Import and Export",
  "Local API",
  "Troubleshooting",
  "Help",
];

// A sheet's group: its own, a section's name, a group the layout opened ("group"), else the
// group named like the sheet (a plugin's own layout group).
const group_of = (entry) => {
  const data = entry.data || {};
  if (entry.name === "section") return data.name;
  if (entry.name === "history") return data.path ? "History" : "All commits";
  if (entry.name === "group") return data.group;
  return GROUP_NAMES[entry.name] || entry.name;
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
  Troubleshooting: [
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
    return PP.COMMANDS.filter((c) => c.place === "Settings › Advanced › Import and Export").map(
      (c) => ({
        NAME: c.label,
        SUB: "",
        ID: `command:${c.id}`,
      }),
    );
  return (EXTRAS[name] || []).map(([id, label, sub]) => {
    const [NAME, SUB] = extra_text_get(state, id, label, sub);
    return { NAME, SUB, ID: id };
  });
};

PP.plugin_set({
  functions: {
    sheet_data_get,
    sheet_group_get,
    sheet_top_get,
    section_extras_get,
    group_of,
    sheet_of_group,
  },
});
