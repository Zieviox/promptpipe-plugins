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

// Another plugin's sheet: its rows as data; a tap finds the row again by its INDEX.
const plugin_sheet_get = (state, make, data) => {
  const sheet = make(state, data || {}) || {};
  return {
    TITLE: sheet.title || "",
    ROWS: (sheet.rows || []).filter(Boolean).map((r, i) => ({
      NAME: r.label || "",
      SUB: r.sub || "",
      TAP: typeof r.run === "function",
      INDEX: i,
    })),
  };
};

const sheet_top_get = (state) => state.ui.sheets[state.ui.sheets.length - 1] || null;

// The top sheet's data; ONE when it's the only one (no ‹ back).
const sheet_data_get = (state) => {
  const top = sheet_top_get(state);
  if (!top || top.name === "find") return {};
  const own = parts_get()[top.name];
  const other = (PP.plugin_sheets || {})[top.name];
  const S = own
    ? own(state, top.data || {})
    : other
      ? plugin_sheet_get(state, other, top.data)
      : { TITLE: top.name, ROWS: [{ NAME: "Not available", SUB: "", TAP: false }] };
  return { ...S, ONE: state.ui.sheets.length < 2 };
};

// The group in sheets.layout that draws the top sheet.
const sheet_group_get = (state) => {
  const top = sheet_top_get(state);
  if (!top) return null;
  if (top.name === "find") return "Find";
  return parts_get()[top.name] ? `Sheet ${top.name}` : "Sheet plugin_sheet";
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
  functions: { sheet_data_get, sheet_group_get, sheet_top_get, section_extras_get },
});
