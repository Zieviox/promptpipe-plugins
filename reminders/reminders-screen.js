"use strict";
// The Reminders block's own lines on the Block page (reminders.layout): what it reminds of, its
// name and text, when it goes, and a sub-reminder for each detail of the block it reminds of.

const ID = "reminders";

const send_text_get = (send, number) => {
  if (send === "with") return "With the whole reminder";
  if (send === "off") return "Off";
  if (send === "depth")
    return `At depth ${number || 0}${number ? "" : ": just before your message"}`;
  return (number || 1) > 1 ? `Every ${number} messages` : "Every message";
};

const block_open_get = (state) => {
  const top = PP.sheet_top_get(state);
  const block =
    top && top.name === "Block" && state.config.blocks.find((b) => b.id === top.data.id);
  return block && block.plugin === ID ? block : null;
};

// The details of the block it reminds of: what that block's plugin says it gives.
const detail_list_get = (state, block) => {
  const target = block.reminds && state.config.blocks.find((b) => b.id === block.reminds);
  const plugin = target && state.plugins.find((p) => p.id === target.plugin);
  const sub = (key) => (block.details || []).find((d) => d.key === key) || { send: "with" };
  return ((plugin && plugin.manifest.details) || []).map((d) => ({
    KEY: d.key,
    NAME: d.name,
    SUB: send_text_get(sub(d.key).send, sub(d.key).number),
  }));
};

const screen_get = (state) => {
  const block = block_open_get(state);
  if (!block) return { REMINDER: { HERE: false } };
  const target = block.reminds && state.config.blocks.find((b) => b.id === block.reminds);
  const details = detail_list_get(state, block);
  const text = (block.text || "").replace(/\s+/g, " ").trim();
  return {
    REMINDER: {
      HERE: true,
      OWN: !block.reminds,
      REMINDS: target ? PP.block_name_get(state, target) : "Its own text",
      NAME: block.name || "No name",
      TEXT: text.length > 90 ? `${text.slice(0, 90)}…` : text || "Empty",
      SEND: send_text_get(block.send, block.number),
      DETAILS: details,
      HAS_DETAILS: details.length > 0,
    },
  };
};

PP.plugin_set({
  functions: { reminder_screen_get: screen_get, reminder_open_get: block_open_get },
  screen: { data: screen_get },
});
