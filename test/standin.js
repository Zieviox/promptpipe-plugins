"use strict";
// A stand-in core for the screen in Chromium: the core's calls answered from memory (files by
// "root/path", the plugins as built in) and a server for the real loader and plugins. A test can
// add a stand-in platform too (`core.platform`, reached through PLATFORM_RELAY like the phone's
// extension relay). Used by test_screen.js, test_flow.js and scripts/screens.js.
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const LOADER =
  process.env.PP_LOADER || path.join(ROOT, "..", "app", "app", "src", "main", "assets", "ui");

// The plugin folders `pick` chooses, as the core lists built-in plugins.
const plugins_built_in = (pick) =>
  fs
    .readdirSync(ROOT)
    .filter((id) => pick(id) && fs.existsSync(path.join(ROOT, id, "plugin.json")))
    .map((id) => ({
      id,
      copy: "built_in",
      other_copies: [],
      manifest: JSON.parse(fs.readFileSync(path.join(ROOT, id, "plugin.json"), "utf8")),
    }));

// One file by its path, or the files a pattern ("chats/*/meta.json") matches.
const file_read_build =
  (files) =>
  ({ root, path: p, pattern }) => {
    if (pattern) {
      const re = new RegExp(`^${pattern.replace(/[.]/g, "\\.").replace(/\*/g, "[^/]*")}$`);
      return Object.keys(files)
        .filter((k) => k.startsWith(`${root}/`) && re.test(k.slice(root.length + 1)))
        .map((k) => ({ path: k, data: files[k], revision: "r" }));
    }
    const data = files[`${root}/${p}`];
    return data === undefined ? [] : [{ path: p, data, revision: "r" }];
  };

// A folder's files; one with none isn't there (the core answers not_found).
const file_list_build =
  (files) =>
  ({ root, folder = "" }) => {
    const at = `${root}/${folder ? `${folder.replace(/\/$/, "")}/` : ""}`;
    const found = Object.keys(files).filter((k) => k.startsWith(at));
    if (!found.length) throw { code: "not_found", message: `${folder} isn't there` };
    return found.map((k) => ({ path: k.slice(at.length), revision: "r" }));
  };

// The turns whose chat name, message or reply hold every word and phrase (the core's file_find).
const file_find_build =
  (files) =>
  ({ words = [], phrases = [] }) => {
    const wanted = [...words, ...phrases].map((w) => w.toLowerCase());
    const at = /^chats\/\.promptpipe\/chats\/([^/]+)\/turns\.json$/;
    return Object.keys(files).flatMap((k) => {
      const chat = (k.match(at) || [])[1];
      if (!chat) return [];
      const meta = JSON.parse(files[`chats/.promptpipe/chats/${chat}/meta.json`] || "{}");
      const found = (t) => [meta.name, t.message, t.reply].join(" ").toLowerCase();
      return JSON.parse(files[k])
        .filter((t) => wanted.every((w) => found(t).includes(w)))
        .map((turn) => ({ chat, turn }));
    });
  };

// The core's file calls on `files` ("root/path" → text).
const file_calls_build = (files) => {
  let n = 0;
  const revision = () => `r${(n += 1)}`;
  return {
    file_read: file_read_build(files),
    file_list: file_list_build(files),
    file_find: file_find_build(files),
    file_write: ({ root, path: p, data }) => {
      files[`${root}/${p}`] = data;
      return { revision: revision() };
    },
    file_delete: ({ root, path: p }) => {
      delete files[`${root}/${p}`];
      return {};
    },
    file_move: ({ root, from, to }) => {
      files[`${root}/${to}`] = files[`${root}/${from}`];
      delete files[`${root}/${from}`];
      return { revision: revision() };
    },
  };
};

