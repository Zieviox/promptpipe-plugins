"use strict";
// The old app's content, imported once (X5). Its folders (/sdcard/PromptPipe and its own external
// legacy: folder) get a .nomedia marker and are zipped whole into .promptpipe/backups/; then its
// config.json (settings, profiles in every earlier shape, provider settings), the prompt library,
// and every chat file with its Memory summaries come in. Chats already here are skipped, so an
// import that stops part way loses nothing when it runs again. Old names are read once here and
// nowhere else in the app.

const PACKAGE = "dev.zieviox.promptpipe"; // legacy
const DONE = "import.old";

const device = (call, data) => PP.call_send(call, { root: "device", ...data });
const exists = (folder) =>
  device("file_list", { folder }).then(
    () => true,
    () => false,
  );
const text_read = async (path) =>
  (
    (await device("file_read", { path }).catch(PP.error_log(`Old app: ${path} not read`, [])))[0] ||
    {}
  ).data;
const json_read = async (path) => {
  try {
    return JSON.parse(await text_read(path));
  } catch {
    return null;
  }
};

// The old app's folders: shared storage, its own external folder, and a chats folder chosen
// elsewhere (kept in its private folder).
const folders_find = async (state) => {
  const external = /\/Android\/data\//.test(state.app.app_folder || "")
    ? state.app.app_folder.replace(/\/Documents\/PromptPipe$/, "")
    : `/storage/emulated/0/Android/data/${PACKAGE}/files`;
  const bases = [];
  for (const base of ["/storage/emulated/0/PromptPipe", `${external}/PromptPipe`])
    if (await exists(base)) bases.push(base);
  const chosen = String(
    (await text_read(`/data/user/0/${PACKAGE}/files/core/history-folder`)) || "",
  ).trim();
  const chats = [...bases.map((b) => `${b}/history`), ...(chosen.startsWith("/") ? [chosen] : [])];
  const found = [];
  for (const c of chats) if (!found.includes(c) && (await exists(c))) found.push(c);
  return { bases, chats: found };
};

// ---------- the backup ----------

const files_walk = async (folder, hidden = true) => {
  const out = [];
  for (const e of await device("file_list", { folder, hidden })) {
    const path = `${folder}/${e.name}`;
    if (e.folder) out.push(...(await files_walk(path, hidden)));
    else out.push(path);
  }
  return out;
};

// A folder's size, from its listing (nothing is read).
const folder_size = async (folder) => {
  let total = 0;
  for (const e of await device("file_list", { folder, hidden: true }))
    total += e.folder ? await folder_size(`${folder}/${e.name}`) : e.size || 0;
  return total;
};

const MB = 1024 * 1024;

// A folder marked .nomedia and copied whole by the core (file by file, 1 MB at a time) into
// .promptpipe/backups/, when the phone has room for it (and 500 MB to spare); a copy cut short
// goes on where it stopped next time. Without room, or with files the copy couldn't take: no
// backup, and the report says why (H6). The import never changes the old folders apart from the
// marker, so it goes ahead either way.
const folder_back_up = async (state, base) => {
  await device("file_write", { path: `${base}/.nomedia`, data: "" }).catch(
    PP.error_log("Old app: the backup's .nomedia marker not written"),
  );
  const size = await folder_size(base);
  const free = state.app.free_bytes;
  if (free !== undefined && size + 500 * MB > free) {
    const why = `not enough space: it needs ${Math.ceil(size / MB)} MB and ${Math.floor(free / MB)} MB are free`;
    return { path: base, size, backup: null, why };
  }
  const to = `.promptpipe/backups/old-app-${base.includes("/Android/") ? "own" : "shared"}`;
  const copy = { from: base, to_root: "app", to, copy: true, overwrite: false };
  const done = await device("file_move", copy);
  if (!done.failed) return { path: base, size, backup: to };
  const why = `${done.failed} files couldn't be copied (the first: ${done.first_failed})`;
  return { path: base, size, backup: null, why };
};

// What the import did, on screen (not only in a toast).
const report_open = (lines) => {
  const text = lines.filter(Boolean).join("\n\n");
  if (PP.log_add) PP.log_add("import", "The old app's content", text);
  PP.sheet_open("text", { title: "The old app's content", text });
};

// ---------- settings and profiles ----------

