"use strict";
// Storage: an outside change answered in the shared dialog (D7), the local API's token (UC37),
// connections (UC40.6), the storage check (UC36), and the first things after the app starts.

// Ours (or both, after theirs is copied aside): the app's version written over what's there now.
const ours_write = async (change) => {
  const { root, path } = change;
  PP.revision_known_set(`${root}/${path}`, change.theirs); // overwrite what's there now
  const written = await PP.store_save(PP.state_get(), [change.target]);
  PP.state_set((s) => ({
    ...s,
    changes: [...s.changes.filter((c) => c !== change), ...written.changes],
  }));
  return written;
};

// A readable chat as edited outside, read back into the State: its name, tags and each message
// (by id); answers the plugins' edited sections.
const chat_change_apply = (s, chat, data) => {
  const edited = PP.chat_parse(data);
  const turns = s.turns.map((t) => {
    const e = edited.turns.find((x) => x.id === t.id);
    return e ? { ...t, message: e.message, reply: e.reply, thinking: e.thinking || t.thinking } : t;
  });
  const chats = s.chats.map((c) =>
    c.id === chat.id ? { ...c, name: edited.name, tags: edited.tags } : c,
  );
  return { state: { ...s, turns, chats }, sections: edited.sections };
};

// A plugin's edited section (Memory's summaries) back into its data (D6, D7), then the chat saved.
const section_change_apply = async (chat, sections) => {
  const parsed = Object.keys(sections).filter((p) => PP.hook_get(p, "chat_section_parse"));
  for (const plugin of parsed) {
    const parse = PP.hook_get(plugin, "chat_section_parse");
    PP.state_set((s) => {
      const data = parse(sections[plugin], PP.chat_data_get(s, chat.id, plugin));
      return PP.chat_data_set(s, chat.id, plugin, data).state;
    });
  }
  const data = parsed.map((p) => ({ file: "chat_data", id: `${chat.id}/${p}` }));
  await PP.record_apply(
    (s) => ({ state: s, targets: [{ chat: chat.id }, ...data] }),
    `outside edit: ${chat.name}`,
  );
};

// The shared dialog's answer. theirs: take the file as it is now (a kept edit of a readable chat
// is read back into the chat); ours: write the app's version over it; both: keep theirs beside
// it as a copy, then write ours.
const change_resolve = async (state, { change, choice }) => {
  const { root, path } = change;
  if (choice === "both") {
    const copy = path.replace(/(\.\w+)?$/, (ext) => ` (outside copy)${ext || ""}`);
    await PP.call_send("file_move", { root, from: path, to: copy, copy: true, overwrite: false });
  }
  if (choice === "ours" || choice === "both") return ours_write(change);
  const [file] = await PP.call_send("file_read", { root, path });
  PP.revision_known_set(`${root}/${path}`, file.revision);
  const chat = state.chats.find((c) => c.file === path);
  let sections = {};
  PP.state_set((s) => {
    const next = { ...s, changes: s.changes.filter((c) => c !== change) };
    if (path === "config.json") return { ...next, config: JSON.parse(file.data) };
    if (!chat) return next;
    const back = chat_change_apply(next, chat, file.data);
    sections = back.sections;
    return back.state;
  });
  if (chat) await section_change_apply(chat, sections);
};

// A new local API token: its hash in the settings (the core checks requests against it), its
// value kept in credentials, where the screen shows it masked (UC37).
const api_token_create = async () => {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  const token = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  const digest = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)),
  );
  const hash = Array.from(digest, (b) => b.toString(16).padStart(2, "0")).join("");
  await PP.call_send("credential_create", {
    name: "local API token",
    access: "read_write",
    tags: ["local API"],
    value: token,
  });
  await PP.record_apply((s) => ({
    state: { ...s, config: { ...s.config, api_token_hash: hash } },
    targets: [{ file: "config" }],
  }));
  return { token };
};

// The problems in a connection: its provider, address and credential (UC40.6).
const connection_verify = (state, connection) =>
  [
    !state.plugins.some((p) => p.id === connection.provider) && "its provider isn't installed",
    !/^https:\/\//.test(connection.base_url || "") && "its address must start with https://",
    !state.credentials.some((c) => c.name === connection.credential) &&
      "its credential isn't in Credentials",
  ].filter(Boolean);