// A plugin written whole (an AI's answer, a link): yours, served from memory from the next start.
const plugin_write = (plugins, installed, { plugin: id, files }) => {
  installed[id] = files;
  const manifest = JSON.parse(files["plugin.json"]);
  const at = plugins.findIndex((p) => p.id === id);
  plugins.splice(at < 0 ? plugins.length : at, 1, {
    id,
    copy: "yours",
    other_copies: [],
    manifest,
  });
  return { id, copy: "yours" };
};

// The core's calls, from memory: files by "root/path", and the runtime plugins as built in.
// `pick` chooses which plugin folders count as installed (the runtime ones by default).
const core_build = (pick = (id) => id.startsWith("runtime-")) => {
  const files = {};
  const plugins = plugins_built_in(pick);
  const installed = {};
  return {
    files,
    installed,
    plugin_list: () => plugins,
    plugin_write: (d) => plugin_write(plugins, installed, d),
    ...file_calls_build(files),
    chats_folder_get: () => ({ folder: "/phone/chats", default: "/phone/chats" }),
  };
};

// A call's envelope answered from a table of functions; an answer can take its time (a test's slow
// call) or throw ({code, message}), and a name the table hasn't is unimplemented.
const envelope_answer = (req, table, send) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", async () => {
    const e = JSON.parse(body);
    const reply = { type: "reply", id: e.id };
    try {
      if (!table[e.name]) throw { code: "unimplemented", message: e.name };
      reply.data = await table[e.name](e.data);
    } catch (error) {
      reply.error = { code: error.code || "internal", message: error.message || String(error) };
    }
    send("application/json", JSON.stringify(reply));
  });
};

// The stand-in platform: the test's calls, and app_get naming them so the loader sends them here.
// The events a call raised (`core.events`, as {name, data}) go back with its answer.
const platform_get = (core) => {
  const calls = core.platform || {};
  const raising = (f) => async (d) => ({ data: await f(d), events: (core.events || []).splice(0) });
  const table = Object.fromEntries(Object.entries(calls).map(([k, f]) => [k, raising(f)]));
  return {
    ...table,
    app_get: raising(() => ({
      version: "1.0.0",
      calls: Object.keys(calls),
      app_folder: "/storage/emulated/0/Documents/PromptPipe",
    })),
  };
};

// In the page before the loader: the platform's calls (posted as {pp: "out"}) go to /platform and
// the answer comes back as {pp: "in"}, as the phone's extension relay does.
const PLATFORM_RELAY = `window.addEventListener("message", async (m) => {
  if (m.source !== window || !m.data || m.data.pp !== "out" || m.data.envelope.type !== "call") return;
  const r = await fetch("/platform", { method: "POST", body: JSON.stringify(m.data.envelope) });
  const reply = await r.json();
  const { data, events } = reply.data || {};
  window.postMessage({ pp: "in", envelope: { ...reply, data } }, location.origin);
  for (const e of events || [])
    window.postMessage({ pp: "in", envelope: { type: "event", ...e } }, location.origin);
});`;

const TYPES = { ".css": "text/css", ".js": "text/javascript" };
const type_get = (file) => TYPES[path.extname(file)] || "text/plain";

const server_start = (core) =>
  new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const url = new URL(req.url, "http://x");
      const send = (type, body) => {
        res.writeHead(200, { "content-type": type });
        res.end(body);
      };
      if (url.pathname === "/")
        return send("text/html", fs.readFileSync(path.join(LOADER, "index.html")));
      if (url.pathname.startsWith("/ui/"))
        return send("text/javascript", fs.readFileSync(path.join(LOADER, url.pathname.slice(4))));
      // The guides, next to the loader in the app's assets (the core's router serves /docs/ too).
      if (url.pathname.startsWith("/docs/"))
        return send("text/plain", fs.readFileSync(path.join(LOADER, "..", url.pathname.slice(1))));
      if (url.pathname.startsWith("/plugins/")) {
        const [id, name] = url.pathname.slice(9).split(/\/(.*)/);
        if ((core.installed || {})[id]) return send(type_get(name), core.installed[id][name] || "");
        const file = path.join(ROOT, url.pathname.slice(9));
        if (fs.existsSync(file)) return send(type_get(file), fs.readFileSync(file));
        res.writeHead(404);
        return res.end();
      }
      if (url.pathname === "/events")
        return res.writeHead(200, { "content-type": "text/event-stream" });
      if (url.pathname === "/call") return envelope_answer(req, core, send);
      if (url.pathname === "/platform") return envelope_answer(req, platform_get(core), send);
      res.writeHead(404);
      res.end();
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });

