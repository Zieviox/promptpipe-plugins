"use strict";
// Making a plugin with AI from the message box (D51): "/plugin", then what it should do. The
// plugin guide and the request go to the open chat's provider in a new chat, as typed (no
// profile), the way Make a plugin with AI's "Copy the guide for an AI" asks. A reply with a
// plugin.json among its files gets a line under it, "Install the plugin …": the files the reply
// names (`answer_parse`) are installed as an AI's answer is on Make a plugin with AI. Any reply's
// ⋮ menu has "Install as a plugin" too (D52).

const plugin_request_send = async (state, { text, attachments }) => {
  if (!text) return PP.toast("Type what the plugin should do after /plugin", true);
  const guide = await (await fetch("/docs/PLUGINS.md")).text();
  const ask = [
    `Using the guide above, write a promptpipe plugin that: ${text}`,
    "Give every file, each with its name on the line before its code block.",
  ];
  const message = `${guide}\n\n---\n\n${ask.join("\n")}`;
  return PP.chat_message_send({
    name: `Make a plugin: ${text.slice(0, 40)}`,
    message,
    attachments,
  });
};

// The plugin a reply's files make: its manifest's name and the files; null when none.
const seen = new Map(); // turn id -> { reply, found }: a cache, not data
const plugin_found_get = (turn) => {
  const known = seen.get(turn.id);
  if (known && known.reply === turn.reply) return known.found;
  let found = null;
  try {
    const files = /plugin\.json/.test(turn.reply) ? PP.answer_parse(turn.reply) : {};
    const manifest = files["plugin.json"] && JSON.parse(files["plugin.json"]);
    found = manifest && manifest.id ? { name: manifest.name || manifest.id, files } : null;
  } catch {
    found = null; // a plugin.json that is not JSON: no line
  }
  seen.set(turn.id, { reply: turn.reply, found });
  return found;
};

// The line under such a reply (a plugin's `turn_render`): a tap installs it.
const turn_render = (turn) => {
  const found = turn && turn.reply ? plugin_found_get(turn) : null;
  if (!found) return null;
  const run = () => PP.command_run("plugin_install", { files: found.files });
  return { after: { text: `Install the plugin “${found.name}”`, run } };
};

// A reply's ⋮ menu: "Install as a plugin" on any reply (Gtex 2026-12-13: "Can we have the options
// always there in message options?", D52). The files install, or a toast says why not.
const reply_install = (state, { turn }) => {
  const text = String((turn && turn.reply) || "");
  const files = PP.answer_parse(text);
  if (!files["plugin.json"])
    return PP.toast(
      Object.keys(files).length
        ? "This reply has no plugin.json. Ask the AI for every file, plugin.json first."
        : "This reply has no files. Each file needs its name on the line before its code block.",
      true,
    );
  return PP.command_run("plugin_install", { files });
};

PP.plugin_set({
  hooks: { turn_render },
  commands: [
    {
      id: "plugin_request_send",
      label: "Make a plugin with AI",
      slash: "plugin",
      place: "",
      key: "",
      run: plugin_request_send,
    },
    {
      id: "reply_plugin_install",
      label: "Install as a plugin",
      place: "Reply",
      key: "",
      run: reply_install,
    },
  ],
});
