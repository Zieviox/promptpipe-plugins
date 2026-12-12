"use strict";
// What the profile sheets' @functions do (sheets.layout): Quick Edit, profiles, a profile, a
// block, adding a block, the prompt library. Ported from the old sheets.js.
// NOT TESTED, up for refinement (Gtex 2026-11-29: all PP UI on Iske, rushed for the release).

const cmd = (id, data) => () => PP.command_run(id, data);
const sheet_of = (s) => (PP.sheet_top_get(s) || {}).data || {};
const apply = (op, message, undo) => PP.apply_try(op, message, undo);
const closing = (promise) => Promise.resolve(promise).then(() => PP.sheet_close());

// A profile becomes the open chat's (its own toggles start over) and the one new chats start with.
const profile_pick = (chat, id) =>
  apply(
    (s) => {
      const set_default = (x) =>
        PP.record_set(x, { collection: "settings", fields: { "chats.profile": id } });
      if (!chat) return set_default(s);
      const own = PP.record_set(s, {
        collection: "chats",
        id: chat.id,
        fields: { own: { profile: id, toggles: null } },
      });
      if (own.error) return own;
      const next = set_default(own.state);
      return { ...next, targets: [...own.targets, ...next.targets] };
    },
    chat ? `profile: ${chat.name}` : undefined,
  );

// The profile a sheet is about: the sheet's own, Plugins' (the one you're editing), the chat's.
const profile_id_get = (s) => {
  const data = sheet_of(s);
  if (data.id && s.config.profiles.some((p) => p.id === data.id)) return data.id;
  const editing = s.config.profiles.find((p) => p.id === s.ui.plugins_profile);
  return (editing || PP.profile_get(s, PP.chat_get(s))).id;
};

// A new block goes above your message (the profile's message block).
const block_add = (s, fields) => {
  const { id } = sheet_of(s);
  const index = s.config.blocks
    .filter((b) => b.profile === id)
    .findIndex((b) => b.type === "message");
  return closing(
    apply((x) =>
      PP.record_create(x, {
        collection: "blocks",
        id: PP.id_create(),
        fields: { profile: id, on: true, ...fields },
        index,
      }),
    ),
  );
};

const toggles_reset = (s) => {
  const chat = PP.chat_get(s);
  if (!chat) return;
  return apply((x) =>
    PP.record_set(x, { collection: "chats", id: chat.id, fields: { own: { toggles: null } } }),
  );
};

// Quick edit's title: tap to rename the chat's profile in place, Save keeps the new name.
// Kept in the sheet's own data, so closing Quick edit drops it.
const quick_rename_set = (on) =>
  PP.ui_set((ui) => {
    const top = ui.sheets[ui.sheets.length - 1];
    return { sheets: [...ui.sheets.slice(0, -1), { ...top, data: { ...top.data, renaming: on } }] };
  });
const quick_rename = (s) => {
  PP.typed_set("quick_rename", PP.profile_get(s, PP.chat_get(s)).name);
  quick_rename_set(true);
};
const quick_rename_save = (s) => {
  const profile = PP.profile_get(s, PP.chat_get(s));
  const name = PP.typed_get(s, "quick_rename", profile.name).trim();
  quick_rename_set(false);
  if (!name || name === profile.name) return;
  return apply((x) =>
    PP.record_set(x, { collection: "profiles", id: profile.id, fields: { name } }),
  );
};

// A free name for a new profile: "New profile", then "New profile 2" and so on.
const profile_name_get = (s) => {
  const names = new Set(s.config.profiles.map((p) => p.name));
  let name = "New profile";
  for (let n = 2; names.has(name); n += 1) name = `New profile ${n}`;
  return name;
};

// New profile (Gtex 2026-12-12: "We have no way of making a new profile"): a profile from the
// Plain template. From Quick edit it becomes the chat's profile. Its page opens, to rename it and
// add blocks.
const profile_add = async (s) => {
  const id = PP.id_create();
  const quick = (PP.sheet_top_get(s) || {}).name === "quick";
  await apply((x) => PP.profile_create(x, { template: "plain", name: profile_name_get(x), id }));
  if (!PP.state_get().config.profiles.some((p) => p.id === id)) return;
  if (quick) await profile_pick(PP.chat_get(PP.state_get()), id);
  PP.sheet_open("profile", { id });
};

