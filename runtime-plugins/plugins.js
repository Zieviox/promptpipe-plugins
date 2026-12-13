"use strict";
// Plugins: the sources' catalogues (verified by the core, S3), installing from a catalogue entry,
// a link, a zip or an AI's answer, updating, going back to the previous copy, and copying a
// built-in plugin to edit it. The core checks every file's hash and writes it (`plugin_write`).

// The official catalogue: the signed catalogue.json on the plugins repo's `main`.
const OFFICIAL = {
  id: "official",
  url: "https://github.com/Zieviox/promptpipe-plugins",
  branch: "main",
  on: true,
};
const ZIP_MAX = 500 * 1024 * 1024; // an unpacked size far beyond any real plugin (S6)

// "1.2.10" against "1.2.9": SemVer's order for the parts that matter here.
const version_compare = (a, b) => {
  const parse = (v) =>
    String(v || "0")
      .split("-")[0]
      .split(".")
      .map(Number);
  const [x, y] = [parse(a), parse(b)];
  for (let i = 0; i < 3; i += 1) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0);
  return 0;
};

// A GitHub repository's raw file address, on the source's branch (main unless it names one).
const raw_url = (source, path) =>
  source.url.replace("https://github.com/", "https://raw.githubusercontent.com/") +
  `/${source.branch || "main"}/${path}`;

const text_fetch = async (url) => {
  const r = await PP.call_send("http_fetch", { url, method: "GET" });
  if (r.status >= 300) throw { code: "unavailable", message: `${url} answered ${r.status}` };
  return r.body;
};

// ---------- catalogues ----------

// One source's offers, its catalogue verified: the official one against the app's own keys,
// another against the key you accepted when you added it.
const source_fetch = async (s) => {
  const data = await text_fetch(raw_url(s, "catalogue.json"));
  const signature = (await text_fetch(raw_url(s, "catalogue.json.sig"))).trim();
  if (s.id !== OFFICIAL.id && !s.key)
    throw {
      code: "failed_precondition",
      message: "This source has no key: remove it and add it again",
    };
  const key = s.id === OFFICIAL.id ? undefined : s.key;
  const catalogue = await PP.call_send("catalogue_verify", { data, signature, key });
  return catalogue.entries.map((entry) => ({ ...entry, source: s }));
};

// Each source's catalogue, verified; what it offers and the updates for installed plugins.
const catalogue_load = async (state, { source } = {}) => {
  const sources = source ? [source] : [OFFICIAL, ...state.config.sources].filter((s) => s.on);
  const offers = [];
  const failed = [];
  for (const s of sources) {
    try {
      offers.push(...(await source_fetch(s)));
    } catch (error) {
      failed.push({ source: s, error });
    }
  }
  const installed = new Map(state.plugins.map((p) => [p.id, p]));
  const app = state.app.version;
  const newer = (o) =>
    installed.has(o.id) && version_compare(o.version, installed.get(o.id).manifest.version) > 0;
  const runs = (o) => version_compare(o.min_app, app) <= 0;
  return {
    offers: offers.map((o) => ({ ...o, installed: installed.has(o.id), app_too_old: !runs(o) })),
    updates: offers.filter((o) => newer(o) && runs(o)),
    failed,
  };
};

// A source to add: its public key (catalogue.pub in the repository) and a catalogue that key
// signed. You accept the key once; from then on that source must be signed with it.
const source_verify = async (state, { url }) => {
  const clean = String(url || "")
    .trim()
    .replace(/\/+$/, "");
  const refuse = (code, message) => ({ error: { code, message } });
  if (!/^https:\/\/github\.com\/[^/]+\/[^/]+$/.test(clean))
    return refuse(
      "invalid_argument",
      "Give a GitHub repository, like https://github.com/name/repo",
    );
  if (clean === OFFICIAL.url || state.config.sources.some((s) => s.url === clean))
    return refuse("already_exists", "That source is already in the list");
  const source = { url: clean, on: true };
  const key = (await text_fetch(raw_url(source, "catalogue.pub"))).trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(key))
    return refuse("invalid_argument", "Its catalogue.pub isn't a public key");
  const loaded = await catalogue_load(state, { source: { ...source, id: "new", key } });
  if (loaded.failed.length) return { error: loaded.failed[0].error };
  return { source: { ...source, key }, count: loaded.offers.length };
};

