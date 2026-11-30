"use strict";
// Every plugin's functions (PP.plugin_set) have their own names: two with one name means the
// later one silently replaces the other (the screen's chat_data_get once broke Memory and Send).
// Each file runs against a stand-in PP that answers anything, so only the names count.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const any = new Proxy(function () {}, {
  get: (t, k) => (k === Symbol.toPrimitive ? () => "" : any),
  apply: () => any,
  construct: () => any,
});

const names_of = (file, seen) => {
  const PP = new Proxy(
    {},
    {
      get: (t, k) =>
        k === "plugin_set"
          ? (def) =>
              Object.keys((def && def.functions) || {}).forEach((n) => (seen[n] ||= []).push(file))
          : any,
    },
  );
  const args = ["PP", "window", "document", "markdownit", "addEventListener", "matchMedia"];
  new Function(...args, fs.readFileSync(path.join(ROOT, file), "utf8"))(
    PP,
    any,
    any,
    any,
    any,
    any,
  );
};

const plugin_files = (dir) => {
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, dir, "plugin.json"), "utf8"));
  const page = [].concat(m.content_script || []);
  return (m.files || [])
    .filter((f) => f.endsWith(".js") && !f.startsWith("vendor/") && !page.includes(f))
    .map((f) => `${dir}/${f}`);
};

test("no two plugin functions share a name", () => {
  const seen = {};
  fs.readdirSync(ROOT)
    .filter((d) => fs.existsSync(path.join(ROOT, d, "plugin.json")))
    .flatMap(plugin_files)
    .forEach((f) => names_of(f, seen));
  const twice = Object.entries(seen).filter(([, files]) => files.length > 1);
  assert.deepEqual(twice, []);
});
