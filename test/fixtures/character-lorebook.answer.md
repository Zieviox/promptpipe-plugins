plugin.json
```json
{
  "id": "character-lorebook",
  "name": "Character card & lorebook",
  "version": "1.0.0",
  "description": "Adds a character card and keyword-triggered lorebook entries to your messages.",
  "tags": [],
  "pp": 1,
  "min_app": "1.0.0",
  "files": ["main.js", "screens.layout", "GUIDE.md"],
  "guide": "GUIDE.md",
  "settings": [
    {
      "key": "card_when", "type": "choice", "label": "Send the character card",
      "choices": [
        { "value": "first", "label": "With the first message only" },
        { "value": "every", "label": "With every message" }
      ],
      "default": "first"
    },
    { "key": "user_name", "type": "text", "label": "Your name ({{user}})", "default": "User" },
    { "key": "whole_words", "type": "toggle", "label": "Match lore keys as whole words", "default": true },
    { "key": "budget", "type": "number", "label": "Max characters of lore per message", "default": 2000 },
    { "key": "show_notes", "type": "toggle", "label": "Note which lore entries fired", "default": true }
  ]
}
```

main.js
```js
"use strict";
const ID = "character-lorebook";

const FIELDS = [
  ["name", "Name"],
  ["description", "Description"],
  ["personality", "Personality"],
  ["scenario", "Scenario"],
  ["example", "Example dialogue"],
  ["first", "Opening message"],
];

const chat_id = (c) => (c && typeof c === "object" ? c.id : c);
const chat_find = (state, data) =>
  chat_id(data?.chat ?? state?.chat ?? state?.chat_id ?? state?.page?.chat);

const empty_card = () => ({ name: "", description: "", personality: "", scenario: "", example: "", first: "" });

const data_get = (state, chat) => {
  const d = PP.chat_data_get(state, chat, ID) || {};
  return {
    card: { ...empty_card(), ...(d.card || {}) },
    lore: Array.isArray(d.lore) ? d.lore : [],
  };
};

const data_save = (chat, change, message) =>
  PP.apply_try((state) => PP.chat_data_set(state, chat, ID, change(data_get(state, chat))), message);

const keys_parse = (text) =>
  String(text || "").split(",").map((k) => k.trim()).filter(Boolean);

const escape_re = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const key_hit = (text, key, whole) => {
  const k = key.toLowerCase();
  if (!whole || !/^[\w\s'-]+$/.test(k)) return text.includes(k);
  return new RegExp(`(^|[^\\w])${escape_re(k)}($|[^\\w])`).test(text);
};

const macros = (text, name, user) =>
  String(text || "")
    .replaceAll("{{char}}", name || "the character")
    .replaceAll("{{user}}", user || "User");

// ---------- the block ----------

const block_text = (context) => {
  const state = PP.state_get();
  const chat = chat_id(context.chat);
  const d = data_get(state, chat);
  const get = (key) => PP.plugin_setting_get(state, context.chat, ID, key);
  const user = get("user_name") || "User";
  const name = d.card.name;
  const fill = (t) => macros(t, name, user);
  const out = [];

  const c = d.card;
  const has_card = FIELDS.some(([k]) => k !== "first" && c[k]);
  const send_card = context.first || get("card_when") === "every";
  if (has_card && send_card) {
    const lines = [`[Character: ${name || "Unnamed"}]`];
    if (c.description) lines.push(fill(c.description));
    if (c.personality) lines.push(`Personality: ${fill(c.personality)}`);
    if (c.scenario) lines.push(`Scenario: ${fill(c.scenario)}`);
    if (c.example) lines.push(`Example dialogue:\n${fill(c.example)}`);
    if (c.first && context.first) lines.push(`Opening line to start from: ${fill(c.first)}`);
    out.push(lines.join("\n"));
  }

  const message = String(context.message?.text ?? context.message ?? "").toLowerCase();
  const whole = !!get("whole_words");
  const budget = Number(get("budget")) || 0;
  const fired = d.lore
    .filter((e) => e.enabled !== false && e.content)
    .filter((e) => e.constant || (e.keys || []).some((k) => key_hit(message, k, whole)))
    .sort((a, b) => (a.order ?? 100) - (b.order ?? 100));

  const used = [];
  let size = 0;
  for (const e of fired) {
    const text = fill(e.content);
    if (budget && size + text.length > budget) continue;
    size += text.length;
    used.push({ e, text });
  }
  if (used.length) {
    out.push("[World info]\n" + used.map((u) => `- ${u.text}`).join("\n"));
    if (get("show_notes") && context.note) {
      context.note(`Lore: ${used.map((u) => u.e.name || (u.e.keys || [])[0] || "entry").join(", ")}`);
    }
  }
  return out.join("\n\n");
};

// ---------- import / export ----------

const lore_from = (book) => {
  const list = Array.isArray(book.entries) ? book.entries : Object.values(book.entries || {});
  return list.map((e) => ({
    id: PP.id_create(),
    name: e.comment || e.name || "",
    keys: (e.keys || e.key || []).map(String),
    content: e.content || "",
    enabled: e.enabled ?? !e.disable,
    constant: !!e.constant,
    order: e.insertion_order ?? e.order ?? 100,
  }));
};

const import_parse = (text) => {
  const j = JSON.parse(text);
  const src = j.data && String(j.spec || "").startsWith("chara_card") ? j.data : j;
  const out = { card: null, lore: [] };
  if (src.name !== undefined || src.description !== undefined || src.first_mes !== undefined) {
    out.card = {
      name: src.name || "",
      description: src.description || "",
      personality: src.personality || "",
      scenario: src.scenario || "",
      example: src.mes_example || "",
      first: src.first_mes || "",
    };
  }
  const book = src.character_book || (src.entries ? src : null);
  if (book) out.lore = lore_from(book);
  if (!out.card && !out.lore.length) throw new Error("No character card or lorebook found");
  return out;
};

const export_build = (d) =>
  JSON.stringify(
    {
      spec: "chara_card_v2",
      spec_version: "2.0",
      data: {
        name: d.card.name,
        description: d.card.description,
        personality: d.card.personality,
        scenario: d.card.scenario,
        first_mes: d.card.first,
        mes_example: d.card.example,
        character_book: {
          entries: d.lore.map((e, i) => ({
            id: i,
            comment: e.name || "",
            keys: e.keys || [],
            content: e.content,
            enabled: e.enabled !== false,
            constant: !!e.constant,
            insertion_order: e.order ?? 100,
          })),
        },
      },
    },
    null,
    2
  );

// ---------- screens (screens.layout) ----------

const short = (t, n = 60) => {
  const s = String(t || "").replace(/\s+/g, " ").trim();
  return s.length > n ? s.slice(0, n) + "…" : s || "empty";
};

const top_get = (state) => PP.sheet_top_get(state) || { data: {} };
const SHEETS = ["Character card", "Lorebook", "Lore entry"];

// The data screens.layout reads, only while one of its sheets is on top.
const screen_data = (state) => {
  const top = top_get(state);
  if (!SHEETS.includes(top.name)) return {};
  const d = data_get(state, top.data.chat);
  const e = d.lore.find((x) => x.id === top.data.id) || {};
  return {
    CL: {
      CARD: FIELDS.map(([field, label]) => ({ FIELD: field, LABEL: label, TEXT: short(d.card[field]) })),
      COUNT: `${d.lore.length} entries`,
      LORE: d.lore.map((x) => ({
        ID: x.id,
        NAME: x.name || (x.keys || []).join(", ") || "New entry",
        TEXT: `${x.enabled === false ? "off · " : ""}${x.constant ? "always · " : ""}${short(x.content, 40)}`,
      })),
      ENTRY: {
        NAME: short(e.name),
        KEYS: short((e.keys || []).join(", ")),
        CONTENT: short(e.content),
        ORDER: String(e.order ?? 100),
        ENABLED: e.enabled === false ? "off" : "on",
        ALWAYS: e.constant ? "on" : "off",
      },
    },
  };
};

const entry_edit = (state, field, label) => {
  const { chat, id } = top_get(state).data;
  const e = data_get(state, chat).lore.find((x) => x.id === id) || {};
  const value = field === "keys" ? (e.keys || []).join(", ") : String(e[field] ?? "");
  PP.dialog_open({ title: label, value, ok: "Save", command: "cl-entry-save", data: { chat, id, field } });
};
const entry_flip = (state, field) => {
  const { chat, id } = top_get(state).data;
  const on = (y) => (field === "enabled" ? y.enabled !== false : !!y[field]);
  return data_save(chat, (x) => ({ ...x, lore: x.lore.map((y) => (y.id === id ? { ...y, [field]: !on(y) } : y)) }), "Lorebook: toggle");
};

const screen_functions = {
  cl_field_edit: (state, item) => {
    const chat = top_get(state).data.chat;
    const d = data_get(state, chat);
    PP.dialog_open({ title: item.LABEL, value: d.card[item.FIELD], ok: "Save", command: "cl-field-save", data: { chat, field: item.FIELD } });
  },
  cl_entry_add: async (state) => {
    const chat = top_get(state).data.chat;
    const id = PP.id_create();
    await data_save(chat, (x) => ({ ...x, lore: [...x.lore, { id, name: "", keys: [], content: "", enabled: true, constant: false, order: 100 }] }), "Lorebook: add entry");
    PP.sheet_open("Lore entry", { chat, id });
  },
  cl_entry_open: (state, item) => PP.sheet_open("Lore entry", { chat: top_get(state).data.chat, id: item.ID }),
  cl_name_edit: (state) => entry_edit(state, "name", "Name"),
  cl_keys_edit: (state) => entry_edit(state, "keys", "Keys"),
  cl_content_edit: (state) => entry_edit(state, "content", "Content"),
  cl_order_edit: (state) => entry_edit(state, "order", "Order"),
  cl_enabled_flip: (state) => entry_flip(state, "enabled"),
  cl_always_flip: (state) => entry_flip(state, "constant"),
  cl_entry_delete: async (state) => {
    const { chat, id } = top_get(state).data;
    await data_save(chat, (x) => ({ ...x, lore: x.lore.filter((y) => y.id !== id) }), "Lorebook: delete entry");
    PP.sheet_close();
  },
};

// ---------- commands ----------

const commands = [
  {
    id: "cl-character", label: "Character card", place: "Chat", key: "",
    run: (state, data) => PP.sheet_open("Character card", { chat: chat_find(state, data) }),
  },
  {
    id: "cl-lorebook", label: "Lorebook", place: "Chat", key: "",
    run: (state, data) => PP.sheet_open("Lorebook", { chat: chat_find(state, data) }),
  },
  {
    id: "cl-import", label: "Import card or lorebook (paste JSON)", place: "Chat", key: "",
    run: (state, data) =>
      PP.dialog_open({
        title: "Paste card or lorebook JSON",
        value: "",
        ok: "Import",
        command: "cl-import-run",
        data: { chat: chat_find(state, data) },
      }),
  },
  {
    id: "cl-export", label: "Copy card + lorebook as JSON", place: "Chat", key: "",
    run: async (state, data) => {
      const d = data_get(state, chat_find(state, data));
      await PP.call_send("clipboard_write", { text: export_build(d) });
      PP.toast("Copied");
    },
  },
  {
    id: "cl-field-save", label: "Save character field", place: "Chat", key: "",
    run: async (state, data) => {
      await data_save(data.chat, (d) => ({ ...d, card: { ...d.card, [data.field]: data.value ?? "" } }), "Character card: edit");
    },
  },
  {
    id: "cl-entry-save", label: "Save lore field", place: "Chat", key: "",
    run: async (state, data) => {
      const raw = data.value ?? "";
      const value = data.field === "keys" ? keys_parse(raw) : data.field === "order" ? Number(raw) || 100 : raw;
      await data_save(
        data.chat,
        (d) => ({ ...d, lore: d.lore.map((e) => (e.id === data.id ? { ...e, [data.field]: value } : e)) }),
        "Lorebook: edit entry"
      );
    },
  },
  {
    id: "cl-import-run", label: "Import card or lorebook", place: "Chat", key: "",
    run: async (state, data) => {
      let parsed;
      try {
        parsed = import_parse(data.value || "");
      } catch (err) {
        PP.toast(`Import failed: ${err.message}`, true);
        return;
      }
      await data_save(
        data.chat,
        (d) => ({ card: parsed.card || d.card, lore: [...d.lore, ...parsed.lore] }),
        "Import character card / lorebook"
      );
      PP.toast(`Imported${parsed.card ? " card" : ""}${parsed.lore.length ? ` + ${parsed.lore.length} entries` : ""}`);
    },
  },
];

PP.plugin_set({
  hooks: { block_text },
  commands,
  screen: { data: screen_data, functions: screen_functions },
});
```

