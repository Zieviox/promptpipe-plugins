"use strict";
// Profiles: what goes out is built from the chat's profile, top to bottom (UC1, UC23): System
// prompts by their rule, your message where its block sits, a plugin's text where its block sits,
// a plugin's change to the blocks above it (or your message, or picked blocks). A plugin can also
// give "at depth N" parts: they go where a plugin's earlier chat puts them, else just before your
// message. The build runs twice: the first pass measures each block, so that the second can give
// each plugin its room under the context limit and the depth parts of all blocks (D42, D43).

const JOIN = "\n\n";
const PLUGIN = "runtime-profiles";

// Whether a System prompt goes with this message (first: the first message of a site chat).
// Every N messages and at depth N are reminders now (the Reminders plugin, D42).
const prompt_send_get = (block, count, first) => {
  if (block.send === "off") return false;
  if (block.send === "first") return first;
  return true;
};

const blocks_get = (state, profile) => state.config.blocks.filter((b) => b.profile === profile.id);

const prompt_text_get = (state, block) => {
  const linked = block.link && state.prompts.find((p) => p.id === block.link);
  return ((linked ? linked.text : block.text) || "").trim();
};

const block_name_get = (state, block) => {
  if (block.type === "message") return "Your message";
  if (block.type === "plugin") {
    const plugin = state.plugins.find((p) => p.id === block.plugin);
    const name = plugin ? plugin.manifest.name : block.plugin;
    const part = block.text_block || block.name;
    return part ? `${name} · ${part}` : name;
  }
  const linked = block.link && state.prompts.find((p) => p.id === block.link);
  const text = linked ? linked.name || linked.text : block.name || block.text;
  return (text || "").trim().split("\n")[0].slice(0, 40) || "(empty system prompt)";
};

// The blocks that go out: the profile's blocks that are on, and for each plugin with no block in
// the profile but a `default_place` of "message", its text right above your message (D37).
const live_get = (state, chat, profile) => {
  const own = blocks_get(state, profile);
  const live = own.filter((x) => x.type === "message" || PP.block_on_get(state, chat, x));
  const placed = new Set(own.map((x) => x.plugin));
  const added = state.plugins
    .filter((p) => p.manifest.default_place === "message" && !placed.has(p.id))
    .map((p) => ({ id: `default:${p.id}`, type: "plugin", plugin: p.id, profile: profile.id }));
  const at = live.findIndex((x) => x.type === "message");
  return at < 0 ? [...live, ...added] : [...live.slice(0, at), ...added, ...live.slice(at)];
};

// The message being built (one pass's own record): the parts in order (the message's place has
// key "message"), the trace, notes, the blocks sent, the message's text, the hooks' context, the
// depth parts the blocks gave, and what each block gave (`built`: its text and details).
const joined = (b) =>
  b.parts
    .map((p) => (p.key === "message" ? b.text : p.text))
    .filter((t) => t.trim())
    .join(JOIN);

// A System prompt sent this time (by its Send setting and whether it's the first message). Its
// text is kept in `built` either way, for a reminder of it.
const prompt_add = (b, state, block, name) => {
  const body = prompt_text_get(state, block);
  b.built[block.id] = { text: body, details: [] };
  if (!body || !prompt_send_get(block, b.context.count, b.context.first)) return;
  b.parts.push({ key: block.id, text: body });
  b.sent.push(name);
  b.trace.push({ label: `System prompt · ${name}`, text: body });
};

// A plugin's `block_text`: its text as its own part, its depth parts, its details.
const text_add = async (b, block, name, adds, extra) => {
  const room = (extra.rooms || {})[block.id] ?? Infinity;
  const note = (n) => b.notes.push(`${name}: ${n}`);
  const context = {
    ...b.context,
    message: b.text,
    text_block: block.text_block,
    block,
    room,
    note,
  };
  const out = await adds(context);
  const got = typeof out === "string" ? { text: out } : out || {};
  if (got.depth_used) b.context.depth_used = true;
  const body = (got.text || "").trim();
  if (body) b.parts.push({ key: block.id, text: body });
  b.depth.push(...(got.depth || []).map((d) => ({ name, number: 0, ...d })));
  b.built[block.id] = { text: body, details: got.details || [] };
  b.trace.push({ label: `${name} · text`, text: body });
};

