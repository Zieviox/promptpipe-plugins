"use strict";
// The profile sheets' data (sheets.layout): Quick Edit, profiles, a profile, a block, adding a
// block, the prompt library and a prompt. Ported from the old sheets.js.
// NOT TESTED, up for refinement (Gtex 2026-11-29: all PP UI on Iske, rushed for the release).

// Every N messages and at depth N are the Reminders plugin's (D42).
const SENDS = [
  ["every", "Every message"],
  ["first", "First message of a site chat"],
  ["off", "Off"],
];
const SCOPES = [
  ["above", "Everything above it"],
  ["message", "Only your message"],
  ["picked", "Only the blocks I pick"],
];
const label_of = (pairs, value) => (pairs.find(([v]) => v === value) || pairs[0])[1];

const block_type_format = (b) =>
  b.type === "message" ? "Your text goes here" : b.type === "prompt" ? "System prompt" : "Plugin";

// A profile's blocks in order; ON is the chat's own toggle (with a chat) or the block's own.
const blocks_get = (state, profile, chat) =>
  state.config.blocks
    .filter((b) => b.profile === profile.id)
    .map((b) => ({
      ID: b.id,
      NAME: PP.block_name_get(state, b),
      SUB: block_type_format(b),
      ON: chat ? !!PP.block_on_get(state, chat, b) : b.on !== false,
      IS_MESSAGE: b.type === "message",
    }));

const profiles_list_get = (state) => state.config.profiles.map((p) => ({ NAME: p.name, ID: p.id }));

// What the context limit did to the chat's last message (D43): its turn's `limit`, or null.
const limit_last_get = (state, chat) => {
  const last = chat && PP.turns_shown(state, chat.id).slice(-1)[0];
  const limit = last && last.limit;
  return limit && (limit.cut || limit.over) ? limit : null;
};

// The Context limit line in Quick edit: the limit of the chat's profile, from the plugin that
// answers `limit_get`, and what it did to the last message.
const limit_summary_get = (state, chat) => {
  const plugin = state.plugins.find((p) => PP.hook_get(p.id, "limit_get"));
  if (!plugin) return { HERE: false };
  const { max } = PP.hook_get(plugin.id, "limit_get")(null, { chat }) || {};
  const n = (x) => x.toLocaleString("en");
  const last = limit_last_get(state, chat);
  const did = last && [last.cut && `${n(last.cut)} shorter`, last.over && `${n(last.over)} over`];
  const after = did ? `. Last message: ${did.filter(Boolean).join(", ")}` : "";
  return {
    HERE: true,
    PLUGIN: plugin.id,
    TEXT: `${max ? `${n(max)} characters` : "No limit"}${after}`,
  };
};

const quick_get = (state, data) => {
  const chat = PP.chat_get(state);
  const profile = PP.profile_get(state, chat);
  const own = Object.keys((chat && chat.own && chat.own.toggles) || {});
  const raw = PP.raw_get(state);
  return {
    TITLE: profile.name,
    NAME_EDIT: PP.typed_get(state, "quick_rename", profile.name),
    RENAMING: !!data.renaming,
    USE: !raw,
    USE_TEXT: raw ? "Off: your message goes alone, as typed" : "Its blocks go with your message",
    PROFILES: profiles_list_get(state),
    PROFILE: profile.name,
    BLOCKS: blocks_get(state, profile, chat),
    OWN: own.length > 0,
    OWN_TEXT: `${own.length} differ in this chat`,
    LIMIT: limit_summary_get(state, chat),
  };
};

// The templates a new profile can start from, with how many blocks each has.
const templates_get = (state) =>
  PP.template_list(state).map((t) => ({
    NAME: t.name,
    SUB: PP.plural(t.blocks.filter((b) => b.type !== "message").length, "block"),
    ID: t.id,
  }));

const profiles_get = (state) => {
  const active = PP.setting_get(state, "chats.profile");
  return {
    TITLE: "Profiles",
    PROFILES: state.config.profiles.map((p) => ({
      NAME: p.name,
      SUB: p.id === active ? "Active" : "",
      ID: p.id,
    })),
    TEMPLATES: templates_get(state),
  };
};

const profile_get = (state, { id }) => {
  const profile = state.config.profiles.find((p) => p.id === id);
  if (!profile) return { TITLE: "Profile", HERE: false };
  return {
    TITLE: profile.name,
    PROFILES: profiles_list_get(state),
    TEMPLATES: templates_get(state),
    HERE: true,
    NAME: profile.name,
    BLOCKS: blocks_get(state, profile, null),
    PANELS: plugin_section_get(state, profile),
    LAST: state.config.profiles.length < 2,
  };
};

