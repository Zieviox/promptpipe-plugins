"use strict";
// Bringing cards in (D41): picked files, or a link to a card file or a card's page (Chub's
// public card and picture: api.chub.ai, the way SillyTavern's link import reads it). Each card
// read goes to the preview (the "Card preview" sheet) before it is added.
// Shared with other plugins (the Card sites plugin uses them): `card_link_read`,
// `card_bytes_read` (a card's PNG or JSON bytes), `card_node_read` (Chub's public data),
// `card_picture_create` (a picture with no card in it, as a card's picture) and
// `card_preview_open`.

// A card's picture: a square from the top of the image, 384 px, as a small data URL.
const picture_create = async (bytes) => {
  const bitmap = await createImageBitmap(new Blob([bytes]));
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = new OffscreenCanvas(384, 384);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, side, side, 0, 0, 384, 384);
  const blob = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.85 });
  return new Promise((done) => {
    const reader = new FileReader();
    reader.onload = () => done(reader.result);
    reader.readAsDataURL(blob);
  });
};

// One file's bytes as { card, picture, picture_error, name, png }; `png` keeps a PNG card's own
// file for export. A picture that can't be made says why (the preview shows it; Gtex 2026-12-12:
// an AI Character Cards card came with no picture and nothing said why).
const bytes_read = async (bytes, name) => {
  const card = PP.card_parse({ bytes });
  const is_png = PP.png_validate(bytes);
  const made = is_png
    ? await picture_create(bytes).then(
        (picture) => ({ picture }),
        (error) => ({ why: String((error && error.message) || error) }),
      )
    : {};
  const png = is_png ? PP.base64_encode(bytes) : "";
  return { card, picture: made.picture || "", picture_error: made.why || "", name, png };
};

// The cards in the files picked; a file that is not a card says so in a toast.
const files_read = async (files) => {
  const found = [];
  for (const file of files) {
    try {
      found.push(await bytes_read(PP.base64_decode(file.data), file.name));
    } catch (error) {
      PP.toast(`${file.name}: ${error.message}`, true);
    }
  }
  return found;
};

const preview_open = (found) => found.length && PP.sheet_open("Card preview", { cards: found });

const card_import = async () => {
  const files = await PP.call_send("picker_open", {
    types: ["image/png", "application/json"],
    many: true,
  });
  preview_open(await files_read(files || []));
};

// A link: a card file (PNG or JSON), or a Chub character page (its public card and picture).
const CHUB =
  /^https?:\/\/(?:www\.)?(?:chub\.ai|characterhub\.org)\/characters\/([^/?#]+)\/([^/?#]+)/;

const url_bytes_get = async (url) => {
  const r = await PP.call_send("http_fetch", {
    url,
    method: "GET",
    headers: { Accept: "application/json, image/*, */*" },
    encoding: "base64",
  });
  if (!r || r.status >= 400) throw new Error(`The link answered ${r ? r.status : "nothing"}.`);
  return PP.base64_decode(r.body);
};

const chub_read = async ([, creator, project]) => {
  const api = `https://api.chub.ai/api/characters/${creator}/${project}?full=true`;
  const node = JSON.parse(new TextDecoder().decode(await url_bytes_get(api))).node || {};
  const avatar = node.max_res_url || node.avatar_url;
  if (avatar)
    return bytes_read(await url_bytes_get(avatar), `${project}.png`).catch(() =>
      chub_card_get(node, project),
    );
  return chub_card_get(node, project);
};

// Chub's names for a card's fields. Chub's `personality` is the description and its
// `description` is the creator notes. The map comes from card-fetcher (chubai.go, MIT,
// Copyright (c) 2025 digital-foxy).
const CHUB_FIELDS = {
  description: "personality",
  personality: "tavern_personality",
  scenario: "scenario",
  first_mes: "first_message",
  mes_example: "example_dialogs",
  creator_notes: "description",
  system_prompt: "system_prompt",
  post_history_instructions: "post_history_instructions",
};

// A card from Chub's public data (`node`, with its `definition`): a V2 card with no picture.
const chub_card_get = (node, project) => {
  const def = node.definition || {};
  const data = { name: def.name || node.name || "" };
  for (const [key, chub] of Object.entries(CHUB_FIELDS)) data[key] = String(def[chub] || "");
  data.alternate_greetings = Array.isArray(def.alternate_greetings) ? def.alternate_greetings : [];
  data.tags = Array.isArray(node.topics) ? node.topics : [];
  data.creator = String(node.fullPath || "").split("/")[0];
  const book = def.embedded_lorebook;
  if (book && Array.isArray(book.entries) && book.entries.length) data.character_book = book;
  const bytes = new TextEncoder().encode(JSON.stringify({ spec: "chara_card_v2", data }));
  return { card: PP.card_parse({ bytes }), picture: "", name: `${project}.json`, png: "" };
};

const link_read = async (url) => {
  const chub = url.match(CHUB);
  if (chub) return chub_read(chub);
  return bytes_read(await url_bytes_get(url), url.split("/").pop().split("?")[0] || "card");
};

const card_link_open = () =>
  PP.dialog_open({
    title: "Import a card from a link",
    value: "",
    ok: "Import",
    command: "card_link_import",
  });

const card_link_import = async (state, { value }) => {
  try {
    preview_open([await link_read(String(value || "").trim())]);
  } catch (error) {
    PP.toast(`The link: ${error.message}`, true);
  }
};

PP.plugin_set({
  functions: {
    card_import,
    card_link_open,
    card_link_read: link_read,
    card_bytes_read: bytes_read,
    card_picture_create: picture_create,
    card_node_read: chub_card_get,
    card_preview_open: preview_open,
  },
  commands: [
    {
      id: "card_link_import",
      label: "Import a card from a link",
      place: "",
      key: "",
      run: card_link_import,
    },
    {
      id: "card_import",
      label: "Import character cards",
      place: "Profile",
      key: "",
      run: card_import,
    },
    {
      id: "cards_library",
      label: "Characters in the Library",
      place: "Block",
      key: "",
      run: () => PP.sheet_open("prompts"),
    },
  ],
});