// What the chats folder allows, step by step, with the phone's own answer (UC36).
const storage_verify = async () => {
  const checks = [
    ["make a folder and write in it", ".promptpipe/check/a.txt"],
    ["write a file beside the chats", ".promptpipe-check.txt"],
  ];
  const out = [];
  for (const [name, path] of checks) {
    try {
      await PP.call_send("file_write", { root: "chats", path, data: "ok", expected: "none" });
      await PP.call_send("file_delete", { root: "chats", path });
      out.push({ name, ok: true });
    } catch (error) {
      out.push({ name, ok: false, why: error.message });
    }
  }
  return out;
};

// The log as saved (legacy: entries written before 2026-11-24 named their type `kind`), with what
// went wrong while loading (logged meanwhile, in `during`) after it.
const log_load = (log, during) => ({
  ...log,
  entries: [
    ...log.entries.map((e) => (e.type ? e : { ...e, type: e.kind })), // legacy: `kind`
    ...((during && during.entries) || []),
  ],
});

// After loading: the provider's site page in the background, so it's ready to log in or send
// (UC9), and the plugins' update check when it's due (UC31).
const app_start_run = async (state) => {
  // What plugins do first (the old app's import, X5), before anything else.
  if (PP.hook_run) await PP.hook_run("app_start", null, {}).catch((e) => console.error(e));
  state = PP.state_get() || state;
  const id = PP.provider_get(state, null);
  const plugin = state.plugins.find((p) => p.id === id);
  // Only a web site has a page: an API provider (tagged "api") answers without one.
  if (plugin && plugin.manifest.tags.includes("web") && !state.pages.length) {
    await PP.page_add(PP.provider_build(state, plugin), plugin.manifest.provider.url);
  }
  const every = { daily: 1, weekly: 7 }[PP.setting_get(state, "updates.check")];
  const last = Date.parse(PP.setting_get(state, "updates.checked") || 0);
  if (every && Date.parse(PP.time_get()) - last > every * 86400000) {
    const result = await PP.catalogue_load(state);
    PP.state_set((s) => ({ ...s, catalogue: result }));
    await PP.record_apply((s) =>
      PP.record_set(s, { collection: "settings", fields: { "updates.checked": PP.time_get() } }),
    );
  }
};

// ---------- loading the State at start ----------

const CONFIG_NEW = {
  version: 1,
  settings: {},
  profiles: [],
  blocks: [],
  groups: [],
  templates: [],
  provider_choices: {},
  connections: [],
  sources: [],
};

// The outbox as it was when the app closed: a message that was on its way then comes back as
// failed (its reply may be on the site: Check the page), so nothing typed is lost.
const outbox_load = (outbox) => ({
  sends: (outbox.sends || []).map((x) =>
    ["sending", "waiting", "checking"].includes(x.status)
      ? {
          ...x,
          status: "failed",
          error: {
            code: "unavailable",
            message: "The app closed before the reply came. Check the page, or Retry.",
          },
        }
      : x,
  ),
  held: outbox.held || {},
});

// Settings saved before Look became Appearance (legacy `look.` keys) under their new keys; a
// setting saved under both keeps its new one. Saved that way with the next change to the config.
const settings_migrate = (settings) => {
  const legacy = (k) => k.startsWith("look.");
  const entries = Object.entries(settings || {});
  return Object.fromEntries([
    ...entries.filter(([k]) => legacy(k)).map(([k, v]) => [`appearance.${k.slice(5)}`, v]),
    ...entries.filter(([k]) => !legacy(k)),
  ]);
};

// System prompts saved to go every N messages or at depth N are reminders now (D42): blocks of
// the Reminders plugin with the same text, timing and place.
const blocks_migrate = (blocks) =>
  (blocks || []).map((b) =>
    b.type === "prompt" && ["every_n", "depth"].includes(b.send)
      ? { ...b, type: "plugin", plugin: "reminders" }
      : b,
  );