const QUICK_FNS = {
  profile_add,
  quick_rename,
  quick_rename_save,
  profile_edit: (s) => PP.sheet_open("profile", { id: PP.profile_get(s, PP.chat_get(s)).id }),
  toggles_reset,
  text_file: cmd("text_file"),
  text_files: cmd("text_files"),
  attach: cmd("attach"),
  profile_open: (s, item) => item && PP.sheet_open("profile", { id: item.ID }),
  profile_from_template: (s, item) =>
    item &&
    apply((x) => PP.profile_create(x, { template: item.ID, name: item.NAME, id: PP.id_create() })),
  profiles_import: cmd("profiles_import"),
  profiles_export: cmd("profiles_export"),
};

const profile_delete = (s) => {
  const profile = s.config.profiles.find((p) => p.id === sheet_of(s).id);
  if (!profile) return;
  PP.confirm_open(`Delete the profile “${profile.name}”?`, "Delete", "profile_delete", {
    id: profile.id,
  });
};

const profile_rename = (s) => {
  const profile = s.config.profiles.find((p) => p.id === sheet_of(s).id);
  if (!profile) return;
  PP.dialog_open({
    title: "Rename the profile",
    label: "Profile name",
    value: profile.name,
    ok: "Rename",
    command: "profile_rename",
    data: { id: profile.id },
  });
};

const PROFILE_FNS = {
  block_open: (s, item) => item && !item.IS_MESSAGE && PP.sheet_open("block", { id: item.ID }),
  block_add: (s) => PP.sheet_open("block_add", { id: profile_id_get(s) }),
  profile_use: (s) => profile_pick(PP.chat_get(s), sheet_of(s).id),
  profile_rename,
  profile_copy: (s) =>
    apply((x) =>
      PP.record_copy(x, { collection: "profiles", id: sheet_of(s).id, new_id: PP.id_create() }),
    ),
  profile_preview: (s) => PP.sheet_open("preview", { id: sheet_of(s).id }),
  profile_export: (s) => PP.command_run("profiles_export", { ids: [sheet_of(s).id] }),
  profile_delete,
  limit_open: (s) => {
    const plugin = s.plugins.find((p) => PP.hook_get(p.id, "limit_get"));
    return plugin && PP.sheet_open("plugin_settings", { id: plugin.id });
  },
  block_settings: (s) => {
    const b = s.config.blocks.find((x) => x.id === sheet_of(s).id);
    return b && PP.sheet_open("plugin_settings", { id: b.plugin });
  },
  block_delete: (s) =>
    closing(apply((x) => PP.record_delete(x, { collection: "blocks", id: sheet_of(s).id }))),
  block_add_prompt: (s) =>
    block_add(s, { type: "prompt", name: "New system prompt", text: "", send: "every", number: 5 }),
  block_add_link: (s, item) =>
    item && block_add(s, { type: "prompt", link: item.ID, send: "every", number: 5 }),
  block_add_plugin: (s, item) =>
    item && block_add(s, { type: "plugin", plugin: item.ID, scope: "above" }),
};

const prompt_save = (s, id, fields) =>
  apply(
    (x) =>
      PP.record_set(x, {
        collection: "prompts",
        id,
        fields: { ...fields, updated: PP.time_get() },
      }),
    "prompt library: edited",
  );

const prompt_new = () =>
  apply(
    (x) =>
      PP.record_create(x, {
        collection: "prompts",
        id: PP.id_create(),
        fields: { name: "", text: "New prompt", pinned: false, updated: PP.time_get() },
      }),
    "prompt library: added",
  );

const PROMPT_FNS = {
  prompt_open: (s, item) => item && PP.sheet_open("prompt", { id: item.ID }),
  prompt_new,
  prompts_import: cmd("prompts_import"),
  prompts_export: cmd("prompts_export"),
  prompt_pin: (s) => {
    const p = s.prompts.find((x) => x.id === sheet_of(s).id);
    return p && prompt_save(s, p.id, { pinned: !p.pinned });
  },
  prompt_copy: (s) => {
    const p = s.prompts.find((x) => x.id === sheet_of(s).id);
    return p && PP.call_try("clipboard_write", { text: p.text }, "Copied");
  },
  prompt_delete: (s) =>
    closing(
      apply(
        (x) => PP.record_delete(x, { collection: "prompts", id: sheet_of(s).id }),
        "prompt library: deleted",
      ),
    ),
};

PP.plugin_set({
  functions: {
    profile_pick,
    profile_id_get,
    prompt_save,
    SHEET_FNS_B: { ...QUICK_FNS, ...PROFILE_FNS, ...PROMPT_FNS },
  },
});