const SETTINGS = [
  ["provider", "chats.provider"],
  ["site", "chats.provider"],
  ["git.enabled", "git.commit"],
  ["git.name", "git.name"],
  ["git.email", "git.email"],
  ["git.remote", "git.remote"],
  ["git.autoPush", "git.auto_push"],
  ["api.folder", "api.folder"],
  ["ui.theme", "appearance.theme"],
  ["ui.mode", "appearance.mode"],
  ["ui.accent", "appearance.accent"],
  ["ui.text", "appearance.text"],
  ["ui.enterSends", "appearance.enter_sends"],
  ["wait.idleMin", "sites.idle_min"],
  ["wait.maxMin", "sites.total_min"],
  ["maxReplies", "sites.pages"],
];
const path_get = (o, path) => path.split(".").reduce((v, k) => (v == null ? v : v[k]), o);

// A plugin's saved settings under their current keys (a setting's `old_keys`).
const plugin_settings_move = (state, plugin, saved = {}) => {
  const defs = ((state.plugins.find((p) => p.id === plugin) || {}).manifest || {}).settings || [];
  const out = {};
  for (const [key, value] of Object.entries(saved)) {
    const def = defs.find((d) => d.key === key || (d.old_keys || []).includes(key));
    if (def) out[def.key] = def.type === "toggle" ? !!value : value;
  }
  return out;
};

// legacy: Every earlier shape of a profile's list as rows: blocks, `pipe.rows`, or the plugins that were on.
const rows_get = (profile) => {
  if (Array.isArray(profile.blocks) && profile.blocks.length) return profile.blocks;
  if (profile.pipe) return profile.pipe.rows || []; // legacy
  if (Array.isArray(profile.plugins))
    return [
      { type: "message" },
      ...profile.plugins.filter((p) => p.on).map((p) => ({ type: "step", plugin: p.id })), // legacy
    ];
  return [{ type: "message" }];
};

// legacy: The System prompt plugin's stack as linked blocks where its row sat (or its one prompt).
const system_blocks_build = (system, base) => {
  const send = system.when === "every" ? "every" : "first";
  const stack = system.stack || [];
  const linked = stack.map((link) => ({
    ...base,
    id: PP.id_create(),
    type: "prompt",
    link,
    send,
    number: 5,
  }));
  if (stack.length || !(system.prompt || "").trim()) return linked;
  const text = system.prompt.trim();
  return [
    { ...base, id: PP.id_create(), type: "prompt", name: "System prompt", text, send, number: 5 },
  ];
};

// legacy: One old row as blocks (`out`: the blocks so far, for a plugin id already taken).
const legacy_blocks_build = (r, id, system, out) => {
  const base = { profile: id, group: r.group || "", on: r.on !== false };
  if (r.type === "message") return [{ id: PP.id_create(), profile: id, type: "message" }];
  if (r.type === "prompt" || r.type === "piece" /* legacy */) {
    const fields = { name: r.name || "", text: r.text || "", link: r.link };
    const send = { send: r.when || "every", number: r.n ?? 5 };
    return [{ ...base, id: r.id || PP.id_create(), type: "prompt", ...fields, ...send }];
  }
  if (r.plugin === "system-prompt" /* legacy */) return system_blocks_build(system, base);
  if (!r.plugin) return [];
  const taken = out.some((b) => b.id === r.plugin);
  const scope = { scope: r.scope || "above", text_block: r.textId || r.part, picked: r.pick };
  return [
    { ...base, id: taken ? PP.id_create() : r.plugin, type: "plugin", plugin: r.plugin, ...scope },
  ];
};

// legacy: Old rows as blocks: pieces and prompts are System prompts, steps and plugins are plugin blocks,
// legacy: and the System prompt plugin's stack becomes linked blocks where its row sat.
const blocks_build = (profile, id) => {
  const system = (profile.pluginSettings || {})["system-prompt"] || {}; // legacy
  const out = [];
  for (const r of rows_get(profile)) out.push(...legacy_blocks_build(r, id, system, out));
  if (!out.some((b) => b.type === "message"))
    out.push({ id: PP.id_create(), profile: id, type: "message" });
  return out;
};