const block_prompt_get = (state, b) => ({
  EDITABLE: b.type === "prompt" && !b.link,
  NAME: PP.typed_get(state, `block:${b.id}:name`, b.name || ""),
  TEXT: PP.typed_get(state, `block:${b.id}:text`, b.text || ""),
  IS_PROMPT: b.type === "prompt",
  SENDS: SENDS.map(([, l]) => ({ NAME: l })),
  SEND: label_of(SENDS, b.send),
});

// Plugins' commands for a place ("Block", "Profile"), with what they run with.
const command_find = (plugin, place, data) =>
  (PP.plugin_commands || [])
    .filter((c) => c.plugin === plugin && c.place === place)
    .map((c) => ({ NAME: c.label, ID: c.id, DATA: data }));

// One panel per plugin in the profile that puts commands on its page; closed until opened.
const plugin_section_get = (state, profile) =>
  [...new Set(state.config.blocks.filter((b) => b.profile === profile.id).map((b) => b.plugin))]
    .filter(Boolean)
    .map((id) => ({
      NAME: (state.plugins.find((p) => p.id === id) || { manifest: { name: id } }).manifest.name,
      COMMANDS: command_find(id, "Profile", { profile: profile.id }),
    }))
    .filter((panel) => panel.COMMANDS.length);

const block_get = (state, { id }) => {
  const b = state.config.blocks.find((x) => x.id === id);
  if (!b) return { TITLE: "Block", HERE: false };
  return {
    TITLE: PP.block_name_get(state, b),
    HERE: true,
    IS_MESSAGE: b.type === "message",
    OTHER_BLOCK: b.type !== "message",
    HAS_SETTINGS: !!(state.plugins.find((p) => p.id === b.plugin)?.manifest.settings || []).length,
    ON: b.on !== false,
    ...block_prompt_get(state, b),
    // "It changes" only for a plugin that changes text (`send_before`), not one that adds text.
    IS_PLUGIN: b.type === "plugin" && !!PP.hook_get(b.plugin, "send_before"),
    COMMANDS: command_find(b.plugin, "Block", { block: b.id, profile: b.profile }),
    SCOPES: SCOPES.map(([, l]) => ({ NAME: l })),
    SCOPE: label_of(SCOPES, b.scope || "above"),
  };
};

// The plugins a profile can take as blocks (not providers, themes, passive or runtime ones).
const block_plugins_get = (state) =>
  state.plugins.filter(
    (p) =>
      !(p.manifest.tags || []).some((t) => ["provider", "theme", "passive", "runtime"].includes(t)),
  );

const block_add_get = (state) => ({
  TITLE: "Add a block",
  PROMPTS: state.prompts.map((p) => ({
    NAME: `${p.pinned ? "Pinned · " : ""}${p.name || p.text.slice(0, 40)}`,
    ID: p.id,
  })),
  PLUGINS: block_plugins_get(state).map((p) => ({ NAME: p.manifest.name, ID: p.id })),
});

// The Library (D34): the Prompts section here; plugins add theirs. With no Character card plugin,
// a Characters section says so, with Get (D45).
const prompts_get = (state) => ({
  TITLE: "Library",
  CARDS_HERE: state.plugins.some((p) => p.id === "cards"),
  PROMPTS: [...state.prompts]
    .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0))
    .map((p) => ({
      NAME: `${p.pinned ? "Pinned · " : ""}${p.name || p.text.split("\n")[0].slice(0, 40)}`,
      SUB: p.text.replace(/\s+/g, " ").slice(0, 90),
      ID: p.id,
    })),
});

const prompt_get = (state, { id }) => {
  const p = state.prompts.find((x) => x.id === id);
  if (!p) return { TITLE: "Prompt", HERE: false };
  const users = state.config.profiles.filter((pr) =>
    state.config.blocks.some((b) => b.profile === pr.id && b.link === id),
  );
  return {
    TITLE: p.name || "Prompt",
    HERE: true,
    NAME: PP.typed_get(state, `prompt:${id}:name`, p.name || ""),
    TEXT: PP.typed_get(state, `prompt:${id}:text`, p.text || ""),
    USERS: users.length
      ? `Linked by ${users.map((u) => u.name).join(", ")}: they send the new text.`
      : "No profile links it yet.",
    PIN_TEXT: p.pinned ? "Unpin" : "Pin to the top",
  };
};

PP.plugin_set({
  functions: {
    SENDS,
    SCOPES,
    limit_last_get,
    blocks_get,
    profiles_list_get,
    block_plugins_get,
    sheet_parts_b: {
      quick: quick_get,
      profiles: profiles_get,
      profile: profile_get,
      block: block_get,
      block_add: block_add_get,
      prompts: prompts_get,
      prompt: prompt_get,
      text: (state, { title, text }) => ({ TITLE: title, TEXT: text || "" }),
      preview: (state, { id }) => ({
        TITLE: "What will be sent",
        TEXT: PP.preview_build(state, { id }, true) || "(nothing)",
      }),
    },
  },
});
