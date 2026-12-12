"use strict";
// Bringing cards in (D41): picked files, or a link to a card file or a card's page (Chub's
// public card and picture: api.chub.ai, the way SillyTavern's link import reads it). Each card
// read goes to the preview (the "Card preview" sheet) before it is added.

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

// One file's bytes as { card, picture, name, png }; `png` keeps a PNG card's own file for export.
const bytes_read = async (bytes, name) => {
  const card = PP.card_parse({ bytes });
  const is_png = PP.png_validate(bytes);
  const picture = is_png ? await picture_create(bytes).catch(() => "") : "";
  return { card, picture, name, png: is_png ? PP.base64_encode(bytes) : "" };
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
  const r = await PP.call_send("http_fetch", { url, method: "GET", encoding: "base64" });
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

const chub_card_get = (node, project) => {
  const def = node.definition || {};
  const json = { spec: "chara_card_v2", data: { ...def, name: def.name || node.name } };
  const bytes = new TextEncoder().encode(JSON.stringify(json));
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
