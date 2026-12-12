"use strict";
// Reminders (D42): a block that sends a text again every N messages, or at depth N (N messages up
// from the newest; the app puts it there). Its text is its own, a Prompt Library prompt's, or
// another block's of the profile (`reminds`, the block's id). A block that gives details (like
// the Character card's fields) can have a sub-reminder for each detail: `details`, a list of
// { key, send, number } where send is "with" (only with the whole reminder), "every_n", "depth"
// or "off".

const reminder_send_get = (send, number, context) =>
  send === "depth" || context.first || context.count % Math.max(1, number || 1) === 0;

const own_text_get = (state, block) => {
  const linked = block.link && state.prompts.find((p) => p.id === block.link);
  return ((linked ? linked.text : block.text) || "").trim();
};

// The reminded block's details that are on, with their sub-reminders ({ text, send, number }),
// or the whole text as one detail when it gives none.
const detail_list_build = (state, block, built) => {
  if (!block.reminds) return [{ text: own_text_get(state, block), send: "with" }];
  const reminded = built[block.reminds] || { text: "", details: [] };
  if (!reminded.details.length) return [{ text: reminded.text, send: "with" }];
  const sub = (key) => (block.details || []).find((d) => d.key === key) || { send: "with" };
  const on = reminded.details.filter((d) => d.on !== false);
  return on.map((d) => ({ ...sub(d.key), text: d.text }));
};

// Whether a detail goes with this message: "with" goes when the whole reminder does.
const detail_send_get = (block, detail, context) => {
  if (detail.send === "with") return reminder_send_get(block.send, block.number, context);
  return detail.send !== "off" && reminder_send_get(detail.send, detail.number, context);
};

// The depth a detail goes at, or null when it goes in the block's own place.
const detail_depth_get = (block, detail) => {
  if (detail.send === "with") return block.send === "depth" ? block.number || 0 : null;
  return detail.send === "depth" ? detail.number || 0 : null;
};

// What goes now: the details that are due, as this block's text or at their depth.
const block_text = (context) => {
  const block = context.block;
  const details = detail_list_build(PP.state_get(), block, context.built || {});
  const going = details.filter((d) => d.text && detail_send_get(block, d, context));
  const here = going.filter((d) => detail_depth_get(block, d) === null);
  const deep = going.filter((d) => detail_depth_get(block, d) !== null);
  const depth = deep.map((d) => ({ number: detail_depth_get(block, d), text: d.text }));
  return { text: here.map((d) => d.text).join("\n\n"), depth };
};

PP.plugin_set({ hooks: { block_text } });