// ---------- reading what's installed from ----------

// An AI's answer as files: each code block belongs to the file named on the line before it.
const answer_parse = (text) => {
  const files = {};
  let name = "";
  let body = null;
  for (const line of String(text).replace(/\r/g, "").split("\n")) {
    if (body === null) {
      if (/^\s*```/.test(line)) body = [];
      else {
        const plain = line.replace(/[*`#]/g, "").replace(/^\s*(file|filename|name)\s*:\s*/i, "");
        if (/^[\w./-]+\.\w+$/.test(plain.replace(/:\s*$/, "").trim()))
          name = plain.replace(/:\s*$/, "").trim();
      }
    } else if (/^\s*```\s*$/.test(line)) {
      if (name) files[name.replace(/^\.?\//, "")] = body.join("\n");
      [name, body] = ["", null];
    } else body.push(line);
  }
  return files;
};

// The files in a zip (fflate), refused when it unpacks far beyond any real plugin (S6); one
// wrapping folder is allowed.
const zip_read = (bytes) => {
  let total = 0;
  const files = globalThis.fflate.unzipSync(bytes, {
    filter: (f) => {
      total += f.originalSize;
      if (total > ZIP_MAX)
        throw { code: "invalid_argument", message: "That zip unpacks to over 500 MB" };
      return !f.name.endsWith("/");
    },
  });
  const names = Object.keys(files);
  const wrap =
    names.length &&
    names.every((n) => n.split("/")[0] === names[0].split("/")[0] && n.includes("/"));
  const out = {};
  for (const n of names)
    out[wrap ? n.slice(n.indexOf("/") + 1) : n] = globalThis.fflate.strFromU8(files[n]);
  return out;
};

const zip_write = (files) =>
  globalThis.fflate.zipSync(
    Object.fromEntries(Object.entries(files).map(([n, t]) => [n, globalThis.fflate.strToU8(t)])),
  );

// ---------- installing ----------

// A plugin's files from a link: a GitHub folder, a plugin.json (and the files it lists), a zip.
const link_read = async (url) => {
  const folder = /^https:\/\/github\.com\/([^/]+\/[^/]+)\/tree\/([^/]+)\/(.+)$/.exec(url);
  const base = folder
    ? `https://raw.githubusercontent.com/${folder[1]}/${folder[2]}/${folder[3]}`
    : url.replace(/\/plugin\.json$/, "");
  if (url.endsWith(".zip")) {
    const r = await PP.call_send("http_fetch", { url, method: "GET", encoding: "base64" });
    return zip_read(PP.base64_decode(r.body));
  }
  const manifest = await text_fetch(`${base}/plugin.json`);
  const files = { "plugin.json": manifest };
  for (const name of JSON.parse(manifest).files || [])
    files[name] = await text_fetch(`${base}/${name}`);
  return files;
};

// The plugin's files: from a catalogue offer, a link, a zip, or as given (an AI's answer).
const files_get = async (from) => {
  if (from.entry) {
    const files = {};
    for (const n of Object.keys(from.entry.hashes))
      files[n] = await text_fetch(raw_url(from.entry.source, `${from.entry.path}/${n}`));
    return files;
  }
  if (from.url) return link_read(from.url.trim());
  if (from.zip) return zip_read(from.zip);
  return from.files;
};

// A new block plugin goes into the active profile, on.
const block_add = async (state, manifest) => {
  const profile = PP.profile_get(state, null);
  const fields = {
    profile: profile.id,
    type: "plugin",
    plugin: manifest.id,
    scope: "above",
    on: true,
  };
  await PP.record_apply((s) =>
    PP.record_create(s, { collection: "blocks", fields, id: PP.id_create() }),
  );
};

// Only plugin.json and the files it lists: an export's plugin guide or an AI's notes stay out.
const plugin_files_get = (files, manifest) =>
  Object.fromEntries(
    ["plugin.json", ...(manifest.files || [])].filter((n) => n in files).map((n) => [n, files[n]]),
  );

// from: { entry } (a catalogue offer), { url }, { zip } (bytes) or { files } (an AI's answer).
// A name already taken asks first (`confirmed`); a new block plugin goes into the active profile.
const plugin_install = async (state, from) => {
  const given = await files_get(from);
  if (!given || !given["plugin.json"])
    return { error: { code: "invalid_argument", message: "No plugin.json in it" } };
  const manifest = JSON.parse(given["plugin.json"]);
  const files = plugin_files_get(given, manifest);
  const taken = state.plugins.find((p) => p.id === manifest.id);
  if (taken && !from.confirmed && taken.copy !== "updated")
    return { conflict: { plugin: taken, manifest } };
  const entry = from.entry || null;
  const plugin = await PP.call_send("plugin_write", { plugin: manifest.id, files, entry });
  const passive = ["provider", "theme", "passive", "runtime"];
  if (!taken && !(manifest.tags || []).some((t) => passive.includes(t)))
    await block_add(state, manifest);
  return { plugin };
};

// Update the given plugins (or every one with an update), or go back to each one's previous copy.
// Your own copy runs first (the core's copy_running), so an update never takes its place: those
// are left out and come back as `yours`, for the screen to ask; with `replace`, your copy is
// removed first (Gtex 2026-12-13: Qwen "keeps showing it as an update and doing nothing").
const plugin_update = async (state, { ids, previous, replace }) => {
  if (previous) {
    for (const id of ids) await PP.call_send("plugin_write", { plugin: id, previous: true });
    return { updated: ids };
  }
  const { updates } = await catalogue_load(state);
  const chosen = updates.filter((u) => !ids || ids.includes(u.id));
  const mine = (u) => (state.plugins.find((p) => p.id === u.id) || {}).copy === "yours";
  const yours = replace ? [] : chosen.filter(mine);
  const done = chosen.filter((u) => !yours.includes(u));
  for (const entry of done) {
    if (mine(entry)) await PP.call_send("plugin_remove", { plugin: entry.id, copy: "yours" });
    await plugin_install(state, { entry, confirmed: true });
  }
  const short = ({ id, name, version }) => ({ id, name, version });
  return { updated: done.map((u) => u.id), yours: yours.map(short) };
};

// A built-in plugin into your folder, to change it; your copy runs instead from the next start.
const plugin_copy = async (state, { plugin }) => {
  const found = state.plugins.find((p) => p.id === plugin);
  const files = {};
  for (const name of ["plugin.json", ...found.manifest.files]) {
    const [file] = await PP.call_send("file_read", { root: "built_in", path: `${plugin}/${name}` });
    files[name] = file.data;
  }
  return PP.call_send("plugin_write", { plugin, files, entry: null, copy: "yours" });
};

PP.plugin_set({
  functions: {
    version_compare,
    catalogue_load,
    answer_parse,
    zip_read,
    zip_write,
    plugin_install,
    plugin_update,
    plugin_copy,
    source_verify,
  },
  calls: {
    catalogue_load: (d, state) => catalogue_load(state, d),
    plugin_install: (d, state) => plugin_install(state, d),
    plugin_update: (d, state) => plugin_update(state, d),
    plugin_copy: (d, state) => plugin_copy(state, d),
    source_verify: (d, state) => source_verify(state, d),
  },
});