screens.layout
```
# Character card
## @CL.CARD L
### @LABEL @cl_field_edit
#### @TEXT T
## Back <

# Lorebook
## @CL.COUNT T_hint
## ＋ Add entry @cl_entry_add
## @CL.LORE L
### @NAME @cl_entry_open
#### @TEXT T
## Back <

# Lore entry
## Name @cl_name_edit
### @CL.ENTRY.NAME T
## Keys (comma separated) @cl_keys_edit
### @CL.ENTRY.KEYS T
## Content @cl_content_edit
### @CL.ENTRY.CONTENT T
## Order (low goes first) @cl_order_edit
### @CL.ENTRY.ORDER T
## Enabled @cl_enabled_flip
### @CL.ENTRY.ENABLED T
## Always included @cl_always_flip
### @CL.ENTRY.ALWAYS T
## Delete entry @cl_entry_delete
## Back <
```

GUIDE.md
```md
# Character card & lorebook

Turn this block on in a profile. Each chat then has its own character and lorebook.

## Use it
Open a chat's sheet (**Chat**) and pick:
- **Character card**: edit name, description, personality, scenario, example dialogue and opening message.
- **Lorebook**: add entries. Each has comma-separated **keys**, **content**, an **order**, and toggles for **Enabled** and **Always included**.
- **Import card or lorebook**: paste JSON. Character Card V1/V2 JSON and SillyTavern world-info JSON both work. PNG cards aren't read; extract the JSON from them first.
- **Copy card + lorebook as JSON**: exports a `chara_card_v2` file's contents to the clipboard.

## What gets sent
- The character card goes out with the first message, or with every message (setting).
- A lore entry goes out when one of its keys appears in your message, or always if marked "Always included".
- Entries are sorted by order, and stop once the character budget is used.
- `{{char}}` and `{{user}}` are filled in (set your name in the plugin's settings).

## Notes
- Edit dialogs hand the typed text to their command as `data.value`.
- Matching only looks at the message being sent, not earlier ones.
```