// A plugin's `send_before` on the parts it was picked for, one at a time.
const picked_run = async (b, block, changes, note) => {
  const picked = b.parts.filter((p) => (block.picked || []).includes(p.key));
  for (const [i, p] of picked.entries()) {
    const pick = { ...b.context, note, pick: { i, n: picked.length } };
    if (p.key === "message") b.text = await changes(b.text, pick);
    else p.text = await changes(p.text, pick);
  }
};

// A plugin's block: its text added, or its `send_before` on your message, the picked parts, or
// everything so far. The first pass only measures, so it leaves the changes out.
const plugin_block_run = async (b, block, name, hook_get, extra) => {
  const adds = hook_get(block.plugin, "block_text");
  const changes = hook_get(block.plugin, "send_before");
  if (adds) return text_add(b, block, name, adds, extra);
  if (!changes || extra.measure) return;
  const note = (n) => b.notes.push(`${name}: ${n}`);
  if (block.scope === "message") b.text = await changes(b.text, { ...b.context, note });
  else if (block.scope === "picked") await picked_run(b, block, changes, note);
  else
    b.parts.splice(0, b.parts.length, {
      key: "changed",
      text: await changes(joined(b), { ...b.context, note }),
    });
  b.trace.push({ label: `${name} · before`, text: block.scope === "message" ? b.text : joined(b) });
};

// The depth parts no plugin placed go before your message; the blocks sent are noted.
const depth_add = (b, profile) => {
  if (b.depth.length && !b.context.depth_used) {
    const at = b.parts.findIndex((p) => p.key === "message");
    const texts = b.depth.map((d) => ({ key: "depth", text: d.text }));
    b.parts.splice(at < 0 ? b.parts.length : at, 0, ...texts);
  }
  const where = b.context.depth_used ? "" : ", before your message";
  b.sent.push(...b.depth.map((d) => `${d.name} (depth ${d.number}${where})`));
  if (b.sent.length) b.notes.push(`${profile.name}: ${b.sent.join(", ")}`);
};

// One pass over the blocks. `extra`: on the first pass `{ measure: true }`; on the second, the
// depth parts and what each block gave in the first, and the room of each plugin block.
const text_build = async (state, setup, hook_get, extra) => {
  const { live, message } = setup;
  const context = { ...setup.context, depth: extra.depth || [], built: extra.built || {} };
  const trace = [{ label: "You", text: message }];
  const b = { parts: [], trace, notes: [], sent: [], text: message, depth: [], built: {} };
  b.context = { ...context, depth_used: false };
  for (const block of live) {
    const name = block_name_get(state, block);
    if (block.type === "message") b.parts.push({ key: "message" });
    else if (block.type === "prompt") prompt_add(b, state, block, name);
    else await plugin_block_run(b, block, name, hook_get, extra);
  }
  return b;
};

// The room each plugin block may use: the limit less what all the other blocks and your message
// took in the first pass (no limit: no end).
const room_list_get = (first, max) => {
  const total = joined(first).length;
  const room = (x) => (max ? Math.max(0, max - (total - x.text.length)) : Infinity);
  return Object.fromEntries(Object.entries(first.built).map(([id, x]) => [id, room(x)]));
};

// What the context limit did: the limit, the size sent, how much the plugins made their text
// shorter to fit, and how far it is still over (D43).
const limit_build = (first, b, max) => {
  const size = (joined(b) || b.text).length;
  const shorter = (id) => first.built[id].text.length - ((b.built[id] || {}).text || "").length;
  const cut = Object.keys(first.built).reduce((sum, id) => sum + Math.max(0, shorter(id)), 0);
  return { max: max || 0, size, cut, over: max ? Math.max(0, size - max) : 0 };
};

// The note on the reply's Sent with when the limit made blocks shorter or the message is over.
const limit_note_get = (limit) => {
  if (!limit.cut && !limit.over) return null;
  const n = (x) => x.toLocaleString("en");
  const cut = limit.cut ? ` The blocks are ${n(limit.cut)} characters shorter to fit.` : "";
  const over = limit.over ? ` The message is ${n(limit.over)} characters over the limit.` : "";
  return `Context limit ${n(limit.max)}:${cut}${over} To change the limit, open Quick edit.`;
};

// The context limit: what the plugin that has a `limit_get` hook answers (`{ max }`), or none.
const limit_get = async (state, hook_get, context) => {
  const hook = state.plugins.map((p) => hook_get(p.id, "limit_get")).find(Boolean);
  return (hook && (await hook(null, context))) || {};
};

