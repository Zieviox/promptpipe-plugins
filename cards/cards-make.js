"use strict";
// Making a character or a persona with AI (D51; Gtex 2026-12-12: "command list support where the
// user can make things with Ai there like plugins, characters, and personas", "For now 1 +
// import support"): "/character" or "/persona" in the message box, then what it is like. The
// request goes to the open chat's provider in a new chat, as typed (no profile), with the
// pictures attached to the box. A reply with the card or the persona in a JSON code block gets
// a line under it, "Add … to Characters" or "Add … to Personas", which opens the preview (D41,
// D49); any reply's ⋮ menu has both, and says why when the reply holds neither (D52). The first
// picture attached to the request becomes its picture.

const CARD_SHAPE = {
  spec: "chara_card_v2",
  spec_version: "2.0",
  data: {
    name: "",
    description: "",
    personality: "",
    scenario: "",
    first_mes: "",
    mes_example: "",
    creator_notes: "",
    system_prompt: "",
    post_history_instructions: "",
    alternate_greetings: [],
    tags: [],
    creator: "",
    character_version: "1.0",
    extensions: {},
  },
};

const PERSONA_SHAPE = { persona: { name: "", pronouns: "", description: "" } };

const ASK = {
  character: (picture) => [
    `Make a character card for a roleplay app from my description${picture}.`,
    "Answer with one JSON code block in the Character Card V2 format below. Keep every key.",
    'Use {{char}} for the character\'s name and {{user}} for me in the text. "first_mes" is the',
    "character's first message to me, in the character's own voice.",
    `\`\`\`json\n${JSON.stringify(CARD_SHAPE, null, 2)}\n\`\`\``,
  ],
  persona: (picture) => [
    `Make a persona for me for a roleplay app (who I am in the story) from my description${picture}.`,
    "Answer with one JSON code block in the format below.",
    '"description": 100 to 200 words in the third person: how I look, how I act, and what a story',
    "partner must know. Use {{user}} for my name.",
    `\`\`\`json\n${JSON.stringify(PERSONA_SHAPE, null, 2)}\n\`\`\``,
  ],
};

const picture_find = (attachments) =>
  (attachments || []).some((a) => String(a.mime_type || "").startsWith("image/"));

// The command: what you typed after "/character" or "/persona" goes in a new chat with the request.
const request_send =
  (type, label) =>
  async (state, { text, attachments }) => {
    const picture = picture_find(attachments);
    if (!text && !picture) return PP.toast(`Type what it is like after /${type}`, true);
    const ask = ASK[type](picture ? " and the picture I attached" : "").join("\n");
    const message = `${ask}\n\nMy description: ${text || "as the picture shows"}`;
    const name = `${label}: ${(text || "from a picture").slice(0, 40)}`;
    return PP.chat_message_send({ name, message, attachments });
  };

// ---------- a reply that holds one ----------

// The JSON code blocks of a reply, read (a whole reply that is JSON too).
const json_list_get = (text) => {
  const blocks = [...String(text || "").matchAll(/```(?:json)?[^\n]*\n([\s\S]*?)\n\s*```/gi)];
  const found = [];
  for (const body of blocks.length ? blocks.map((m) => m[1]) : [text]) {
    try {
      found.push(JSON.parse(body));
    } catch {
      // not JSON: not a card or a persona
    }
  }
  return found;
};

// What a reply holds: { card } (a card, as read) or { persona }; null when neither.
const reply_read = (text) => {
  for (const j of json_list_get(text)) {
    if (j && j.persona && j.persona.name) return { persona: j.persona };
    if (j && j.data && j.data.name && ("first_mes" in j.data || "description" in j.data))
      return { card: PP.card_parse({ text: JSON.stringify(j) }) };
  }
  return null;
};

