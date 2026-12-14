"use strict";
// What the sheets' @functions do (sheets.layout): each gets the State and the list item its line
// sits in (or null); the sheet's own data (an id, a path) is the top sheet's. Ported from the old
// sheets.js. What the sheets' fields and toggles write is in sheet-writes.js.
// NOT TESTED, up for refinement (Gtex 2026-11-29: all PP UI on Iske, rushed for the release).

const cmd = (id, data) => () => PP.command_run(id, data);
const sheet_go = (name, data) => () => PP.sheet_open(name, data);
const copy = (text) => PP.call_try("clipboard_write", { text }, "Copied");
const sheet_of = (s) => (PP.sheet_top_get(s) || {}).data || {};
const apply = (op, message, undo) => PP.apply_try(op, message, undo);
const closing = (promise) => Promise.resolve(promise).then(() => PP.sheet_close());

// ---------- Settings ----------

const deep_remove = async () => {
  const deep = await PP.call_send("file_list", { root: "chats", folder: "history/history" }).catch(
    (e) => (e.code === "not_found" ? null : PP.error_log("Old nested folders")(e)),
  );
  if (!deep) return PP.toast("There are none in the chats folder");
  PP.toast("Removing them, level by level…");
  const r = await PP.call_try("folder_deep_remove", { folder: "history" });
  if (!r) return;
  if (r.chats)
    return PP.toast(
      `${r.chats} chats still live in there. Remove chats imported twice first (Settings › Advanced › Chats and Storage), then try again.`,
      true,
    );
  PP.toast(`Removed (${r.removed} folders)`);
};

const repo = (name, done) => (s) =>
  PP.call_try(
    name,
    {
      folder: PP.setting_get(s, "storage.chats_folder"),
      remote: PP.setting_get(s, "git.remote"),
    },
    done,
  );

const EXTRA_RUNS = {
  deep_remove,
  folder_move: (s) =>
    PP.dialog_open({
      title: "Folder path (it moves the chats and uses it)",
      label: "Folder path",
      value: PP.setting_get(s, "storage.chats_folder"),
      ok: "Move",
      command: "chats_folder_move",
    }),
  files_access: () => PP.call_try("storage_access_open", {}),
  storage_check: sheet_go("storage_check"),
  push: repo("repo_push", "Pushed"),
  pull: repo("repo_pull", "Pulled"),
  commits: sheet_go("history", {}),
  address: (s) => copy(`http://127.0.0.1:${s.app.port || 7790}/v1`),
  token: () =>
    PP.call_try("credential_read", { name: "local API token" }).then(
      (t) => t && PP.ui_set(() => ({ token: t })),
    ),
  token_new: () => PP.call_try("api_token_create", {}, "New API token made"),
  first_launch: () =>
    PP.confirm_open(
      "Reset to first launch? The welcome shows again; your chats, profiles and plugins stay.",
      "Reset",
      "first_launch_reset",
    ),
  safe_mode: (s) => PP.call_try("app_start", { mode: s.app.safe_mode ? "normal" : "safe" }),
  logs: cmd("logs"),
  service_stop: () => PP.call_try("service_stop", {}),
  version: (s) => copy(s.app.version || ""),
  shortcuts: cmd("help"),
  quick_start: cmd("quick_start"),
};

const extra_run = (s, item) => {
  if (!item) return;
  if (item.ID.startsWith("command:")) return PP.command_run(item.ID.slice(8));
  const run = EXTRA_RUNS[item.ID];
  return run && run(s);
};

// ---------- the chat ----------

const repeats_remove = async (s) => {
  const chat = PP.chat_get(s);
  if (!chat) return;
  const count = () => PP.state_get().turns.filter((t) => t.chat === chat.id).length;
  const before = count();
  await apply(
    (x) => PP.turns_repeated_remove(x, { chat: chat.id }),
    `repeated messages removed: ${chat.name}`,
  );
  const removed = before - count();
  if (!removed) return PP.toast("No repeated messages in this chat");
  PP.toast(`${PP.plural(removed, "repeated message")} removed`, false, null, {
    label: "Undo",
    command: "undo",
  });
};