// The message for a chat. hook_get(plugin, hook) gives a plugin's `block_text` or `send_before`
// function, or nothing. Returns { text, trace, notes, blocks, limit }.
const message_build = async (state, { chat, message, count, first }, hook_get) => {
  const profile = PP.profile_get(state, chat);
  const live = live_get(state, chat, profile);
  const setup = { live, message, context: { chat, profile, first, count } };
  const measured = await text_build(state, setup, hook_get, { measure: true });
  const { max } = await limit_get(state, hook_get, { chat, profile });
  const extra = {
    depth: measured.depth,
    built: measured.built,
    rooms: room_list_get(measured, max),
  };
  const b = await text_build(state, setup, hook_get, extra);
  depth_add(b, profile);
  const limit = limit_build(measured, b, max);
  const note = limit_note_get(limit);
  if (note) b.notes.push(note);
  return { text: joined(b) || b.text, trace: b.trace, notes: b.notes, blocks: b.sent, limit };
};

// What a profile would send, without running anything; plugins show as markers (UC25).
const preview_build = (state, profile, first = true) => {
  const out = [];
  for (const block of blocks_get(state, profile)) {
    const name = block_name_get(state, block);
    if (block.type === "message") out.push("⟨your message⟩");
    else if (block.on === false) continue;
    else if (block.type === "prompt") {
      const body = prompt_text_get(state, block);
      if (body && prompt_send_get(block, 1, first)) out.push(body);
    } else {
      const scope = { message: "your message", picked: "the blocks picked" }[block.scope];
      out.push(`⟨${name} adds its text or changes ${scope || "everything above"}⟩`);
    }
  }
  return out.join(JOIN);
};

// ---------- templates (X6) ----------

// The shipped templates (their texts from content files) and yours.
const text_read = (name) => PP.content_read(PLUGIN, `templates/${name}.md`).trim();

const template_list = (state) => {
  const shipped = JSON.parse(PP.content_read(PLUGIN, "templates.json")).templates.map((t) => ({
    ...t,
    shipped: true,
    blocks: t.blocks.map((b) => (b.text_file ? { ...b, text: text_read(b.text_file) } : b)),
  }));
  const yours = (state.config.templates || []).map((t) => ({
    ...t,
    blocks: state.config.blocks.filter((b) => b.profile === t.id),
  }));
  return [...shipped, ...yours];
};

// A new profile from a template: its blocks and groups copied with new ids.
const profile_create = (state, { template, name, id }) => {
  const source = template_list(state).find((t) => t.id === template);
  if (!source) return { error: { code: "not_found", message: `no template "${template}"` } };
  const groups = state.config.groups.filter((g) => g.profile === template);
  const group_ids = new Map(groups.map((g) => [g.id, PP.id_create()]));
  const group_get = (b) => group_ids.get(b.group) || "";
  const copy = (b) => ({ ...b, id: PP.id_create(), profile: id, group: group_get(b) });
  const config = {
    ...state.config,
    profiles: [...state.config.profiles, { id, name, plugin_settings: {} }],
    blocks: [...state.config.blocks, ...source.blocks.map(({ text_file, ...b }) => copy(b))],
    groups: [
      ...state.config.groups,
      ...groups.map((g) => ({ ...g, id: group_ids.get(g.id), profile: id })),
    ],
  };
  return { state: { ...state, config }, record: { id, name }, targets: [{ file: "config" }] };
};

// The chat's page's models, the model the page shows, and the provider's options (UC10).
const model_list = async (state, chat) => {
  const provider = PP.provider_get(state, chat);
  const page = state.pages.find((p) => p.provider === provider);
  const plugin = state.plugins.find((p) => p.id === provider);
  if (!plugin)
    return {
      error: {
        code: "failed_precondition",
        message: "Pick a provider first: tap its name at the top",
      },
    };
  if (plugin.manifest.tags.includes("api")) return PP.hook_get(provider, "model_list")(state, chat);
  const opened = page || (await PP.page_add(PP.provider_build(state, plugin)));
  if (!opened)
    return {
      error: {
        code: "resource_exhausted",
        message:
          "Every page is in use: close one in the AI Page, or allow more in Settings › Provider",
      },
    };
  return PP.call_send("site_model_list", { page: opened.id });
};

PP.plugin_set({
  functions: {
    prompt_send_get,
    block_name_get,
    message_build,
    preview_build,
    template_list,
    profile_create,
    model_list,
  },
  calls: {
    message_build: (d, state) => message_build(state, d, PP.hook_get),
    model_list: (d, state) => model_list(state, d.chat),
  },
});
