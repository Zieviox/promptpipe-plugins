"use strict";
// Reads a character card (a PNG with the card in a text chunk, or a JSON file) into the card's own
// data: the V2/V3 `data` object, kept exactly as it came (so what we don't use is written back
// unchanged). V1's six top-level fields are the same names, so V1 is that object too. Pure.

const PNG_START = [137, 80, 78, 71, 13, 10, 26, 10];

const png_validate = (bytes) => PNG_START.every((b, i) => bytes[i] === b);

const bytes_number_get = (b, at) => ((b[at] << 24) | (b[at + 1] << 16) | (b[at + 2] << 8) | b[at + 3]) >>> 0;

const bytes_text_get = (b, from, to) => {
  let text = "";
  for (let i = from; i < to; i += 1) text += String.fromCharCode(b[i]);
  return text;
};

// The PNG's tEXt chunks as { keyword: text }.
const png_text_read = (bytes) => {
  const texts = {};
  let at = 8;
  while (at + 8 <= bytes.length) {
    const size = bytes_number_get(bytes, at);
    const type = bytes_text_get(bytes, at + 4, at + 8);
    if (type === "IEND") break;
    if (type === "tEXt") {
      const body = bytes_text_get(bytes, at + 8, at + 8 + size);
      const cut = body.indexOf("\0");
      texts[body.slice(0, cut)] = body.slice(cut + 1);
    }
    at += 12 + size;
  }
  return texts;
};

const json_decode = (base64) => JSON.parse(new TextDecoder().decode(PP.base64_decode(base64)));

// The card's JSON from a PNG: V3 (`ccv3`) wins over V2 (`chara`).
const card_png_read = (bytes) => {
  const texts = png_text_read(bytes);
  const found = texts.ccv3 || texts.chara;
  if (!found) throw new Error("This picture has no character card in it.");
  return json_decode(found);
};

const FORMATS = { chara_card_v3: "V3", chara_card_v2: "V2" };

// The card in a V2/V3 envelope, or a bare V1.
const card_version_get = (json) => {
  const format = FORMATS[json.spec];
  if (format && json.data) return { format, data: json.data };
  if (typeof json.name === "string" && "first_mes" in json) return { format: "V1", data: json };
  throw new Error("This isn't a character card (V1, V2 or V3).");
};

// What a file holds: `{ format, data }`. `file` is { bytes } (a picture or a JSON file) or { text }.
const card_parse = (file) => {
  const png = file.bytes && png_validate(file.bytes);
  const json = png ? card_png_read(file.bytes) : JSON.parse(file.text ?? new TextDecoder().decode(file.bytes));
  const card = card_version_get(json);
  if (!card.data.name) throw new Error("This card has no name.");
  return card;
};

// The card as a file's text: V2 or V3 JSON, the data inside its envelope.
const card_format = (card, format) =>
  JSON.stringify(
    format === "V3"
      ? { spec: "chara_card_v3", spec_version: "3.0", data: card.data }
      : { spec: "chara_card_v2", spec_version: "2.0", data: card.data },
    null,
    2,
  );

PP.plugin_set({ functions: { card_parse, card_format } });