// Memory's maximum is the Context limit's now (D43): a profile's saved value moves with it.
const profile_migrate = (profile) => {
  const memory = (profile.plugin_settings || {}).memory;
  if (!memory || !("budget" in memory)) return profile;
  const { budget, ...rest } = memory;
  const limit = { max: budget, ...(profile.plugin_settings["context-limit"] || {}) };
  const plugin_settings = { ...profile.plugin_settings, memory: rest, "context-limit": limit };
  return { ...profile, plugin_settings };
};

// The config as saved before, in today's form.
const config_migrate = (saved) => ({
  ...saved,
  settings: settings_migrate(saved.settings),
  blocks: blocks_migrate(saved.blocks),
  profiles: (saved.profiles || []).map(profile_migrate),
});

// The record schemas, with the chats folder's default the core's (it reads the setting itself).
const schema_load = async () => {
  const schemas = JSON.parse(PP.content_read("runtime-records", "schemas.json"));
  const folders = await PP.call_send("chats_folder_get", {}).catch(
    PP.error_log("Loading: the default chats folder", { default: "" }),
  );
  schemas.settings = schemas.settings.map((d) =>
    d.key === "storage.chats_folder" ? { ...d, default: folders.default } : d,
  );
  return schemas;
};

// A file read for loading, its revision noted in `revisions`; one that isn't there reads as
// `fallback`, and a read that fails is logged and taken for none.
const load_read = async (revisions, root, path, fallback) => {
  const [file] = await PP.call_send("file_read", { root, path }).catch(
    PP.error_log(`Loading: ${path}`, []),
  );
  if (!file) return fallback;
  revisions[`${root}/${path}`] = file.revision;
  return JSON.parse(file.data);
};

// A first start: the profile you have, made from Plain and saved as the default.
const profile_first_create = async (state) => {
  const made = PP.profile_create(state, { template: "plain", name: "Plain", id: PP.id_create() });
  const settings = { ...made.state.config.settings, "chats.profile": made.record.id };
  const next = { ...made.state, config: { ...made.state.config, settings } };
  const saved = await PP.store_save(next, [{ file: "config" }]);
  return { ...next, revisions: { ...next.revisions, ...saved.revisions } };
};

// Everything the app keeps, read into the State once: settings, the prompt library, folders,
// counters, drafts, every chat's meta (not its turns), the credentials' listing. A first start
// makes the profile you have from Plain.
const state_load = async (state) => {
  const revisions = {};
  const read = (root, path, fallback) => load_read(revisions, root, path, fallback);
  const saved = { ...CONFIG_NEW, ...(await read("app", "config.json", {})) };
  const config = config_migrate(saved);
  const metas = await PP.call_send("file_read", {
    root: "chats",
    pattern: ".promptpipe/chats/*/meta.json",
  }).catch(PP.error_log("Loading: the chats' list", []));
  const next = {
    ...state,
    schemas: await schema_load(),
    config,
    revisions,
    prompts: await read("chats", ".promptpipe/prompts.json", []),
    library: await read("chats", ".promptpipe/library.json", []),
    folders: await read("chats", ".promptpipe/folders.json", []),
    counters: await read("chats", ".promptpipe/counters.json", {}),
    drafts: await read("app", "drafts.json", []),
    log: await read("app", "log.json", { entries: [], seen_at: "" }),
    ...outbox_load(await read("app", "outbox.json", { sends: [], held: {} })),
    chats: metas.map((f) => JSON.parse(f.data)),
    chat_data: [],
    credentials: await PP.call_send("credential_list", {}).catch(
      PP.error_log("Loading: the keys' list", []),
    ),
  };
  const loaded = { ...next, log: log_load(next.log, PP.state_get().log) };
  return config.profiles.length ? loaded : profile_first_create(loaded);
};

PP.plugin_set({
  functions: {
    outbox_load,
    change_resolve,
    api_token_create,
    connection_verify,
    storage_verify,
    app_start_run,
    state_load,
  },
  calls: {
    change_resolve: (d, state) => change_resolve(state, d),
    api_token_create: () => api_token_create(),
    storage_verify: () => storage_verify(),
  },
});
