"use strict";
// What the Reminders lines on the Block page do: each tap opens a dialog, and the dialog's
// command saves the block.

const SENDS = [
  ["every_n:2", "Every 2 messages"],
  ["every_n:3", "Every 3 messages"],
  ["every_n:5", "Every 5 messages"],
  ["every_n:10", "Every 10 messages"],
  ["depth:0", "At depth 0: just before your message"],
  ["depth:2", "At depth 2"],
  ["depth:4", "At depth 4"],
];
const DETAIL_SENDS = [["with:0", "With the whole reminder"], ...SENDS, ["off:0", "Off"]];

const block_save = (id, fields) =>
  PP.apply_try((s) => PP.record_set(s, { collection: "blocks", id, fields }), "reminder changed");

// "every_n:5" as { send, number }.
const send_read = (value) => {
  const [send, number] = String(value).split(":");
  return { send, number: Number(number) || 0 };
};

const reminds_open = (state) => {
  const block = PP.reminder_open_get(state);
  const others = state.config.blocks.filter(
    (b) => b.profile === block.profile && b.type !== "message" && b.plugin !== "reminders",
  );
  const choices = [["", "Its own text"], ...others.map((b) => [b.id, PP.block_name_get(state, b)])];
  PP.dialog_open({
    title: "Remind of",
    choices,
    command: "reminder_save",
    data: { id: block.id, field: "reminds" },
  });
};

const field_open = (field, title) => (state) => {
  const block = PP.reminder_open_get(state);
  const value = String(block[field] || "");
  PP.dialog_open({
    title,
    value,
    ok: "Save",
    command: "reminder_save",
    data: { id: block.id, field },
  });
};

const send_open = (state) => {
  const block = PP.reminder_open_get(state);
  const data = { id: block.id, field: "time" };
  PP.dialog_open({ title: "Send it", choices: SENDS, command: "reminder_save", data });
};

const detail_open = (state, item) => {
  const block = PP.reminder_open_get(state);
  const data = { id: block.id, field: "detail", key: item.KEY };
  PP.dialog_open({
    title: `${item.NAME}: send it`,
    choices: DETAIL_SENDS,
    command: "reminder_save",
    data,
  });
};

// A dialog's answer saved: the field it was for, from its choice or its text.
const save = (state, { id, field, key, value, choice }) => {
  const block = state.config.blocks.find((b) => b.id === id);
  if (!block) return;
  if (field === "time") return block_save(id, send_read(choice));
  if (field === "reminds") return block_save(id, { reminds: choice || "", details: [] });
  if (field !== "detail") return block_save(id, { [field]: value });
  const others = (block.details || []).filter((d) => d.key !== key);
  return block_save(id, { details: [...others, { key, ...send_read(choice) }] });
};

PP.plugin_set({
  screen: {
    functions: {
      reminder_reminds_open: reminds_open,
      reminder_name_open: field_open("name", "Name"),
      reminder_text_open: field_open("text", "Text"),
      reminder_send_open: send_open,
      reminder_detail_open: detail_open,
    },
  },
  commands: [{ id: "reminder_save", label: "Save a reminder", place: "", key: "", run: save }],
});