// The old profiles as a file in the export's shape, for the app's own profile import.
const profiles_file_build = (state, old) => {
  const file = { version: 1, profiles: [], blocks: [], groups: [], prompts: [] };
  for (const p of old.profiles || []) {
    const plugin_settings = Object.fromEntries(
      Object.entries(p.pluginSettings || {}).map(([k, v]) => [
        k,
        plugin_settings_move(state, k, v),
      ]),
    );
    file.profiles.push({ id: p.id, name: p.name || "Profile", plugin_settings });
    file.blocks.push(...blocks_build(p, p.id));
    const groups = p.groups || (p.pipe || {}).groups || []; // legacy
    file.groups.push(...groups.map((g) => ({ ...g, profile: p.id })));
  }
  return file;
};

// The old settings that carry over, under their new keys.
const settings_move = (old) => {
  const settings = {};
  for (const [from, to] of SETTINGS)
    if (path_get(old, from) != null && path_get(old, from) !== "")
      settings[to] = path_get(old, from);
  if (path_get(old, "ui.scale")) settings["appearance.scale"] = Math.round(old.ui.scale * 100);
  return settings;
};

// The old providers' settings into the provider choices.
const choices_move = (state, old, choices) => {
  const out = { ...choices };
  for (const [plugin, saved] of Object.entries(old.providerSettings || old.siteSettings || {}))
    out[plugin] = { ...(out[plugin] || {}), settings: plugin_settings_move(state, plugin, saved) };
  return out;
};

// The old config: settings, profiles (through the app's own profile import: one rule for ids and
// name clashes, "Name (2)"), provider choices. A chat names its profile by name, and its toggles by
// the old block ids (a plugin's by its id): `profiles` maps them to the new ones.
const config_import = (state, old) => {
  const settings = settings_move(old);
  const text = JSON.stringify(profiles_file_build(state, old));
  const added = PP.record_import(state, { collection: "profiles", text, clash: "both" });
  if (added.ids.profiles[old.activeProfile])
    settings["chats.profile"] = added.ids.profiles[old.activeProfile];
  const config = {
    ...added.state.config,
    settings: { ...added.state.config.settings, ...settings },
    provider_choices: choices_move(state, old, added.state.config.provider_choices),
  };
  const named = (p) => [p.name, { id: added.ids.profiles[p.id], blocks: added.ids.blocks[p.id] }];
  const profiles = Object.fromEntries((old.profiles || []).map(named));
  return { state: { ...added.state, config }, profiles };
};

// ---------- chats ----------

const yaml_value = (v) => {
  const t = v.trim();
  try {
    return t.startsWith('"') ? JSON.parse(t) : t;
  } catch {
    return t;
  }
};

// The old chat file's front matter: its fields, tags and toggles.
const meta_parse = (text) => {
  const meta = { tags: [], toggles: {} };
  const head = /^---\n([\s\S]*?)\n---/.exec(text);
  for (const line of head ? head[1].split("\n") : []) {
    const kv = /^(\w+):\s?(.*)$/.exec(line);
    if (!kv) continue;
    const value = kv[2];
    if (kv[1] === "tags") {
      const items =
        value
          .trim()
          .replace(/^\[|\]$/g, "")
          .match(/"(?:[^"\\]|\\.)*"|[^,]+/g) || [];
      meta.tags = items.map(yaml_value).filter(Boolean);
    } else if (kv[1] === "toggles" || kv[1] === "switches" /* legacy */) {
      const pairs = [...String(yaml_value(value)).matchAll(/(\S+)=(on|off)/g)];
      meta.toggles = Object.fromEntries(pairs.map((m) => [m[1], m[2] === "on"]));
    } else if (kv[1] === "site") meta.provider ||= yaml_value(value);
    else meta[kv[1]] = yaml_value(value);
  }
  return meta;
};