const at = (m) => `2026-11-21T0${m}:00:00.000Z`;

// The wireframe's profile: a voice, Memory, no clichés, then your message.
const BLOCKS = [
  {
    id: "b1",
    profile: "p1",
    type: "prompt",
    name: "Story voice",
    text: "Write in a quiet, close voice.",
    send: "every",
    number: 5,
    on: true,
  },
  { id: "b2", profile: "p1", type: "plugin", plugin: "memory", scope: "above", on: true },
  {
    id: "b3",
    profile: "p1",
    type: "prompt",
    name: "No clichés",
    text: "Avoid clichés.",
    send: "every",
    number: 5,
    on: true,
  },
  { id: "b4", profile: "p1", type: "message" },
];

const CONFIG = {
  version: 1,
  settings: { "chats.profile": "p1", "chats.provider": "qwen-chat", "help.seen": ["welcome"] },
  profiles: [{ id: "p1", name: "Story writing", plugin_settings: {} }],
  blocks: BLOCKS,
  groups: [],
  templates: [],
  provider_choices: { "qwen-chat": { model: "Qwen3-Max" } },
  connections: [],
  sources: [],
};

const FOLDERS = [
  { id: "", order: [], pinned: ["c1"] },
  { id: "Worlds", order: [] },
  { id: "Drafts", order: [] },
];

// The wireframe's chats: id, name, file, tags.
const CHATS = [
  ["c1", "Harbour story draft", "Harbour story draft.md", ["story", "draft", "rp"]],
  ["c2", "Character sheet: Ilse", "Worlds/Character sheet Ilse.md", ["rp", "characters"]],
  ["c3", "Plot knots", "Worlds/Plot knots.md", ["story"]],
  ["c4", "Feedback on chapter 3", "Feedback on chapter 3.md", ["feedback", "draft"]],
  ["c5", "Plain test", "Plain test.md", []],
];

// One of the first chat's exchanges, as the app saves a turn.
const turn_build = (id, message, reply, tags = []) => ({
  id,
  chat: "c1",
  at: at(1),
  message,
  reply,
  thinking: "Shorter, darker, keep the rock.",
  thought_ms: 14000,
  sent: message,
  received: reply,
  tags,
  profile: "Story writing",
  model: "Qwen3-Max",
  page_url: "https://chat.qwen.ai/c/1",
  blocks: ["Story voice", "Memory", "No clichés", "Your message"],
  notes: [],
});

const TURNS = [
  turn_build(
    "t1",
    "Make the second paragraph shorter and darker.",
    "It was low and salt-grey. Warm, which the rock never was.",
  ),
  turn_build("t2", "Good. Now the door.", "The door had no handle, only a hum.", [
    "draft",
    "story",
    "rp",
  ]),
];

// The wireframe's chats, folders, profile and two exchanges, as the app's own files.
const sample_put = (core) => {
  const put = (root, file, data) => {
    core.files[`${root}/${file}`] = JSON.stringify(data);
  };
  put("app", "config.json", structuredClone(CONFIG));
  put("chats", ".promptpipe/folders.json", FOLDERS);
  CHATS.forEach(([id, name, file, tags], i) =>
    put("chats", `.promptpipe/chats/${id}/meta.json`, {
      id,
      name,
      file,
      tags,
      own: {},
      created: at(i + 1),
      updated: at(i + 1),
    }),
  );
  put("chats", ".promptpipe/chats/c1/turns.json", TURNS);
};

module.exports = { core_build, server_start, sample_put, ROOT, PLATFORM_RELAY };