const CHAT_SHEET_FNS = {
  chat_rename: (s) =>
    PP.dialog_open({
      title: "Rename the chat",
      label: "Chat name",
      value: (PP.chat_get(s) || {}).name || "",
      ok: "Rename",
      command: "chat_rename",
    }),
  // A chip's tap gives its label ("#story").
  chat_tag_remove: (s, label) => {
    const tag = String(label || "").replace(/^#/, "");
    return (
      tag &&
      PP.confirm_open(`Remove the tag #${tag} from this chat?`, "Remove", "chat_tag_remove", {
        tag,
      })
    );
  },
  chat_tag_add: cmd("chat_tag"),
  chat_copy: cmd("chat_copy"),
  chat_repeats_remove: repeats_remove,
  chat_share: cmd("chat_share"),
  chat_move: (s) => PP.sheet_open("move", { ids: [s.ui.chat] }),
  // A plugin's "Chat" command runs for this chat (PLUGINS.md: `data.chat`).
  command_run: (s, item) => item && PP.command_run(item.ID, { chat: s.ui.chat, ...item.DATA }),
  chat_history: (s) => PP.sheet_open("history", { path: (PP.chat_get(s) || {}).file }),
  chat_delete: (s) => s.ui.chat && PP.chats_delete_ask([s.ui.chat]),
};

const folder_rename = (s) => {
  const { path } = sheet_of(s);
  const name = PP.typed_get(s, `folder:${path}`, path.split("/").pop());
  return PP.folder_rename_run(path, name).then((r) => r && PP.sheet_close());
};

const folder_delete = (s) => {
  const { path } = sheet_of(s);
  const count = s.chats.filter((c) => c.file.startsWith(`${path}/`)).length;
  const them = count ? ` Its ${PP.plural(count, "chat")} move to the top level.` : "";
  PP.confirm_open(
    `Delete the folder “${path.split("/").pop()}”?${them}`,
    "Delete",
    "folder_delete",
    {
      path,
    },
  );
};

const move_to = (s, item) => {
  if (!item) return;
  const ids = sheet_of(s).ids || [s.ui.chat];
  const where = item.PATH || "the top level";
  return closing(PP.chats_move(ids, { folder: item.PATH }, `moved to ${where}`));
};

// The model and options are kept with the chat, or with the provider before a chat starts.
const model_own = (s, fields) => {
  const chat = PP.chat_get(s);
  if (!chat && !PP.provider_get(s, null))
    return PP.toast("Pick a provider first: tap its name at the top", true);
  return apply((x) =>
    chat
      ? PP.record_set(x, { collection: "chats", id: chat.id, fields: { own: fields } })
      : PP.record_set(x, { collection: "provider_choices", id: PP.provider_get(x, null), fields }),
  );
};

const MOVE_FNS = {
  folder_rename,
  folder_delete,
  move_to,
  models_reload: () => PP.load_clear("models"),
  model_pick: (s, item) => item && model_own(s, { model: item.NAME }),
  model_on_site: (s) => {
    model_own(s, { model: null });
    return PP.command_run("site_view");
  },
  sheet_profiles: sheet_go("profiles"),
  models_open: cmd("models"),
};

// The names the playground's layouts tap (settings.layout, the chat sheet, the folder menu).
const rename_save = (s) => {
  const chat = PP.chat_get(s);
  const name = PP.typed_get(s, "rename", chat ? chat.name : "").trim();
  if (chat && name && name !== chat.name) PP.chat_rename(s, name);
  PP.typed_clear("rename");
  PP.sheet_close();
};

const save_profile = (s) => {
  const id = PP.profile_id_get(s);
  const name = PP.typed_get(s, "profile_name", "").trim();
  PP.typed_clear("profile_name");
  PP.sheet_close();
  if (!id || !name) return;
  return apply((x) => PP.record_set(x, { collection: "profiles", id, fields: { name } }));
};

const folder_menu_rename = (s) => {
  const { path } = sheet_of(s);
  PP.sheet_close();
  PP.dialog_open({
    title: "Rename the folder",
    label: "Folder name",
    value: path.split("/").pop(),
    ok: "Rename",
    command: "folder_rename",
    data: { path },
  });
};

const chat_new_here = (s) => {
  const { path } = sheet_of(s);
  PP.sheets_close();
  PP.ui_set(() => ({ folder: path }));
  PP.command_run("chat_new");
};

// Quick edit's Edit: the chat's profile on its own screen (name, blocks, everything), as the
// app had it, not the name-only pop-up.
const profile_edit = (s) => {
  const profile = PP.profile_get(s, PP.chat_get(s));
  if (profile) PP.sheet_open("profile", { id: profile.id });
};

const PG_FNS = {
  profile_edit,
  ...EXTRA_RUNS,
  nested_remove: EXTRA_RUNS.deep_remove,
  chats_move: EXTRA_RUNS.folder_move,
  token_show: EXTRA_RUNS.token,
  git_push: EXTRA_RUNS.push,
  git_pull: EXTRA_RUNS.pull,
  reset_first_launch: EXTRA_RUNS.first_launch,
  run: extra_run,
  copy_chat: cmd("chat_copy"),
  share: cmd("chat_share"),
  rename_save,
  save_profile,
  folder_rename: folder_menu_rename,
  chat_new_here,
  copy_full: (s) => {
    const turns = PP.turns_shown(s, s.ui.chat);
    copy((turns[turns.length - 1] || {}).sent || "");
  },
};

PP.plugin_set({
  functions: {
    model_own,
    SHEET_FNS_A: {
      extra_run,
      settings_open: (s, item) => item && PP.sheet_open(item.SHEET, { name: item.NAME }),
      ...CHAT_SHEET_FNS,
      ...MOVE_FNS,
      ...PG_FNS,
    },
  },
});