// One old turn: its marker's details, and its parts after `<!-- pp:you|think|ai|raw -->` markers.
const old_turn_parse = (marker, body) => {
  let info = {};
  try {
    info = JSON.parse(marker);
  } catch {
    // a marker without readable details: the turn is read without them
  }
  const sections = {};
  const pieces = (body || "").split(/^<!-- pp:(you|think|ai|raw) -->[ \t]*$/m); // legacy
  for (let j = 1; j < pieces.length; j += 2) sections[pieces[j]] ??= pieces[j + 1]; // legacy
  const drop = (s) => (s || "").replace(/^\s*###[^\n]*\n/, "").trim();
  const fences = [...(sections.raw || "").matchAll(/^(`{4,})text\n([\s\S]*?)\n\1$/gm)].map(
    (f) => f[2],
  );
  const thinking = (sections.think || "").replace(/<\/?details>|<summary>Thinking<\/summary>/g, "");
  return {
    info,
    message: drop(sections.you),
    reply: drop(sections.ai),
    thinking: thinking.trim(),
    sent: fences[0] || "",
    received: fences[1] || "",
  };
};

// The old chat file: front matter, then each message after its `<!-- pp:turn {...} -->` marker.
const chat_file_parse = (text) => {
  const parts = text.split(/^## [^\n]*\n+<!-- pp:turn (.*?) -->[ \t]*$/m);
  const turns = [];
  for (let i = 1; i < parts.length; i += 2) turns.push(old_turn_parse(parts[i], parts[i + 1]));
  return { meta: meta_parse(text), turns };
};

// Memory's summary files (.memory/<chat>/lod<L>.md): items with message ranges and two sides.
const memory_parse = (text, level, chunk) =>
  String(text || "")
    .split(/^<!-- pp:lod (.*?) -->[ \t]*$/m)
    .flatMap((part, i, all) => {
      if (i % 2 === 0) return [];
      try {
        const info = JSON.parse(part);
        const body = (all[i + 1] || "").replace(/^\s*##[^\n]*\n/, "").trim();
        const sides = /<!-- pp:side user -->\n([\s\S]*?)\n<!-- pp:side ai -->\n([\s\S]*)/.exec(
          body,
        );
        const unit = chunk ** (level - 1);
        const item = { from: info.from / unit, to: info.to / unit };
        return [
          sides
            ? {
                ...item,
                you: sides[1].trim(),
                ai: sides[2].trim(),
                text: `The user's side:\n${sides[1].trim()}\n\nThe AI's side:\n${sides[2].trim()}`,
              }
            : { ...item, text: body },
        ];
      } catch {
        return [];
      }
    })
    .sort((a, b) => a.from - b.from);

// The chat record from the old file's front matter: its profile and toggles by their new ids.
const old_chat_build = (meta, id, path, profile, at) => {
  const toggles = Object.fromEntries(
    Object.entries(meta.toggles).map(([key, on]) => [(profile && profile.blocks[key]) || key, on]),
  );
  return {
    id,
    name: meta.title || path.replace(/\.md$/, "").split("/").pop(),
    file: path,
    site_url: meta.source || "",
    tags: meta.tags,
    own: {
      ...(meta.provider && { provider: meta.provider }),
      ...(profile && { profile: profile.id }),
      ...(Object.keys(toggles).length && { toggles }),
    },
    created: at,
    updated: meta.updated || at,
  };
};

// One old turn as a Turn (its site page from Sub-chats' or Memory's data, else the chat's source).
const old_turn_build = (t, meta, id, at) => {
  const data = t.info.data || {};
  const url = (data["sub-chats"] || {}).url || (data.memory || {}).url || meta.source || "";
  return {
    id: PP.id_create(),
    chat: id,
    at: t.info.at || at,
    message: t.message,
    reply: t.reply,
    thinking: t.thinking,
    sent: t.sent,
    received: t.received || t.reply,
    tags: t.info.tags || [],
    notes: t.info.notes || [],
    profile: t.info.profile || "",
    page_url: url,
    model: meta.model || "",
    ...(t.info.error && { error: t.info.error }),
  };
};

// Memory's summary files for the chat, level by level.
const memory_read = async (root, path, chunk) => {
  const levels = [];
  for (let level = 1; level < 10; level += 1) {
    const lod = await text_read(`${root}/.memory/${path.replace(/\.md$/, "")}/lod${level}.md`);
    if (!lod) break;
    levels.push(memory_parse(lod, level, chunk));
  }
  return levels.length ? { levels } : null;
};

const chat_import = async (state, root, path, chunk, profiles, text) => {
  const { meta, turns } = chat_file_parse(text);
  const id = PP.id_create();
  const at = meta.created || PP.time_get();
  const chat = old_chat_build(meta, id, path, profiles[meta.profile], at);
  const records = turns.map((t) => old_turn_build(t, meta, id, at));
  return { chat, turns: records, memory: await memory_read(root, path, chunk) };
};

// ---------- the import ----------

// Paths inside `root`, the shallowest first, so a chat found twice is kept where it's nearest the top.
const paths_shallow_first = (root, files) =>
  files
    .map((full) => full.slice(root.length + 1))
    .sort((a, b) => a.split("/").length - b.split("/").length || a.localeCompare(b));

// The same chat imported more than once (the old app once copied its chats folder into itself,
// one copy a level deeper each time): the imported chats whose old file has the same text as
// another's, all but the shallowest. Read from the old folders, which stay as they are.
const duplicates_find = async (state) => {
  const done = PP.setting_get(state, DONE);
  const roots = (done && done.chats) || [];
  const groups = new Map();
  for (const chat of state.chats) {
    for (const root of roots) {
      const text = await text_read(`${root}/${chat.file}`);
      if (!text) continue;
      groups.set(text, [...(groups.get(text) || []), chat]);
      break;
    }
  }
  const depth = (c) => c.file.split("/").length;
  return [...groups.values()]
    .filter((g) => g.length > 1)
    .map((g) => [...g].sort((a, b) => depth(a) - depth(b) || a.file.localeCompare(b.file)));
};

// Asks first; the copies go like any deleted chat (they stay in the history).
const duplicates_remove = async (state, data = {}) => {
  const groups = await duplicates_find(state);
  const copies = groups.flatMap((g) => g.slice(1).map((c) => c.id));
  const checked = () =>
    PP.record_apply(
      (s) =>
        PP.record_set(s, { collection: "settings", fields: { "import.duplicates_checked": true } }),
      "import: copies checked",
    );
  if (!copies.length) {
    await checked();
    return data.quiet ? undefined : PP.toast("No chat was imported twice");
  }
  if (data.choice !== "yes")
    return PP.dialog_open({
      title: `${copies.length} imported chats are copies of ${groups.length} others (the old app had copied its chats folder into itself). Delete the copies? One of each is kept, they stay in the history, and the old folder isn't touched.`,
      choices: [["yes", "Delete the copies"]],
      command: "old_app_duplicates_remove",
    });
  await PP.chats_delete(copies);
  await checked();
};

// The old prompt library's prompts not here yet.
const prompts_import = async (chats, known) => {
  const library =
    (await json_read(`${chats[0]}/prompt-library.json`)) ||
    (await json_read(`${chats[0]}/system-prompts.json`)); // legacy
  return ((library && library.prompts) || [])
    .filter((p) => !known.has(p.id))
    .map((p) => ({
      id: p.id || PP.id_create(),
      name: p.name || "",
      text: p.text || "",
      pinned: !!p.pinned,
      updated: p.edited || p.created || PP.time_get(),
    }));
};

// Every chat file in the old chats folders (shallowest first, each text once: a folder copied
// into itself holds the same chats again), added to `acc` with its memory.
const chats_import = async (acc, chats, chunk, profiles) => {
  const seen = new Set();
  for (const root of chats) {
    for (const path of paths_shallow_first(root, await files_walk(root, false))) {
      if (!path.endsWith(".md") || acc.next.chats.some((c) => c.file === path)) continue;
      const text = await text_read(`${root}/${path}`);
      if (!text || seen.has(text)) continue;
      seen.add(text);
      const made = await chat_import(acc.next, root, path, chunk, profiles, text);
      const n = acc.next;
      acc.next = {
        ...n,
        chats: [...n.chats, made.chat],
        turns: [...n.turns, ...made.turns],
        loaded: [...n.loaded, made.chat.id],
      };
      acc.targets.push({ chat: made.chat.id });
      if (made.memory) {
        acc.next = PP.chat_data_set(acc.next, made.chat.id, "memory", made.memory).state;
        acc.targets.push({ file: "chat_data", id: `${made.chat.id}/memory` });
      }
      acc.count += 1;
    }
  }
};

// What was brought in, backed up or not, for the report.
const report_build = (count, profiles, prompts, old, chats, backups) => [
  `**Brought in:** ${count} chats, ${profiles} profiles, ${prompts} prompts${old ? ", your settings" : ""}.`,
  `**Chats from:** ${chats.join(", ") || "no chats folder found"}.`,
  ...backups.map((b) =>
    b.backup
      ? `**Backed up:** ${b.path} (${Math.ceil(b.size / MB)} MB) to \`${b.backup}\` in the app folder.`
      : `**Not backed up:** ${b.path}, ${b.why}. It's unchanged apart from a .nomedia marker, so nothing is lost, and it isn't deleted while it has no backup. Once that's fixed (free some space, say), use Settings › Advanced › Chats and Storage › Import the old app's content again for a backup.`,
  ),
];

// The old app's content, once (X5): its folders backed up, its settings, profiles, prompts and chats.
const old_import = async () => {
  const state = PP.state_get();
  if (PP.setting_get(state, DONE)) return;
  const { bases, chats } = await folders_find(state);
  if (!bases.length && !chats.length) return;
  PP.toast("Bringing in the old app's content…");
  const backups = [];
  for (const base of bases) backups.push(await folder_back_up(state, base));
  const old = bases.length ? await json_read(`${bases[0]}/config.json`) : null;
  const chunk =
    Number(((old && (old.profiles || [])[0]) || {}).pluginSettings?.memory?.chunk) || 10;
  const imported = old
    ? config_import(PP.state_get(), old)
    : { state: PP.state_get(), profiles: {} };
  const prompts = await prompts_import(chats, new Set(imported.state.prompts.map((p) => p.id)));
  const next = { ...imported.state, prompts: [...imported.state.prompts, ...prompts] };
  const acc = { next, targets: [{ file: "config" }, { file: "prompts" }], count: 0 };
  await chats_import(acc, chats, chunk, imported.profiles);
  const done = { [DONE]: { at: PP.time_get(), folders: backups, chats } };
  const final = PP.record_set(acc.next, { collection: "settings", fields: done }).state;
  await PP.record_apply(
    () => ({ state: final, targets: acc.targets }),
    `import: the old app (${acc.count} chats)`,
  );
  const profiles = Object.keys(imported.profiles).length;
  report_open(report_build(acc.count, profiles, prompts.length, old, chats, backups));
};

// Delete the old app's folders, after you say so (only folders named PromptPipe can go): only the
// ones with a whole backup; the others are named and stay (H6).
const folders_delete = async (state, data) => {
  const done = PP.setting_get(state, DONE);
  const folders = (done && done.folders) || [];
  if (!folders.length) return PP.toast("No old app folders were found");
  const names = (list) => list.map((f) => f.path).join(" and ");
  const backed = folders.filter((f) => f.backup);
  const kept = folders.filter((f) => !f.backup);
  const note = kept.length ? ` Kept, with no backup: ${names(kept)}.` : "";
  if (!backed.length)
    return PP.toast(`Nothing deleted: no backup of ${names(kept)}. Import again for one.`, true);
  if (data.choice !== "yes")
    return PP.dialog_open({
      title: `Delete ${names(backed)}? Their backups stay in .promptpipe/backups.${note}`, // legacy
      choices: [["yes", "Delete"]],
      command: "old_app_delete",
    });
  const failed = [];
  for (const folder of backed)
    await device("file_delete", { path: folder.path }).catch((e) => failed.push(e.message));
  if (failed.length) return PP.toast(`Not all deleted: ${failed.join("; ")}`, true);
  PP.toast(`Deleted ${names(backed)}.${note}`);
};

PP.plugin_set({
  hooks: {
    app_start: () =>
      old_import()
        .then(() => {
          const state = PP.state_get();
          if (PP.setting_get(state, DONE) && !PP.setting_get(state, "import.duplicates_checked"))
            return duplicates_remove(state, { quiet: true });
        })
        .catch((e) =>
          report_open([
            `**The import stopped:** ${e.message}.`,
            "Nothing in the old folders changed. It goes on at the next start, keeping the chats it already brought in.",
          ]),
        ),
  },
  commands: [
    {
      id: "old_app_delete",
      label: "Delete the old app's folders",
      place: "Settings › Advanced › Chats and Storage",
      run: folders_delete,
    },
    {
      id: "old_app_duplicates_remove",
      label: "Remove chats imported twice",
      place: "Settings › Advanced › Chats and Storage",
      run: duplicates_remove,
    },
    {
      id: "old_app_import",
      label: "Import the old app's content again",
      place: "Settings › Advanced › Chats and Storage",
      run: () =>
        PP.apply_try((s) =>
          PP.record_set(s, { collection: "settings", fields: { [DONE]: null } }),
        ).then(old_import),
    },
  ],
});