// Read once for each reply's text: a reply is read again only when its text changes.
const seen = new Map(); // turn id -> { reply, found }: a cache, not data
const reply_found_get = (turn) => {
  const known = seen.get(turn.id);
  if (known && known.reply === turn.reply) return known.found;
  let found = null;
  try {
    found = /[{]/.test(turn.reply || "") ? reply_read(turn.reply) : null;
  } catch {
    found = null; // a JSON that is not a card the app can read: no line
  }
  seen.set(turn.id, { reply: turn.reply, found });
  return found;
};

// The first picture attached to the request, made like a card's picture; "" when none.
const picture_read = async (turn) => {
  const a = (turn.attachments || []).find((x) => String(x.mime_type || "").startsWith("image/"));
  if (!a) return { picture: "" };
  const [file] = await PP.call_send("file_read", {
    root: "chats",
    path: a.path,
    encoding: "base64",
  });
  if (!file) return { picture: "", picture_error: `${a.name} is not there any more` };
  return PP.card_picture_create(PP.base64_decode(file.data)).then(
    (picture) => ({ picture }),
    (error) => ({ picture: "", picture_error: String((error && error.message) || error) }),
  );
};

const reply_card_open = async (turn, card) => {
  const made = await picture_read(turn);
  PP.card_preview_open([{ card, ...made, name: "The AI's reply", png: "" }]);
};

const reply_persona_open = async (turn, p) => {
  const made = await picture_read(turn);
  const persona = { name: String(p.name), pronouns: String(p.pronouns || "") };
  const description = String(p.description || "");
  PP.persona_preview_open([{ ...persona, description, ...made, file: "The AI's reply" }]);
};

// The line under such a reply (a plugin's `turn_render`): a tap opens the preview.
const turn_render = (turn) => {
  if (!turn || !turn.reply) return null;
  const found = reply_found_get(turn);
  if (found && found.card)
    return {
      after: {
        text: `Add “${found.card.data.name}” to Characters`,
        run: () => reply_card_open(turn, found.card),
      },
    };
  if (found && found.persona)
    return {
      after: {
        text: `Add “${found.persona.name}” to Personas`,
        run: () => reply_persona_open(turn, found.persona),
      },
    };
  return null;
};

// Why a reply gives no card or persona, in words (the reply's ⋮ menu says it; nothing fails silently).
const NAMES = { card: ["a character card", "data.name"], persona: ["a persona", "persona.name"] };
const reply_why_get = (text, type, error) => {
  if (error) return `The ${type} in this reply can't be read: ${error}`;
  if (!/[{]/.test(text)) return "This reply has no JSON. Ask the AI for one JSON code block.";
  if (!json_list_get(text).length)
    return "The JSON in this reply can't be read. Ask the AI for one JSON code block, with no other text in it.";
  const [what, key] = NAMES[type];
  return `The JSON in this reply is not ${what}: it has no ${key}.`;
};

// A reply's ⋮ menu: "Add to Characters" or "Add to Personas" on any reply (Gtex 2026-12-13: "Can
// we have the options always there in message options?"). The preview opens, or a toast says why.
const reply_add =
  (type) =>
  async (state, { turn }) => {
    const text = String((turn && turn.reply) || "");
    let found = null;
    let error = "";
    try {
      found = reply_read(text);
    } catch (e) {
      error = String((e && e.message) || e);
    }
    const thing = found && found[type];
    if (!thing) return PP.toast(reply_why_get(text, type, error), true);
    return type === "card" ? reply_card_open(turn, thing) : reply_persona_open(turn, thing);
  };

const command_build = (slash, label, run) => ({
  id: `${slash}_make`,
  label,
  slash,
  place: "",
  key: "",
  run,
});

PP.plugin_set({
  hooks: { turn_render },
  commands: [
    command_build(
      "character",
      "Make a character with AI",
      request_send("character", "Make a character"),
    ),
    command_build("persona", "Make a persona with AI", request_send("persona", "Make a persona")),
    {
      id: "reply_card_add",
      label: "Add to Characters",
      place: "Reply",
      key: "",
      run: reply_add("card"),
    },
    {
      id: "reply_persona_add",
      label: "Add to Personas",
      place: "Reply",
      key: "",
      run: reply_add("persona"),
    },
  ],
});
