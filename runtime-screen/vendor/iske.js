// Iske (impl/js + wrappers/js/preact), built by wrappers/js/preact/build.mjs. MIT. NOT TESTED, up for refinement.
(() => {
  var __defProp = Object.defineProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };

  // impl/js/index.js
  var js_exports = {};
  __export(js_exports, {
    BUILTIN_ANIMS: () => BUILTIN_ANIMS,
    DRAWER: () => DRAWER,
    EASES: () => EASES,
    FOLLOW: () => FOLLOW,
    GAPS: () => GAPS,
    ICONS: () => ICONS,
    LETTER: () => LETTER,
    LINES: () => LINES,
    MODS: () => MODS,
    ROLES: () => ROLES,
    SIZES: () => SIZES,
    SPRINGS: () => SPRINGS,
    STATUS: () => STATUS,
    TIMES: () => TIMES,
    act: () => act,
    allHold: () => allHold,
    badges: () => badges,
    createApp: () => createApp,
    drawerOf: () => drawerOf,
    firstGroup: () => firstGroup,
    fitState: () => fitState,
    hasMod: () => hasMod,
    holds: () => holds,
    initState: () => initState,
    layoutStyle: () => layoutStyle,
    makeRef: () => makeRef,
    motionOf: () => motionOf,
    parseLayout: () => parseLayout,
    parseStyle: () => parseStyle,
    playSpec: () => playSpec,
    refGet: () => refGet,
    setIn: () => setIn,
    styleOf: () => styleOf,
    toHashes: () => toHashes,
    toIndents: () => toIndents,
    tuckLines: () => tuckLines,
    view: () => view,
    walk: () => walk
  });

  // impl/js/src/grammar.js
  var ROLES = {
    "primary": ["#2457d6", "#aec6ff"],
    "on-primary": ["#ffffff", "#002a77"],
    "secondary-container": ["#dbe2f9", "#3f4759"],
    "on-secondary-container": ["#141b2c", "#dbe2f9"],
    "surface": ["#fbfbff", "#1b1b1f"],
    "on-surface": ["#1b1b1f", "#e3e2e6"],
    "on-surface-variant": ["#44474f", "#c4c6d0"],
    "outline": ["#74777f", "#5d5f67"],
    "error": ["#ba1a1a", "#ffb4ab"],
    "on-error": ["#ffffff", "#690005"],
    "surface-container": ["#edeef4", "#26262a"],
    "surface-container-high": ["#e7e8ef", "#323236"],
    "surface-container-highest": ["#e1e2e9", "#35343a"],
    "surface-container-low": ["#f3f3fa", "#1b1b1f"],
    "outline-variant": ["#c4c6d0", "#44474f"],
    "toggle-on": ["#2457d6", "#4a72d6"],
    "toggle-knob": ["#ffffff", "#ffffff"],
    "inverse-surface": ["#303034", "#e3e2e6"],
    "inverse-on-surface": ["#f2f0f4", "#303034"],
    "inverse-primary": ["#aec6ff", "#2457d6"],
    // Status dot colours (bd): from the PP wireframe (dark) and current app.
    "ok": ["#2e7d4f", "#5fcf8c"],
    "warn": ["#9a6400", "#e8b04b"]
  };
  var LETTER = /^(?:([LTICU]|dt|[btx])(\d+|_[\w-]+)?|(_[\w-]+))$/;
  var MODS = ["c", "ct", "cd", "m", "k", "e", "ec", "i", "n", "ac", "as", "ae", "ab", "at", "hd", "ht", "of", "st", "sr", "ts", "bn", "gd", "nm", "pl", "bu", "fl", "ml", "bd", "ad", "sh", "sv", "shv", "svh"];
  var DRAWER = /^df?[seub]?$/;
  var drawerOf = (g) => g && g.mods.find((m) => DRAWER.test(m.id));
  var SIZES = [0, 12, 14, 16, 22, 24];
  var LINES = [0, 16, 20, 24, 28, 32];
  var GAPS = [0, 4, 8, 16, 24];
  var NAMED_ICONS = {
    folder: "folder",
    settings: "settings",
    file: "description",
    files: "file_copy",
    attach: "attach_file",
    help: "help",
    search: "search",
    chat: "chat",
    key: "key",
    palette: "palette",
    plugin: "extension"
  };
  var ICONS = {
    "?": "help",
    "\u2715": "close",
    "\xD7": "close",
    "\u2039": "arrow_back",
    "\u25B7": "play_arrow",
    "\u25B6": "play_arrow",
    "\u22EE": "more_vert",
    "+": "add",
    "\u{1F4CC}": "push_pin",
    "\u2630": "menu",
    "\u2713": "check",
    "\u2315": "search",
    "\u203A": "chevron_right",
    "\u25BE": "arrow_drop_down",
    "\u2304": "expand_more",
    "\u{1F50D}": "search",
    "\u2303": "expand_less",
    "\u25B4": "arrow_drop_up",
    "\u22EE\u22EE": "drag_indicator",
    "\u270E": "edit",
    "\u25C2": "chevron_left",
    "\u2295": "add_circle",
    "\u2922": "open_in_full",
    "\u25A0": "stop",
    "\u25B8": "chevron_right",
    "\u21BB": "refresh",
    "\u22EF": "more_horiz",
    "\u2191": "arrow_upward",
    "\u2193": "arrow_downward",
    "\u29C9": "content_copy",
    "\u275D": "format_quote",
    "\u2197": "open_in_new"
  };

  // impl/js/src/parse.js
  function tokenize(s) {
    const out = [];
    const re = /"([^"]*)"|'([^']*)'|\S+/g;
    let m;
    while (m = re.exec(s)) {
      if (m[1] !== void 0) out.push({ q: m[1] });
      else if (m[2] !== void 0) out.push({ q: m[2] });
      else if (m[0] === "--") out.push({ t: "--" });
      else if (/^--[^-]/.test(m[0])) out.push({ t: "--" }, { t: m[0].slice(2) });
      else out.push({ t: m[0] });
    }
    return out;
  }
  var isTok = (x, list) => x.t !== void 0 && list.includes(x.t);
  var isRef = (x) => x.t !== void 0 && /^[@$]/.test(x.t);
  var text = (x) => x.t ?? x.q;
  function newNode(line) {
    return {
      line,
      title: "",
      titleRef: null,
      kind: null,
      kS: null,
      input: null,
      iS: null,
      inh: null,
      nav: null,
      help: null,
      helpRef: null,
      refs: [],
      dir: null,
      mods: [],
      children: [],
      range: null,
      isDef: false,
      params: []
    };
  }
  function parseMod(x, n, warn2) {
    if (x.q !== void 0) {
      n.help = x.q;
      return;
    }
    if (isRef(x)) {
      n.helpRef = x.t;
      return;
    }
    const m = (x.t || "").match(/^([a-z]+?)(?:([@$])([\w./]+)(-[^\s]*)?|(\d+(?:\.\d+)?))?$/);
    if (!m || !(MODS.includes(m[1]) || DRAWER.test(m[1]))) {
      warn2(`line ${n.line}: unknown modifier "${text(x)}"`);
      return;
    }
    const val = m[4] === void 0 ? void 0 : m[4].slice(1);
    n.mods.push({ id: m[1], src: m[3] ? m[2] + m[3] : null, val, num: m[5] ? +m[5] : null });
  }
  var isMod = (x) => x.q !== void 0 || isRef(x) || /^([a-z]+?)(?:@[\w./]+(-\S*)?|\d+(\.\d+)?)?$/.test(x.t || "");
  var dashAt = (tk) => tk.findIndex((x, i) => isTok(x, ["\u2014", "\u2013"]) && i < tk.length - 1 && tk.slice(i + 1).every(isMod));
  function takeMods(tk, n, warn2) {
    let at = tk.findIndex((x) => isTok(x, ["--"]));
    if (at < 0) at = dashAt(tk);
    if (at < 0) return tk;
    tk.slice(at + 1).forEach((x) => parseMod(x, n, warn2));
    return tk.slice(0, at);
  }
  function takeHelp(tk, n) {
    const last = tk[tk.length - 1];
    if (tk.length > 1 && last.q !== void 0) {
      n.help = last.q;
      tk.pop();
    }
  }
  function takeNav(tk, n) {
    const at = tk.findIndex((x) => isTok(x, [">", ">>", "<"]));
    if (at < 0) return tk;
    const to = tk.slice(at + 1).map(text).join(" ");
    n.nav = { type: tk[at].t, to };
    return tk.slice(0, at);
  }
  function takeRefs(tk, n) {
    while (tk.length && isRef(tk[tk.length - 1])) n.refs.unshift(tk.pop().t);
    const last = tk[tk.length - 1];
    if (n.refs.length && last && isTok(last, [":", "::"])) {
      n.dir = last.t;
      tk.pop();
    }
  }
  function takeRange(tk, n) {
    const last = tk[tk.length - 1];
    const m = last && last.t && last.t.match(/^(-?[\d.]+),(-?[\d.]+)$/);
    if (!m) return;
    n.range = [+m[1], +m[2]];
    tk.pop();
  }
  function takeAnims(tk, n) {
    n.anim = {};
    return tk.filter((x) => {
      const m = x.t && x.t.match(/^!([\w-]+)([<>]?)$/);
      if (!m) return true;
      if (m[2] !== "<") n.anim.open = m[1];
      if (m[2] !== ">") n.anim.close = m[1];
      return false;
    });
  }
  function takeTriggers(tk, n) {
    const at = tk.findIndex((x) => x.t === "U");
    if (at < 0 || at === tk.length - 1) return;
    n.triggers = tk.splice(at + 1).map((x) => text(x).toLowerCase());
  }
  function takeLetters(tk) {
    const found = [];
    while (tk.length) {
      const x = tk[tk.length - 1];
      const m = x.t && x.t.match(LETTER);
      if (!m) break;
      const id = m[2] || m[3];
      found.unshift({ id: m[1] || null, style: id ? id.replace(/^_/, "") : null });
      tk.pop();
    }
    return found;
  }
  function applyLetters(letters, n, warn2) {
    let afterL = false;
    letters.forEach((l) => {
      if (!l.id) n.iS = l.style;
      else if ("LTICU".includes(l.id)) {
        if (n.kind) warn2(`line ${n.line}: two structure letters (${n.kind}, ${l.id})`);
        n.kind = l.id;
        n.kS = l.style;
        afterL = afterL || l.id === "L" || l.id === "C";
      } else if (afterL) {
        n.inh = { input: l.id, iS: l.style };
      } else {
        n.input = l.id;
        n.iS = l.style;
      }
    });
    if (n.kind === "L" && n.input) warn2(`line ${n.line}: "${n.input}" before L belongs to the list itself, which isn't drawn yet`);
  }
  function takeTitle(tk, n) {
    const words = tk.map(text);
    const last = words[words.length - 1] || "";
    const one = tk.length === 1 && tk[0].t !== void 0 && /^[@$]/.test(words[0]);
    if (one) n.titleRef = words[0];
    else if ("LC".includes(n.kind) && n.kind && tk.length > 1 && /^[@$][A-Za-z]/.test(last)) {
      n.titleRef = last;
      n.title = words.slice(0, -1).join(" ");
    } else n.title = words.join(" ");
  }
  function parseLine(body, line, warn2) {
    const n = newNode(line);
    let tk = tokenize(body);
    tk = takeAnims(tk, n);
    tk = takeMods(tk, n, warn2);
    takeHelp(tk, n);
    tk = takeNav(tk, n);
    takeRefs(tk, n);
    takeRange(tk, n);
    takeTriggers(tk, n);
    const letters = takeLetters(tk);
    if (!tk.length && letters.length) tk.push({ t: letters.shift().id });
    applyLetters(letters, n, warn2);
    if (n.range && !n.input && !n.kind) n.input = "s";
    takeTitle(tk, n);
    const solo = n.refs.length === 1 && n.input;
    if (!tk.length && !n.titleRef && n.refs.length && !solo && /^(@[A-Z]|\$[a-z])/.test(n.refs[0])) n.titleRef = n.refs.shift();
    return n;
  }
  function parseGroupBar(body, line, warn2) {
    const [head, ...rest] = body.split(/\s+\|\s+/);
    const g = parseHeading(1, head, line, warn2);
    g.barParts = rest.map((p) => parseHeading(2, p, line, warn2));
    return g;
  }
  function parseSplit(depth, body, line, warn2) {
    const n = newNode(line);
    n.depth = depth;
    n.parts = body.split(/\s+\|\s+/).map((p) => parseHeading(depth, p, line, warn2));
    return n;
  }
  function parseHeading(depth, body, line, warn2) {
    if (depth === 1 && /\S\s+\|\s+\S/.test(body)) return parseGroupBar(body, line, warn2);
    if (depth > 1 && /\S\s+\|\s+\S/.test(body)) return parseSplit(depth, body, line, warn2);
    if (body.trim() === "|") warn2(`line ${line}: a line is "-"; "|" puts things side by side (A | B)`);
    const words = body.split(/\s+/);
    const params = depth === 1 ? words.filter((w) => w[0] === "$") : [];
    const rest = params.length ? words.filter((w) => w[0] !== "$").join(" ") : body;
    const n = parseLine(rest, line, warn2);
    n.depth = depth;
    n.isDef = params.length > 0;
    n.params = params;
    return n;
  }
  function layoutStyle(src) {
    const lines = src.split("\n").map((r) => r.trim()).filter((t2) => t2 && !t2.startsWith("//"));
    const hashes = lines.filter((t2) => t2.startsWith("#")).length;
    return hashes === lines.length ? "hash" : hashes ? "mixed" : "indent";
  }
  function toHashes(src, warn2 = () => {
  }) {
    const ind = (r) => r.match(/^[ \t]*/)[0];
    const real = (r) => r.trim() && !r.trim().startsWith("//");
    const unit2 = (src.split("\n").filter(real).map(ind).find(Boolean) || " ").length;
    return src.split("\n").map((raw, i) => {
      const t2 = raw.trim();
      if (!real(raw)) return t2;
      const w = ind(raw).length;
      if (w % unit2) warn2(`line ${i + 1}: indent is not a whole step of ${unit2}`);
      return "#".repeat(Math.round(w / unit2) + 1) + " " + t2;
    }).join("\n");
  }
  function toIndents(src, step = "  ") {
    let depth = 1;
    return src.split("\n").reverse().map((raw) => {
      const t2 = raw.trim();
      const m = t2.match(/^(#+)\s*(.*)$/);
      if (m) depth = m[1].length;
      return t2 ? step.repeat(depth - 1) + (m ? m[2] : t2) : "";
    }).reverse().join("\n");
  }
  function parseLayout(src, warn2 = () => {
  }) {
    const style = layoutStyle(src);
    if (style === "mixed") warn2("this layout mixes # lines and indented lines: use one style per file");
    if (style === "indent") src = toHashes(src, warn2);
    const root = { children: [], depth: 0 };
    const stack = [root];
    src.split("\n").forEach((raw, i) => {
      const t2 = raw.trim();
      if (!t2 || t2.startsWith("//")) return;
      const m = t2.match(/^(#+)\s*(.*)$/);
      if (!m) {
        warn2(`line ${i + 1}: a line must start with #`);
        return;
      }
      const n = parseHeading(m[1].length, m[2], i + 1, warn2);
      while (stack.length > 1 && stack[stack.length - 1].depth >= n.depth) stack.pop();
      stack[stack.length - 1].children.push(n);
      stack.push(n.parts ? n.parts[0] : n);
    });
    return root.children;
  }

  // impl/js/src/colours.js
  var TONES = {
    "X": [40, 80],
    "on-X": [100, 20],
    "X-container": [90, 30],
    "on-X-container": [10, 90],
    "surface": [98, 6],
    "on-surface": [10, 90],
    "on-surface-variant": [30, 80],
    "outline": [50, 60],
    "surface-container": [94, 12],
    "surface-container-high": [92, 17],
    "surface-container-highest": [90, 22],
    "outline-variant": [80, 30],
    "surface-container-low": [96, 10]
  };
  function otherTone(name, tone, toDark) {
    const pair = TONES[name.replace(/primary|secondary|tertiary|error/, "X")];
    if (pair) return pair[toDark ? 1 : 0];
    return toDark ? Math.max(6, Math.min(94, 100 - tone + 10)) : Math.max(6, Math.min(94, 110 - tone));
  }
  function buildColour(mcu, hex, name, toDark) {
    if (!mcu || !/^#[0-9a-f]{6}$/i.test(hex || "")) return hex;
    const { Hct, argbFromHex, hexFromArgb } = mcu;
    const c = Hct.fromInt(argbFromHex(hex));
    return hexFromArgb(Hct.from(c.hue, c.chroma, otherTone(name, c.tone, toDark)).toInt());
  }
  var SCHEME_KEYS = {
    "primary": "primary",
    "on-primary": "onPrimary",
    "secondary-container": "secondaryContainer",
    "on-secondary-container": "onSecondaryContainer",
    "surface": "surface",
    "on-surface": "onSurface",
    "on-surface-variant": "onSurfaceVariant",
    "surface-container": "surfaceContainer",
    "surface-container-high": "surfaceContainerHigh",
    "surface-container-highest": "surfaceContainerHighest",
    "outline-variant": "outlineVariant",
    "surface-container-low": "surfaceContainerLow",
    "outline": "outline",
    "error": "error",
    "on-error": "onError",
    "toggle-on": "primary",
    "inverse-surface": "inverseSurface",
    "inverse-on-surface": "inverseOnSurface",
    "inverse-primary": "inversePrimary"
  };
  function seedOf(out, name) {
    const g = out.given[name];
    const v2 = g && (g[out.main] || g.main || g.light || g.dark);
    return /^#[0-9a-f]{6}$/i.test(v2 || "") ? v2 : null;
  }
  function seedRoles(out, mcu) {
    const seed = seedOf(out, "primary");
    if (!mcu || !seed) return;
    const { DynamicScheme, Variant, TonalPalette, Hct, argbFromHex, hexFromArgb } = mcu;
    const pal = {};
    ["secondary", "tertiary", "neutral", "neutral-variant", "error"].forEach((n) => {
      const v2 = seedOf(out, n);
      if (v2) pal[n.replace(/-v/, "V") + "Palette"] = TonalPalette.fromInt(argbFromHex(v2));
    });
    const base = { sourceColorHct: Hct.fromInt(argbFromHex(seed)), variant: Variant.FIDELITY, contrastLevel: 0 };
    const [lt, dk] = [false, true].map((isDark) => new DynamicScheme({ ...base, isDark, ...pal }));
    Object.entries(SCHEME_KEYS).forEach(([name, key2]) => {
      out.roles[name] = [hexFromArgb(lt[key2]), hexFromArgb(dk[key2])];
    });
  }
  function fillModes(name, out, mcu) {
    const g = out.given[name];
    const other = out.main === "light" ? "dark" : "light";
    const main = g[out.main] || g.main;
    const given = g[other] || g.other;
    const mine = main || given;
    if (!mine) return;
    const own = (ROLES[name] || [])[out.main === "light" ? 1 : 0];
    const built = given || (mcu ? buildColour(mcu, mine, name, out.main === "light") : own || mine);
    out.roles[name] = out.main === "light" ? [mine, built] : [built, mine];
  }

  // impl/js/src/tint.js
  var NEUTRAL = [
    "surface",
    "on-surface",
    "surface-container",
    "surface-container-high",
    "surface-container-highest",
    "surface-container-low",
    "inverse-surface",
    "inverse-on-surface"
  ];
  var VARIANT = ["on-surface-variant", "outline", "outline-variant"];
  var D65 = [0.95047, 1, 1.08883];
  var M = [[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]];
  var MI = [[3.2406, -1.5372, -0.4986], [-0.9689, 1.8758, 0.0415], [0.0557, -0.204, 1.057]];
  var lin = (c) => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  var gam = (c) => c <= 31308e-7 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
  var f = (t2) => t2 > 216 / 24389 ? Math.cbrt(t2) : (24389 / 27 * t2 + 16) / 116;
  var fi = (t2) => t2 ** 3 > 216 / 24389 ? t2 ** 3 : (116 * t2 - 16) / (24389 / 27);
  var mul = (m, v2) => m.map((r) => r[0] * v2[0] + r[1] * v2[1] + r[2] * v2[2]);
  function lch(hex) {
    const rgb = [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
    const [x, y, z] = mul(M, rgb).map((v2, i) => f(v2 / D65[i]));
    const a = 500 * (x - y);
    const b = 200 * (y - z);
    return [116 * y - 16, Math.hypot(a, b), Math.atan2(b, a)];
  }
  function hexOf(L, c, h) {
    for (let k = c; k >= 0; k -= 0.5) {
      const y = (L + 16) / 116;
      const xyz = [y + k * Math.cos(h) / 500, y, y - k * Math.sin(h) / 200].map((v2, i) => fi(v2) * D65[i]);
      const rgb = mul(MI, xyz).map(gam);
      if (rgb.every((v2) => v2 >= -1e-3 && v2 <= 1.001) || k < 0.5) {
        return "#" + rgb.map((v2) => Math.round(Math.min(1, Math.max(0, v2)) * 255).toString(16).padStart(2, "0")).join("");
      }
    }
    return null;
  }
  function seedFor(out, mode) {
    const g = out.given;
    const mine = mode === (out.main === "light" ? 0 : 1) ? "main" : "other";
    const n = g.neutral && (g.neutral[mine] || g.neutral[mode ? "dark" : "light"]);
    if (/^#[0-9a-f]{6}$/i.test(n || "")) return lch(n);
    const p = g.primary && (g.primary[mine] || g.primary.main);
    if (!/^#[0-9a-f]{6}$/i.test(p || "")) return null;
    const [, c, h] = lch(p);
    return [0, c / 8, h];
  }
  var FROM_PRIMARY = [
    ["on-primary", 100, 20, null],
    ["inverse-primary", 80, 40, null],
    ["secondary-container", 90, 30, 16],
    ["on-secondary-container", 10, 90, 16]
  ];
  function tintRoles(out) {
    [0, 1].forEach((mode) => {
      const seed = seedFor(out, mode);
      if (!seed) return;
      const tint = (names, c) => names.filter((n) => !out.given[n]).forEach((n) => {
        out.roles[n][mode] = hexOf(lch(out.roles[n][mode])[0], c, seed[2]);
      });
      tint(NEUTRAL, Math.min(seed[1], 6));
      tint(VARIANT, Math.min(seed[1] * 2, 12));
    });
    if (out.given.primary) primaryRoles(out);
  }
  function primaryRoles(out) {
    FROM_PRIMARY.filter(([n]) => !out.given[n]).forEach(([n, light, dark, chroma]) => {
      [0, 1].forEach((mode) => {
        const [, c, h] = lch(out.roles.primary[mode]);
        out.roles[n][mode] = hexOf(mode ? dark : light, chroma === null ? c : Math.min(c, chroma), h);
      });
    });
  }

  // impl/js/src/style.js
  function parseStyleLine(t2, i, out, warn2) {
    const [id, ...rest] = t2.split(/\s+/);
    if (id[0] === "@") warn2(`style line ${i + 1}: colours are marked with %, like %${id.slice(1)}`);
    if (id[0] === "%") {
      out.given[id.slice(1)] = { main: rest[0], other: rest[1] };
      return;
    }
    const o = {};
    rest.forEach((p) => {
      const k = p.indexOf(":");
      if (k < 1) warn2(`style line ${i + 1}: "${p}" needs prop:value`);
      else o[prop(p.slice(0, k))] = p.slice(k + 1);
    });
    out.styles[id] = o;
  }
  var WORDS = {
    background: "bg",
    color: "fg",
    radius: "round",
    "text-size": "size",
    "text-weight": "tw",
    grow: "weight",
    width: "w",
    margin: "m"
  };
  var prop = (k) => WORDS[k] || k;
  function openBlock(id, out) {
    if (id[0] === "!") return { anim: out.anims[id.slice(1)] = {} };
    if (id[0] !== "%") return { style: out.styles[id] = {} };
    return { role: out.given[id.slice(1)] = {} };
  }
  function blockLine(cur, t2, i, warn2) {
    const [k, ...rest] = t2.split(/\s+/);
    const v2 = rest.join(" ");
    if (!v2) return warn2(`style line ${i + 1}: "${k}" needs a value`);
    if (cur.anim) cur.anim[k] = v2;
    else if (cur.style) cur.style[prop(k)] = v2;
    else if (k === "light" || k === "dark") cur.role[k] = v2;
    else warn2(`style line ${i + 1}: a colour takes "light" or "dark", not "${k}"`);
  }
  function parseStyle(src, warn2 = () => {
  }, mcu = null) {
    const out = { styles: {}, roles: JSON.parse(JSON.stringify(ROLES)), given: {}, main: "light", scale: 100, "text-scale": 100, lists: "grouped", motion: "standard", "motion-speed": 100, anims: {} };
    let cur = null;
    src.split("\n").forEach((raw, i) => {
      const t2 = raw.trim();
      if (!t2) cur = null;
      if (!t2 || t2.startsWith("//")) return;
      const head = t2.match(/^#\s+(\S+)$/) || t2.match(/^([%!]\S+)$/);
      if (head) cur = openBlock(head[1], out);
      else if (/^main\s+(light|dark)$/.test(t2)) out.main = t2.split(/\s+/)[1];
      else if (/^lists\s+(grouped|flat)$/.test(t2)) out.lists = t2.split(/\s+/)[1];
      else if (/^motion\s+(standard|expressive)$/.test(t2)) out.motion = t2.split(/\s+/)[1];
      else if (/^density\s+-?[0-4]$/.test(t2)) out.density = Math.min(0, +t2.split(/\s+/)[1]);
      else if (/^motion-speed\s+\d+$/.test(t2)) out["motion-speed"] = +t2.split(/\s+/)[1];
      else if (/^(scale|text-scale)\s+\d+$/.test(t2)) out[t2.split(/\s+/)[0]] = +t2.split(/\s+/)[1];
      else if (cur) blockLine(cur, t2, i, warn2);
      else parseStyleLine(t2, i, out, warn2);
    });
    if (mcu) seedRoles(out, mcu);
    Object.keys(out.given).forEach((name) => fillModes(name, out, mcu));
    if (!mcu) tintRoles(out);
    if (!out.given["toggle-on"]) out.roles["toggle-on"] = [...out.roles.primary];
    return out;
  }

  // impl/js/src/motion.js
  var TIMES = {
    short1: 50,
    short2: 100,
    short3: 150,
    short4: 200,
    medium1: 250,
    medium2: 300,
    medium3: 350,
    medium4: 400,
    long1: 450,
    long2: 500,
    long3: 550,
    long4: 600,
    "extra-long1": 700,
    "extra-long2": 800,
    "extra-long3": 900,
    "extra-long4": 1e3
  };
  var EASES = {
    linear: [0, 0, 1, 1],
    standard: [0.2, 0, 0, 1],
    "standard-accelerate": [0.3, 0, 1, 1],
    "standard-decelerate": [0, 0, 0, 1],
    emphasized: [0.2, 0, 0, 1],
    "emphasized-accelerate": [0.3, 0, 0.8, 0.15],
    "emphasized-decelerate": [0.05, 0.7, 0.1, 1]
  };
  var SPRINGS = {
    standard: { fast: [0.9, 1400], default: [0.9, 700], slow: [0.9, 300] },
    expressive: { fast: [0.6, 800], default: [0.8, 380], slow: [0.8, 200] }
  };
  var BUILTIN_ANIMS = {
    drawer: { from: "slide 100%", to: "slide 0", time: "medium4", ease: "emphasized-decelerate" },
    panel: { from: "scale 0.9 fade 0", to: "scale 1 fade 1", time: "medium2", ease: "emphasized-decelerate" },
    expand: { from: "y -8 fade 0", to: "y 0 fade 1", time: "medium1", ease: "standard-decelerate" },
    // Snackbar: scale 0.8 to 1 on the fast spatial spring, with a fade (SnackbarHost).
    toast: { from: "scale 0.8 fade 0", to: "scale 1 fade 1", ease: "spring fast" },
    // Tooltip (Tooltip.kt): scale 0.8 to 1 on the fast spatial spring. Guide cards use it too.
    tooltip: { from: "scale 0.8 fade 0", to: "scale 1 fade 1", ease: "spring fast" },
    spot: { from: "fade 0", to: "fade 1", ease: "spring fast" },
    banner: { from: "y -16 fade 0", to: "y 0 fade 1", time: "medium2", ease: "emphasized-decelerate" },
    // The scrim behind a drawer or panel fades with it; the wrapper borrows its owner's timing.
    scrim: { from: "fade 0", to: "fade 1", time: "medium2", ease: "emphasized-decelerate" }
  };
  function motionOf(st) {
    return { scheme: st.motion, speed: st["motion-speed"] / 100, anims: { ...BUILTIN_ANIMS, ...st.anims } };
  }
  function frame(spec) {
    const w = String(spec || "").split(/\s+/);
    const v2 = {};
    for (let i = 0; i + 1 < w.length; i += 2) v2[w[i]] = /%$/.test(w[i + 1]) ? w[i + 1] : +w[i + 1];
    return v2;
  }
  function springSamples(scheme, name) {
    const [z, k] = (SPRINGS[scheme] || SPRINGS.standard)[name] || SPRINGS.standard.default;
    const w = Math.sqrt(k), dt = 1 / 120;
    let x = 0, v2 = 0, t2 = 0;
    const pts = [0];
    while (t2 < 3 && !(t2 > 0.05 && Math.abs(1 - x) < 2e-3 && Math.abs(v2) < 0.01)) {
      v2 += (w * w * (1 - x) - 2 * z * w * v2) * dt;
      x += v2 * dt;
      t2 += dt;
      pts.push(+x.toFixed(4));
    }
    const step = Math.max(1, Math.floor(pts.length / 60));
    return { samples: pts.filter((_, i) => i % step === 0).concat(1), time: t2 * 1e3 };
  }
  function timing(motion, a, closing2) {
    const e = String(a.ease || "standard");
    const sp2 = e.match(/^spring\s+(\w+)$/);
    if (sp2) {
      const s = springSamples(motion.scheme, sp2[1]);
      return { time: s.time, ease: { samples: s.samples } };
    }
    const four = e.split(/[\s,]+/).map(Number);
    let cubic = EASES[e] || (four.length === 4 && four.every((x) => !isNaN(x)) ? four : EASES.standard);
    const twin = EASES[e.replace("decelerate", "accelerate")];
    const time = TIMES[a.time] || +a.time || 300;
    if (closing2 && twin) return { time: Math.min(time, TIMES.short4), ease: { cubic: twin } };
    return { time, ease: { cubic } };
  }
  function playSpec(motion, name, closing2, side = "b") {
    const a = motion.anims[name];
    if (!a || !motion.speed) return null;
    const tm = timing(motion, a, closing2);
    const ends = [frame(a.from), frame(a.to)];
    const [from, to] = closing2 ? ends.reverse() : ends;
    return { from, to, side, closing: !!closing2, time: tm.time / motion.speed, ease: tm.ease };
  }

  // impl/js/src/app.js
  function lintConds(n, warn2) {
    ["hd", "ht", "of"].forEach((id) => {
      const ms = n.mods.filter((x) => x.id === id && x.src && x.val !== void 0);
      const norm = (v2) => v2 === "" ? "0" : v2;
      const clash = ms.some((a) => ms.some((b) => a.src === b.src && norm(a.val) !== norm(b.val)));
      if (clash) warn2(`line ${n.line}: the "${id}" conditions can never all hold`);
    });
  }
  function lintNode(n, groups, warn2) {
    lintConds(n, warn2);
    if (n.nav && n.nav.type !== "<" && !n.titleRef) {
      const to = (n.nav.to || n.title).toLowerCase();
      if (!groups[to]) warn2(`line ${n.line}: no group named "${n.nav.to || n.title}"`);
    }
    const lower = n.refs.filter((r) => /^@[a-z_]\w*$/.test(r));
    if (lower.length && n.input && !["b", "x"].includes(n.input)) {
      warn2(`line ${n.line}: ${lower[0]} is lowercase, so it is a function. Data is CAPS, like ${lower[0].toUpperCase()}`);
    }
    if (lower.length > 1) warn2(`line ${n.line}: more than one function (${lower.join(" ")})`);
    [...n.parts || [], ...n.barParts || [], ...n.children].forEach((c) => lintNode(c, groups, warn2));
  }
  function groupAdd(map, g) {
    const key2 = g.title.toLowerCase();
    const old = map[key2];
    const m = g.mods.find((x) => x.id === "ad");
    if (!m || !old) return void (map[key2] = g);
    const at = m.num ? Math.min(Math.max(m.num - 1, 0), old.children.length) : old.children.length;
    map[key2] = { ...old, children: [...old.children.slice(0, at), ...g.children, ...old.children.slice(at)] };
  }
  function createApp({ layout, style = "", mcu = null }) {
    const warnings = [];
    const warn2 = (m) => {
      if (!warnings.includes(m)) warnings.push(m);
    };
    const st = parseStyle(style, warn2, mcu);
    const tree = parseLayout(layout, warn2);
    const groups = {};
    const defs = {};
    tree.forEach((g) => groupAdd(g.isDef ? defs : groups, g));
    tree.forEach((n) => lintNode(n, groups, warn2));
    const sizing = {
      u: st.scale / 100,
      t: st.scale / 100 * (st["text-scale"] / 100),
      grouped: st.lists === "grouped",
      density: -(st.density || 0) * 4
    };
    return {
      groups,
      defs,
      styles: st.styles,
      roles: st.roles,
      main: st.main,
      motion: motionOf(st),
      sizing,
      gestures: { hold: 500 },
      warnings,
      sheet: st
    };
  }
  var firstGroup = (app) => Object.keys(app.groups)[0] || null;

  // impl/js/src/data.js
  var hasMod = (n, id) => n.mods.some((m) => m.id === id);
  var modOf = (n, id) => n.mods.find((m) => m.id === id);
  function walk(o, path) {
    for (const k of path) {
      if (o == null) return void 0;
      o = o[k];
    }
    return o;
  }
  function setIn(o, path, v2) {
    if (!path.length) return v2;
    const [k, ...rest] = path;
    const copy = Array.isArray(o) ? o.slice() : { ...o || {} };
    copy[k] = setIn(copy[k], rest, v2);
    return copy;
  }
  var refGet = (ref2, data) => !ref2 ? void 0 : "value" in ref2 ? ref2.value : walk(data, ref2.path);
  function makeRef(tok, scope, ctx) {
    if (!tok) return null;
    if (tok[0] === "$") {
      const r = scope.params && scope.params[tok];
      if (!r) ctx.warn(`"${tok}" is used outside a reusable piece, or was not passed in`);
      return r || null;
    }
    if (tok.startsWith("@./")) return { value: tok.slice(1) };
    const path = tok.slice(1).split(".");
    if (!/^[A-Z]/.test(path[0])) return null;
    const item = scope.itemPath && walk(ctx.data, scope.itemPath);
    if (item && typeof item === "object" && path[0] in item) return { path: [...scope.itemPath, ...path] };
    if (!(path[0] in ctx.data)) ctx.warn(`data ${tok} is not in the data`);
    return { path };
  }
  var readTok = (tok, scope, ctx) => refGet(makeRef(tok, scope, ctx), ctx.data);
  function holds(m, scope, ctx) {
    const v2 = readTok(m.src, scope, ctx);
    const empty = !v2 || Array.isArray(v2) && !v2.length;
    if (m.val === void 0) return !empty;
    return m.val === "" || m.val === "0" ? empty : String(v2) === m.val;
  }
  function allHold(n, id, scope, ctx) {
    const ms = n.mods.filter((x) => x.id === id);
    return ms.length > 0 && ms.every((m) => !m.src || holds(m, scope, ctx));
  }
  var STATUS = ["ready", "busy", "off", "none", "idle"];
  function badges(n, scope, ctx) {
    return n.mods.filter((m) => m.id === "bd" && m.src).map((m) => {
      const v2 = readTok(m.src, scope, ctx);
      if (STATUS.includes(v2)) return { kind: "status", state: v2 };
      if (typeof v2 === "number" && v2 > 0) return { kind: "count", count: Math.min(v2, 999) };
      return v2 === true ? { kind: "dot" } : null;
    }).filter(Boolean);
  }
  function styleOf(styles, id, line, letter, warn2) {
    const base = letter && styles[letter] || {};
    if (!id) return base;
    if (!styles[id]) {
      warn2(`line ${line}: style "${id}" is not in the style sheet`);
      return base;
    }
    return { ...base, ...styles[id] };
  }
  function tuckLines(n, text2) {
    const lines = (modOf(n, "ec") || {}).num || 6;
    const t2 = String(text2 || "");
    return t2.length > 600 || t2.split("\n").length > lines + 2 ? lines : 0;
  }

  // impl/js/src/ctx.js
  var warn = (cx, m) => {
    if (!cx.out.warnings.includes(m)) cx.out.warnings.push(m);
  };
  var ctxOf = (cx) => ({ data: cx.data, warn: (m) => warn(cx, m) });
  var ref = (cx, tok) => makeRef(tok, cx.scope, ctxOf(cx));
  var read = (cx, tok) => readTok(tok, cx.scope, ctxOf(cx));
  var get = (cx, r) => refGet(r, cx.data);
  var kOf = (n, cx) => cx.key + "|" + n.line + (cx.part != null ? "." + cx.part : "");
  var under = (n, cx, more = {}) => ({ ...cx, key: kOf(n, cx), part: null, inh: null, headParts: null, ...more });
  function fnName(n) {
    const r = n.refs.find((x) => /^@[a-z_]\w*$/.test(x));
    return r ? r.slice(1) : null;
  }
  function labelOf(n, cx) {
    if (!n.titleRef) return /@[A-Z_]|\$[a-z_]/.test(n.title) ? fillRefs(n.title, cx) : n.title;
    const v2 = read(cx, n.titleRef);
    return v2 == null ? "" : String(v2);
  }
  function fillRefs(t2, cx) {
    return t2.replace(/@[A-Z_][\w.]*|\$[a-z_]\w*/g, (w) => {
      const v2 = read(cx, w);
      return v2 == null ? "" : String(v2);
    });
  }
  function helpOf(n, cx) {
    if (n.help) return n.help;
    if (!n.helpRef) return null;
    const v2 = read(cx, n.helpRef);
    return v2 == null ? null : String(v2);
  }
  function dataRefOf(n, cx) {
    const r = n.refs.filter((x) => !/^@[a-z_]\w*$/.test(x)).pop();
    return r ? ref(cx, r) : null;
  }
  var atOf = (cx) => cx.scope.itemPath || cx.scope.at || null;
  function tapAct(n, label, fn = fnName(n), at = null) {
    if (n.nav) return { t: "go", nav: n.nav, label };
    if (!fn) return { t: "press", label };
    return at ? { t: "run", fn, label, at } : { t: "run", fn, label };
  }
  var isPlainText = (c) => c.kind === "T" || !c.kind && !c.input && !c.nav && !c.children.length && !c.refs.length;
  function colour(cx, v2) {
    const k = String(v2).replace(/^%/, "");
    const r = cx.app.roles[k];
    return r ? r[cx.dark ? 1 : 0] : v2;
  }
  function lookOf(cx, id, line, letter) {
    const s = styleOf(cx.app.styles, id, line, letter, (m) => warn(cx, m));
    const o = {};
    if (s.bg) o.bg = colour(cx, s.bg);
    if (s.fg) o.fg = colour(cx, s.fg);
    if (s.round) o.radius = +s.round;
    if (s.size) o.font = { size: SIZES[+s.size] || 16, line: LINES[+s.size] || 24 };
    if (s.tw) o.weight = { regular: 400, medium: 500, bold: 700 }[s.tw] || +s.tw;
    if (s.align) o.align = { start: "start", end: "end" }[s.align] || "center";
    if (s.gap !== void 0) o.gap = GAPS[+s.gap] ?? 8;
    if (s.weight) o.grow = +s.weight || 1;
    if (s.w) o.width = /^\d+$/.test(s.w) ? +s.w : s.w;
    if (s.m !== void 0) o.margin = GAPS[+s.m] ?? 8;
    if (s.ring) o.ring = colour(cx, s.ring);
    return Object.keys(o).length ? o : null;
  }
  var R = { render: null };

  // impl/js/src/rows.js
  var render = (n, cx) => R.render(n, cx);
  var isPicture = (v2) => typeof v2 === "string" && /^(data:image\/|https?:\/\/|file:|content:|blob:)/.test(v2);
  function iconOf(n, cx) {
    const m = modOf(n, "i");
    if (!m) return null;
    let name = "";
    if (m.src && m.src.startsWith("@./")) name = m.src.slice(3);
    else if (m.src) name = read(cx, m.src) || "";
    if (m.src && !m.src.startsWith("@./") && !name) return null;
    const pic = isPicture(name);
    return {
      letter: String(!pic && name || labelOf(n, cx) || "?").slice(0, 1).toUpperCase(),
      src: m.src || null,
      sym: NAMED_ICONS[name] || null,
      ...pic ? { img: name } : {}
    };
  }
  function markOf(n, cx) {
    const m = modOf(n, "n");
    const v2 = m && m.src ? read(cx, m.src) : null;
    if (typeof v2 === "number" && v2 > 0) return { text: String(v2) };
    if (v2 === true) return { dot: true };
    return typeof v2 === "string" && v2 ? { text: v2 } : null;
  }
  function subLines(n, cx) {
    return n.children.map((c) => !isPlainText(c) ? render(c, cx) : allHold(c, "hd", cx.scope, ctxOf(cx)) ? null : { t: "text", k: kOf(c, cx), text: labelOf(c, cx), format: "bold", sub: true, ...hasMod(c, "ae") ? { align: "end" } : {} }).filter(Boolean);
  }
  function attachInputs(node, us) {
    us.forEach((u) => {
      if (u.triggers.includes("hold")) node.on.hold = u.act;
      if (u.triggers.includes("rclick")) node.on.menu = u.act;
      if (u.triggers.includes("hover")) node.hover = [...node.hover || [], { k: u.k, label: u.label, act: u.act }];
    });
    return node;
  }
  function liftInputs(row) {
    const trail = row.subs.find((s) => s.t === "text" && s.align === "end");
    if (trail) row.trail = trail.text;
    const tool = row.subs.find((s) => s.t === "row" && s.variant === "icon" && s.align === "end");
    if (tool) row.tool = tool;
    const us = row.subs.filter((s) => s.t === "u");
    row.subs = row.subs.filter((s) => s.t !== "u" && s !== trail && s !== tool && s.t !== "gone");
    return attachInputs(row, us);
  }
  function itemShell(n, cx, role) {
    const row = {
      t: "row",
      k: kOf(n, cx),
      role,
      label: labelOf(n, cx),
      icon: iconOf(n, cx),
      subs: subLines(n, cx),
      help: helpOf(n, cx),
      mark: markOf(n, cx),
      on: {}
    };
    return liftInputs(row);
  }
  function isIconButton(n, label) {
    return [...label].length <= 2 && !/[A-Za-z0-9]{2}/.test(label) && !n.children.length;
  }
  function renderButton(n, cx, fn, iS) {
    const row = itemShell(n, cx, "button");
    const icon = isIconButton(n, row.label);
    row.variant = icon ? "icon" : n.input === "b" ? "button" : null;
    row.chev = !!(n.nav && n.nav.type !== "<" && !icon);
    row.look = lookOf(cx, iS, n.line, "b");
    row.on.tap = tapAct(n, row.label, fn, atOf(cx));
    return row;
  }
  function valueModel(n, cx, label) {
    const r = dataRefOf(n, cx);
    const k = kOf(n, cx);
    const mode = n.dir === "::" ? "both" : n.dir === ":" ? "write" : r ? "read" : "local";
    const vals = cx.state.vals;
    const p = cx.pick;
    if (p) {
      const cur = p.ref && p.dir !== ":" ? get(cx, p.ref) : vals[p.k];
      const change = { t: "pick", k: p.k, path: p.dir && p.ref ? p.ref.path : null, value: label };
      return { value: cur === label, change };
    }
    const value = r && mode !== "write" ? get(cx, r) : k in vals ? vals[k] : get(cx, r);
    const path = r && (mode === "write" || mode === "both") ? r.path : null;
    return { value, readOnly: mode === "read", change: { t: "set", k, path } };
  }
  function renderToggle(n, cx, model) {
    const fn = fnName(n);
    const tap = !cx.pick && (n.nav || fn);
    const row = itemShell(n, cx, tap ? "item" : "label");
    if (tap) row.on.tap = tapAct(n, row.label, fn, atOf(cx));
    if (cx.pick) {
      row.radio = { on: !!model.value };
      row.on.tap = model.change;
      return row;
    }
    if (tap && model.readOnly) row.toggle = { on: !!model.value, readOnly: false, change: null, tap: row.on.tap };
    else row.toggle = { on: !!model.value, readOnly: model.readOnly, change: model.change };
    return row;
  }
  var tickCount = ([lo, hi], step) => {
    const count = Math.floor((hi - lo) / step) + 1;
    return count <= 21 ? count : 0;
  };
  function renderField(n, cx, input, model) {
    const st = modOf(n, "st");
    const step = st ? st.num || 1 : null;
    const range = n.range || (input === "s" ? [0, 100] : null);
    const f2 = {
      t: "field",
      k: kOf(n, cx),
      input: { t: "text", dt: "date", s: "range" }[input],
      label: labelOf(n, cx),
      value: model.value ?? (input === "s" ? range[0] : ""),
      readOnly: model.readOnly,
      range,
      step,
      ticks: input === "s" && step ? tickCount(range, step) : 0,
      subs: subLines(n, cx),
      help: helpOf(n, cx),
      change: model.change
    };
    if (input === "s") f2.change = { ...f2.change, number: true };
    return f2;
  }
  var FORM_LINES = 8;
  function renderTextBox(n, cx, model, variant) {
    const ml = modOf(n, "ml");
    const form = variant === "form";
    const fill = variant === "grow" && !ml.num;
    const lines = form ? FORM_LINES : variant === "grow" ? ml.num || null : 1;
    const label = form || variant === "grow" && hasMod(n, "fl") ? labelOf(n, cx) : null;
    const k = kOf(n, cx);
    return {
      t: "field",
      k,
      input: "text",
      variant: form ? "grow" : variant,
      maxLines: lines,
      ...fill ? { fill: true } : {},
      ...form ? { form: true, full: { t: "full", k } } : {},
      label,
      placeholder: label ? null : labelOf(n, cx),
      value: model.value ?? "",
      readOnly: model.readOnly,
      help: helpOf(n, cx),
      change: model.change,
      ...form ? { subs: subLines(n, cx) } : {}
    };
  }
  function renderControl(n, cx, input, iS) {
    const model = valueModel(n, cx, labelOf(n, cx));
    const variant = input !== "t" ? null : hasMod(n, "sr") ? "search" : hasMod(n, "ml") ? "grow" : "form";
    const node = input === "x" ? renderToggle(n, cx, model) : variant ? renderTextBox(n, cx, model, variant) : renderField(n, cx, input, model);
    node.look = lookOf(cx, iS, n.line, input);
    return node;
  }
  function textFormat(n, t2) {
    if (hasMod(n, "nm")) return "plain";
    return /\n|^\s*(#|[-*+] |>|\d+\. |```)/.test(t2) ? "md-block" : "md-inline";
  }
  function renderText(n, cx) {
    if (n.kind !== "I" && n.children.length) return itemShell(n, cx, "item");
    const text2 = labelOf(n, cx);
    const node = {
      t: "text",
      k: kOf(n, cx),
      text: text2,
      format: n.kind === "I" ? "image" : textFormat(n, text2),
      ...n.kind === "I" && isPicture(text2) ? { src: text2 } : {},
      look: lookOf(cx, n.kS, n.line, n.kind),
      help: helpOf(n, cx),
      on: {}
    };
    if (n.nav || fnName(n)) node.on.tap = tapAct(n, text2, fnName(n), atOf(cx));
    const lines = n.kind === "T" && hasMod(n, "ec") ? tuckLines(n, text2) : 0;
    if (lines) node.tuck = { lines, open: !!cx.state.open[node.k], toggle: { t: "open", k: node.k, was: !!cx.state.open[node.k] } };
    return node;
  }
  function renderGroup(n, cx) {
    const cx2 = under(n, cx);
    const label = labelOf(n, cx);
    if (hasMod(n, "e") || hasMod(n, "ec")) return expandable(n, cx, label, () => n.children.map((c) => render(c, cx2)));
    const icon = label ? iconOf(n, cx) : null;
    return {
      t: "group",
      k: kOf(n, cx),
      cap: label || null,
      kids: n.children.map((c) => render(c, cx2)).filter(Boolean),
      look: lookOf(cx, n.kS, n.line),
      ...icon ? { icon } : {}
    };
  }
  function expandable(n, cx, label, makeKids) {
    const k = kOf(n, cx);
    const cond = n.mods.some((m) => m.id === "e" && m.src);
    const start = cond ? allHold(n, "e", cx.scope, ctxOf(cx)) : !hasMod(n, "ec");
    const open = k in cx.state.open ? cx.state.open[k] : start;
    const tools = (cx.headParts || []).map((p, i) => render(p, { ...cx, headParts: null, part: i + 1 })).filter(Boolean);
    const kids2 = open ? makeKids().filter(Boolean) : [];
    const us = open ? kids2.filter((c) => c.t === "u") : n.children.filter((c) => c.kind === "U").map((c) => render(c, cx)).filter(Boolean);
    const shown = kids2.filter((c) => c.t !== "u").map((c) => ({ ...c, motion: { enter: "expand", exit: "expand", ...c.motion } }));
    return attachInputs({
      t: "expand",
      k,
      label,
      icon: iconOf(n, cx),
      iconOnly: !!ICONS[label],
      open,
      tools,
      kids: shown,
      on: {},
      toggle: { t: "open", k, was: open },
      ...n.iS ? { compact: true, look: lookOf(cx, n.iS, n.line) } : {}
    }, us);
  }

  // impl/js/src/lists.js
  var render2 = (n, cx) => R.render(n, cx);
  var idOf = (item, i) => item && typeof item === "object" ? JSON.stringify(item) : item === void 0 ? i : String(item);
  function listItems(n, cx) {
    if (!n.titleRef) return { items: n.children.map((node, i) => ({ node, i, id: i })), path: null };
    const r = ref(cx, n.titleRef);
    const arr = get(cx, r);
    if (!Array.isArray(arr)) {
      warn(cx, `line ${n.line}: ${n.titleRef} is not a list in the data`);
      return { items: [], path: null };
    }
    const path = r.path || null;
    return { items: arr.map((item, i) => ({ item, i, id: idOf(item, i), itemPath: path && [...path, i] })), path };
  }
  function listOrder(n, k, items, cx) {
    const saved = cx.state.order[k];
    if (!n.titleRef && saved && saved.length === items.length) return saved;
    return items.map((_, i) => i);
  }
  var itemLine = (n, item) => ({ ...newNode(n.line), title: String(item) });
  function treeOf(node) {
    if (node && node.t === "expand") return { ...node, tree: true };
    if (node && node.t === "group" && !node.cap && node.kids.length === 1) return { ...node, kids: [treeOf(node.kids[0])] };
    return node;
  }
  function listRow(n, cx, it, L, pos) {
    const scope = n.titleRef ? { params: cx.scope.params, itemPath: it.itemPath } : cx.scope;
    const lines = !n.titleRef ? [it.node] : n.children.length ? n.children : [itemLine(n, it.item)];
    const cx2 = { ...cx, scope, key: L.k + "|" + it.i, part: null, inh: n.inh, headParts: null, pick: L.pick };
    return {
      k: cx2.key,
      card: L.selectable || L.movable,
      id: it.id,
      check: L.selecting ? { on: L.sel.includes(it.id), change: { t: "sel", k: L.k, id: it.id } } : null,
      move: L.movable ? { pos, buttons: L.selecting || L.arrows, handle: !L.selecting } : null,
      ...liftOf(L, pos, lines.map((c) => treeOf(render2(c, cx2))).filter(Boolean))
    };
  }
  function liftOf(L, pos, kids2) {
    if (!L.lift) return { kids: kids2 };
    const lone = kids2[0] && kids2[0].t === "group" && !kids2[0].cap && kids2[0].kids.length === 1;
    const first = lone ? kids2[0].kids[0] : kids2[0];
    const hold = first && first.on && first.on.hold;
    if (!hold) return { kids: kids2, lift: { pos } };
    const { hold: _, ...on } = first.on;
    const bare = { ...first, on };
    const top = lone ? { ...kids2[0], kids: [bare] } : bare;
    return { kids: [top, ...kids2.slice(1)], lift: { pos, hold, from: first.k } };
  }
  function flowOf(n) {
    if (hasMod(n, "shv")) return { flow: "grid" };
    if (hasMod(n, "svh")) return { flow: "grid down" };
    return hasMod(n, "sh") ? { flow: "across" } : {};
  }
  function listBody(n, cx, k) {
    const { items, path } = listItems(n, cx);
    const order = listOrder(n, k, items, cx);
    const selectable = hasMod(n, "k");
    const sel = (cx.state.sel[k] || []).filter((id) => items.some((it) => it.id === id));
    const pr = hasMod(n, "c") && n.refs.length ? ref(cx, n.refs[n.refs.length - 1]) : null;
    const movable = hasMod(n, "m") && allHold(n, "m", cx.scope, ctxOf(cx));
    const L = {
      k,
      sel,
      selectable,
      selecting: selectable && !!cx.state.selMode[k],
      movable,
      lift: hasMod(n, "m"),
      pick: hasMod(n, "c") ? { k, ref: pr, dir: n.dir } : null
    };
    L.arrows = L.movable && !selectable && !n.mods.some((x) => x.id === "m" && (x.num || x.src));
    const m = n.mods.find((x) => x.id === "m" && x.num);
    const group = m && m.num && path ? String(m.num) : null;
    cx.out.lists[k] = { path, order, n: order.length, group };
    return {
      t: "list",
      k,
      look: lookOf(cx, n.kS, n.line, "L"),
      drop: group,
      ...flowOf(n),
      select: selectable ? { selecting: L.selecting, count: sel.length, toggle: { t: "selMode", k } } : null,
      rows: order.map((ii, pos) => listRow(n, cx, items[ii], L, pos))
    };
  }
  function renderList(n, cx) {
    const k = kOf(n, cx);
    if (hasMod(n, "ct")) return renderTabs(n, cx, k, "tabs");
    if (hasMod(n, "cd")) return renderDropdown(n, cx, k);
    const cap = n.titleRef ? fillRefs(n.title, cx) : labelOf(n, cx);
    const cx2 = { ...cx, headParts: null };
    if (!hasMod(n, "e") && !hasMod(n, "ec")) {
      const tools = (cx.headParts || []).map((p, i) => render2(p, { ...cx, headParts: null, part: i + 1 })).filter(Boolean);
      return { ...listBody(n, cx2, k), cap: cap || null, ...tools.length ? { capTools: tools } : {} };
    }
    const ex = expandable(n, cx, cap, () => []);
    const body = ex.open ? listBody(n, cx2, k) : { t: "list", k, look: null, drop: null, select: null, rows: [] };
    const rows = body.rows.map((r) => ({ ...r, motion: { enter: "expand", exit: "expand" } }));
    return { ...body, rows, head: { label: ex.label, iconOnly: ex.iconOnly, open: ex.open, tools: ex.tools, toggle: ex.toggle } };
  }
  function pickChoices(n, cx, skip = () => false) {
    const tpl = n.children.find((c) => !skip(c)) || null;
    return listItems(n, cx).items.filter((it) => !(it.node && skip(it.node))).map((it) => {
      if (it.node) return { label: labelOf(it.node.parts ? it.node.parts[0] : it.node, cx), ...ownLine(it.node), cx };
      const v2 = it.item;
      const cxi = { ...cx, scope: { params: cx.scope.params, itemPath: it.itemPath } };
      return { label: String(v2 && typeof v2 === "object" ? v2.NAME ?? "" : v2), ...ownLine(tpl), cx: cxi };
    });
  }
  var ownLine = (line) => line && line.parts ? { node: line.parts[0], parts: line.parts.slice(1) } : { node: line, parts: [] };
  function picked(n, cx, k, labels) {
    const r = dataRefOf(n, cx);
    const v2 = r && n.dir !== ":" ? get(cx, r) : cx.state.vals[k];
    const cur = labels.includes(v2) || n.kind === "C" ? v2 : labels[0];
    return { cur, set: (v22) => ({ t: "pick", k, path: r && n.dir ? r.path : null, value: v22 }) };
  }
  function pickedBody(choice, cx, k) {
    if (!choice || !choice.node) return [];
    const cx2 = { ...choice.cx || cx, key: k + "|" + choice.node.line, part: null, inh: null, headParts: null };
    return choice.node.children.map((c) => render2(c, cx2)).filter(Boolean);
  }
  function renderTabs(n, cx, k, variant) {
    const choices = pickChoices(n, cx);
    const p = picked(n, cx, k, choices.map((c) => c.label));
    const items = choices.map((c, i) => ({
      k: k + "#" + i,
      label: c.label,
      on: c.label === p.cur,
      act: p.set(c.label),
      mark: c.node ? markOf(c.node, c.cx) : null,
      badges: c.node ? badges(c.node, c.cx.scope, ctxOf(c.cx)) : [],
      parts: c.parts.map((x, j) => render2(x, { ...c.cx, key: k + "#" + i, part: j + 1, headParts: null })).filter(Boolean)
    }));
    const end = (cx.headParts || []).map((x, j) => render2(x, { ...cx, headParts: null, part: j + 1 })).filter(Boolean);
    return { t: "tabs", k, variant, items, end, body: pickedBody(choices.find((c) => c.label === p.cur), cx, k) };
  }
  var isAction = (c) => !!(c.nav || fnName(c));
  function renderDropdown(n, cx, k) {
    const choices = pickChoices(n, cx, isAction);
    const p = picked(n, cx, k, choices.map((c) => c.label));
    const open = !!cx.state.open[k];
    const toggle2 = { t: "open", k, was: open };
    const cx2 = { ...cx, key: k, part: null, inh: null, headParts: null };
    const actions = open ? n.children.filter(isAction).map((c) => render2(c, cx2)).filter(Boolean).map((a) => closing(a, k)) : [];
    return {
      t: "dropdown",
      k,
      value: p.cur || "",
      cap: (n.titleRef ? fillRefs(n.title, cx) : labelOf(n, cx)) || null,
      open,
      toggle: toggle2,
      close: open ? toggle2 : null,
      actions,
      choices: (open ? choices : []).map((c, i) => ({ k: k + "#" + i, label: c.label, on: c.label === p.cur, act: { ...p.set(c.label), close: k } })),
      body: pickedBody(choices.find((c) => c.label === p.cur), cx, k)
    };
  }
  var closing = (a, k) => a.on && a.on.tap ? { ...a, on: { ...a.on, tap: { ...a.on.tap, close: k } } } : a;
  function renderChips(n, cx) {
    const k = kOf(n, cx);
    if (hasMod(n, "c")) return renderTabs(n, cx, k, "chips");
    const r = dataRefOf(n, cx);
    const cur = [].concat((r ? get(cx, r) : cx.state.vals[k]) || []);
    const look = lookOf(cx, n.kS, n.line, "C");
    const items = pickChoices(n, cx).map((c, i) => {
      const tn = [c.node, n].find((x) => x && (x.nav || fnName(x)));
      const act2 = tn ? tapAct(tn, c.label, fnName(tn), atOf(c.cx || cx)) : { t: "chip", k, path: r && r.path ? r.path : null, label: c.label };
      const drop = act2.t === "go" && act2.nav.type === ">>";
      return { k: k + "#" + i, label: c.label, on: !tn && cur.includes(c.label), act: act2, look, drop };
    });
    const cap = n.titleRef ? n.title ? fillRefs(n.title, cx) : "" : labelOf(n, cx);
    return { t: "chips", k, cap: cap || null, items };
  }
  function useDef(def, n, cx) {
    const depth = (cx.depth || 0) + 1;
    const k = kOf(n, cx);
    if (depth > 12) return warn(cx, `line ${n.line}: "${def.title}" uses itself more than 12 deep`), null;
    if (n.refs.length !== def.params.length) {
      warn(cx, `line ${n.line}: "${def.title}" takes ${def.params.length} values (${def.params.join(" ")}), got ${n.refs.length}`);
    }
    const params = {};
    def.params.forEach((p, i) => {
      if (n.refs[i]) params[p] = ref(cx, n.refs[i]);
    });
    const cx2 = { ...cx, scope: { params, itemPath: null, at: atOf(cx) }, key: k, part: null, inh: null, headParts: null, depth };
    return { t: "group", k, kids: def.children.map((c) => render2(c, cx2)).filter(Boolean) };
  }
  function renderInput(n, cx) {
    const label = labelOf(n, cx);
    const act2 = tapAct(n, label, fnName(n), atOf(cx));
    const tr = n.triggers || [];
    if (!tr.length) warn(cx, `line ${n.line}: U needs a trigger after it (keys, hover, hold, rclick)`);
    tr.filter((t2) => !["hover", "hold", "rclick"].includes(t2)).forEach((combo) => cx.out.keys.push({ combo, act: act2 }));
    return { t: "u", k: kOf(n, cx), triggers: tr, label, act: act2 };
  }
  function fills(p) {
    const row = p.nav && !p.input && !p.kind && !isIconButton(p, p.title || "xx");
    return row || p.kind === "T" || p.kind === "L" || ["t", "s", "dt"].includes(p.input);
  }
  function renderSplit(n, cx) {
    const first = n.parts[0];
    const tabs = hasMod(first, "ct") || first.kind === "C" && hasMod(first, "c");
    const captioned = first.kind === "L" && !!first.title && !hasMod(first, "cd") && !n.parts.slice(1).some((p) => p.kind === "L");
    if (tabs || captioned || hasMod(first, "e") || hasMod(first, "ec")) return render2(first, { ...cx, headParts: n.parts.slice(1) });
    const cells = n.parts.map((p, i) => {
      const fill = fills(p) && !(p.kind === "T" && n.parts.slice(0, i).some(fills));
      const node = render2(p, { ...cx, part: i });
      return { fill, grow: node && node.look && node.look.grow, node };
    });
    return { t: "split", k: kOf(n, cx) + "|split", cells };
  }

  // impl/js/src/view.js
  var ALIGN = { ac: "center", as: "start", ae: "end" };
  var LOOKS = { pl: "plain", bu: "bubble", fl: "fill" };
  var FOLLOW = { seenUnder: 80, showOver: 60 };
  function renderNode(n, cx) {
    if (n.kind === "U") return renderInput(n, cx);
    const def = !n.nav && !n.kind && !n.input && n.title && cx.app.defs[n.title.toLowerCase()];
    if (def) return useDef(def, n, cx);
    if (n.parts) return renderSplit(n, cx);
    if (n.title === "-" && !n.kind && !n.input && !n.nav) return { t: "divider", k: kOf(n, cx) };
    if (n.kind === "L") return renderList(n, cx);
    if (n.kind === "C") return renderChips(n, cx);
    if (n.kind === "T" || n.kind === "I") return renderText(n, cx);
    const leaf = !n.children.length || n.input;
    const input = n.input || (leaf && cx.inh ? cx.inh.input : null);
    const iS = n.input ? n.iS : input ? cx.inh.iS : n.iS;
    const fn = fnName(n);
    if (input !== "x" && (n.nav || fn && !input || input === "b")) return renderButton(n, cx, fn, iS);
    if (input) return renderControl(n, cx, input, iS);
    if (n.children.length) return renderGroup(n, cx);
    return renderText(n, cx);
  }
  function turnOff(node) {
    node.off = true;
    if (node.on) node.on = { hover: node.on.hover, leave: node.on.leave };
    delete node.change;
    if ("readOnly" in node) node.readOnly = true;
    if (node.toggle) node.toggle = { ...node.toggle, readOnly: true, change: null };
    return node;
  }
  function decorate(node, n, cx) {
    if (allHold(n, "ht", cx.scope, ctxOf(cx))) node.lit = true;
    if (allHold(n, "of", cx.scope, ctxOf(cx))) turnOff(node);
    const bd = badges(n, cx.scope, ctxOf(cx));
    if (bd.length) node.badges = bd;
    const look = Object.keys(LOOKS).find((k) => hasMod(n, k));
    if (look) node.shape = LOOKS[look];
    if (hasMod(n, "ab") && node.t === "list") node.follow = { ...FOLLOW, ...followOf(cx, node) };
    else if (hasMod(n, "ab")) node.stick = "bottom";
    if (hasMod(n, "at")) node.stick = "top";
    const al = Object.keys(ALIGN).find((k) => hasMod(n, k));
    if (al) node.align = ALIGN[al];
    if (n.anim && (n.anim.open || n.anim.close)) node.motion = { enter: n.anim.open, exit: n.anim.close };
    return node;
  }
  function followOf(cx, node) {
    const f2 = cx.state.follow[node.k] || { unseen: 0 };
    cx.out.follows[node.k] = node.rows.length;
    const label = f2.unseen ? `${f2.unseen} new \u2193` : "Jump to latest \u2193";
    return { unseen: f2.unseen, label, jump: { t: "jump", k: node.k }, report: { t: "scroll", k: node.k } };
  }
  function addTip(node, cx) {
    const lone = cx.state.tipMode && ["row", "text", "field"].includes(node.t);
    if (lone) node.on = node.on && node.on.tap ? node.on : { ...node.on, tap: { t: "tip", k: node.k, rich: true } };
    if (!node.help) return node;
    node.on = node.on || {};
    node.on.hover = { t: "tip", k: node.k };
    node.on.leave = { t: "hideTip" };
    if (!node.on.hold) node.on.hold = { t: "tip", k: node.k, ms: 1500 };
    return node;
  }
  function render3(n, cx) {
    if (allHold(n, "hd", cx.scope, ctxOf(cx))) return { t: "gone", k: kOf(n, cx) + "|gone" };
    const node = renderNode(n, cx);
    if (!node) return null;
    cx.out.byKey[node.k] = node;
    return addTip(decorate(node, n, cx), cx);
  }
  R.render = render3;

  // impl/js/src/screen.js
  var rootCx = (app, store, dark, out, key2) => ({
    app,
    data: store.data,
    state: store.state,
    dark,
    out,
    key: key2,
    scope: { params: {}, itemPath: null },
    part: null,
    inh: null,
    pick: null,
    headParts: null,
    depth: 0
  });
  var kids = (lines, cx) => lines.map((c) => render3(c, cx)).filter(Boolean);
  var noteKind = (g) => g && (hasMod(g, "ts") ? "toast" : hasMod(g, "bn") ? "banner" : null);
  function ownBar(g) {
    const first = g && g.children[0];
    const parts = first ? first.parts || [first] : [];
    return parts.some((p) => p.nav && p.nav.type === "<");
  }
  function barFor(name, withBack, cx) {
    const g = cx.app.groups[name];
    const title = g.title.replace(/[|@$"']/g, "");
    const line = parseHeading(2, (withBack ? "\u2039 < | " : "") + title + " T | x", 0, () => {
    });
    line.parts.pop();
    if (hasMod(g, "hd")) line.parts.pop();
    else line.parts.slice(-1)[0].kS = cx.app.styles.bar ? "bar" : null;
    line.parts.push(...g.barParts || []);
    if (!line.parts.length) return null;
    const row = render3(line, { ...cx, key: "bar:" + name });
    return { t: "bar", k: "bar:" + name, center: hasMod(g, "ac"), row };
  }
  function popNode(p, cx) {
    const g = cx.app.groups[p];
    const cxp = { ...cx, key: "pop:" + p };
    const d = drawerOf(g);
    const anim = g.anim || {};
    if (!d) {
      const title = g.refs && g.refs.length ? String(read(cx, g.refs[0]) ?? "") : hasMod(g, "hd") ? "" : g.title;
      return {
        t: "panel",
        k: "pop:" + p,
        title,
        busy: busyOf(g, cx),
        kids: kids(g.children, cxp),
        close: { t: "back" },
        motion: { enter: anim.open || "panel", exit: anim.close || "panel" }
      };
    }
    const side = d.id.replace(/^df?/, "") || "b";
    return {
      t: "drawer",
      k: "pop:" + p,
      side,
      full: d.id[1] === "f",
      bar: barFor(p, false, cxp),
      busy: busyOf(g, cx),
      kids: kids(g.children, cxp),
      close: { t: "back" },
      motion: { enter: anim.open || "drawer", exit: anim.close || "drawer", side }
    };
  }
  function noteNode(p, cx) {
    const g = cx.app.groups[p];
    const kind = noteKind(g);
    const anim = g.anim || {};
    const nodes = kids(g.children, { ...cx, key: "note:" + p });
    const isAct = (x) => x.on && x.on.tap && x.t === "row";
    const msg = g.refs && g.refs.length ? String(read(cx, g.refs[0]) ?? "") : g.title;
    return {
      t: "note",
      k: "note:" + p,
      kind,
      msg,
      extra: nodes.filter((x) => !isAct(x)),
      acts: nodes.filter(isAct),
      motion: { enter: anim.open || kind, exit: anim.close || kind }
    };
  }
  function busyOf(g, cx) {
    const m = g && g.mods.find((x) => x.id === "bd" && x.src);
    const v2 = m ? read(cx, m.src) : null;
    return v2 === "busy" || v2 === true;
  }
  function screenNode(cx) {
    const { state, app } = cx;
    const g = state.page && app.groups[state.page];
    const top = g && !ownBar(g) ? barFor(state.page, state.stack.length > 0, { ...cx, key: state.page }) : null;
    return { top, screen: {
      t: "screen",
      k: "screen:" + (state.page || ""),
      busy: busyOf(g, cx),
      kids: g ? kids(g.children, { ...cx, key: state.page }) : [],
      empty: g ? null : 'Start with "# Home".'
    } };
  }
  function fullNode(f2) {
    if (!f2 || f2.t !== "field") return null;
    return {
      t: "full",
      k: "full:" + f2.k,
      title: f2.label || f2.placeholder || "",
      close: { t: "full", k: null },
      field: { ...f2, fill: true, full: null, form: false, label: null, placeholder: f2.label || f2.placeholder }
    };
  }
  function view(app, store, env = {}) {
    const out = { warnings: [], keys: [], byKey: {}, lists: {}, follows: {} };
    const cx = rootCx(app, store, !!env.dark, out, store.state.page || "");
    const { top, screen } = screenNode(cx);
    const s = store.state;
    const root = {
      t: "app",
      k: "app",
      tipMode: s.tipMode,
      top,
      screen,
      banners: s.banners.filter((p) => app.groups[p]).map((p) => noteNode(p, cx)),
      pops: s.pops.filter((p) => app.groups[p]).map((p) => popNode(p, cx)),
      toast: s.toast && app.groups[s.toast] ? noteNode(s.toast, cx) : null
    };
    root.guide = s.guide ? guideNode(s.guide, cx, root) : null;
    root.tip = s.tip ? tipNode(s.tip, out) : null;
    root.full = s.full ? fullNode(out.byKey[s.full]) : null;
    if (env.busy) (root.pops[root.pops.length - 1] || root.screen).busy = true;
    return { root, ...out };
  }
  function tipNode(tip2, out) {
    const node = out.byKey[tip2.k];
    if (!node) return null;
    const name = node.label || node.text || node.placeholder || node.cap || tip2.act && tip2.act.label || "";
    return {
      t: "tip",
      k: "tip:" + tip2.k + ":" + tip2.id,
      anchor: tip2.k,
      rich: tip2.rich,
      name,
      text: node.help || (tip2.rich ? "No tooltip yet." : ""),
      doIt: tip2.rich && tip2.act ? { t: "doIt" } : null,
      motion: { enter: "tooltip", exit: "tooltip" }
    };
  }
  function findByLabel(node, want, acc = null) {
    if (!node || typeof node !== "object") return acc;
    if (Array.isArray(node)) return node.reduce((a, x) => a || findByLabel(x, want, a), acc);
    const own = node.k && String(node.label ?? node.text ?? "").trim().toLowerCase() === want;
    if (own) return node;
    return Object.keys(node).reduce((a, key2) => a || (typeof node[key2] === "object" ? findByLabel(node[key2], want, a) : a), acc);
  }
  function keysUnder(node, acc = /* @__PURE__ */ new Set()) {
    if (!node || typeof node !== "object") return acc;
    if (Array.isArray(node)) node.forEach((x) => keysUnder(x, acc));
    else {
      if (node.k) acc.add(node.k);
      Object.values(node).forEach((v2) => {
        if (typeof v2 === "object") keysUnder(v2, acc);
      });
    }
    return acc;
  }
  function guideNode(gs, cx, root) {
    const steps = cx.app.groups[gs.g].children;
    const step = steps[gs.i];
    const to = step.nav && step.nav.type === ">" ? step.nav.to || step.title : null;
    const lit = to ? findByLabel([root.top, root.screen, root.pops], step.title.trim().toLowerCase()) : null;
    const missing = to && !lit;
    const extra = kids(step.children, { ...cx, key: "guide:" + gs.g });
    const btn = (label, act2) => ({ k: "guide:" + label, label, act: act2 });
    const buttons = [
      missing && btn("Take me there", { t: "go", nav: { type: ">", to }, label: to }),
      btn("Skip guide", { t: "guideEnd" }),
      gs.i > 0 && btn("Back", { t: "guideStep", d: -1 }),
      btn(missing ? "Skip step" : gs.i === steps.length - 1 ? "Done" : "Next", { t: "guideStep", d: 1 })
    ].filter(Boolean);
    return {
      t: "guide",
      k: "guide:" + gs.g + ":" + gs.i,
      title: step.title,
      lit: lit ? lit.k : null,
      text: missing ? "That's not on this screen." : step.help || lit && lit.help || "",
      extra,
      buttons,
      motion: { enter: "tooltip", exit: "tooltip" },
      spot: lit ? { enter: "spot", exit: "spot" } : null
    };
  }

  // impl/js/src/state.js
  function initState(app) {
    return {
      page: firstGroup(app),
      stack: [],
      pops: [],
      banners: [],
      toast: null,
      vals: {},
      open: {},
      sel: {},
      selMode: {},
      order: {},
      tip: null,
      tipMode: false,
      guide: null,
      follow: {},
      seq: 0,
      full: null
    };
  }
  function fitState(app, state) {
    const has = (p) => !!app.groups[p];
    const page = has(state.page) ? state.page : firstGroup(app);
    const keep = page === state.page;
    return {
      ...state,
      page,
      stack: keep ? state.stack.filter(has) : [],
      pops: keep ? state.pops.filter(has) : [],
      banners: state.banners.filter(has),
      toast: has(state.toast) ? state.toast : null,
      guide: state.guide && has(state.guide.g) ? state.guide : null
    };
  }
  var ok = (state, data, effects = []) => ({ state, data, effects });
  var log = (text2) => ({ type: "log", text: text2 });
  var told = (state, data, a) => ok(state, data, [{ type: "nav", nav: a.nav || { type: "<" }, label: a.label || "", from: a.from || null }]);
  function go(app, { state, data }, a, env = {}) {
    if (env.controlled) return told(state, data, a);
    if (a.nav.type === "<") return back(app, { state, data });
    const to = (a.nav.to || a.label).toLowerCase();
    const g = app.groups[to];
    if (!g) return ok(state, data, [log(`no group named "${a.nav.to || a.label}"`)]);
    if (hasMod(g, "gd")) return ok({ ...state, pops: [], guide: { g: to, i: 0 } }, data);
    if (noteKind(g)) return showNote(g, to, state, data);
    if (a.nav.type === ">>" || drawerOf(g)) {
      return ok(state.pops.includes(to) ? state : { ...state, pops: [...state.pops, to] }, data);
    }
    return ok({ ...state, pops: [], stack: [...state.stack, state.page], page: to }, data);
  }
  function back(app, { state, data }, a = {}, env = {}) {
    if (state.full) return ok({ ...state, full: null }, data);
    if (env.controlled) return told(state, data, { ...a, nav: { type: "<" } });
    if (state.pops.length) return ok({ ...state, pops: state.pops.slice(0, -1) }, data);
    if (!state.stack.length) return ok(state, data);
    return ok({ ...state, page: state.stack[state.stack.length - 1], stack: state.stack.slice(0, -1) }, data);
  }
  function showNote(g, p, state, data) {
    if (noteKind(g) === "banner") return ok(state.banners.includes(p) ? state : { ...state, banners: [...state.banners, p] }, data);
    const seq = state.seq + 1;
    const secs = modOf(g, "ts").num;
    const ms = secs ? secs * 1e3 : g.children.length ? 0 : 4e3;
    return ok({ ...state, toast: p, seq }, data, ms ? [{ type: "timer", ms, action: { t: "closeNote", p, id: seq } }] : []);
  }
  function closeNote(app, { state, data }, a) {
    const toast = state.toast === a.p && (!a.id || a.id === state.seq) ? null : state.toast;
    return ok({ ...state, toast, banners: state.banners.filter((b) => b !== a.p) }, data);
  }
  function setVal(state, data, a, v2) {
    const s = { ...state, vals: { ...state.vals, [a.k]: v2 } };
    if (a.close) s.open = { ...state.open, [a.close]: false };
    return ok(s, a.path ? setIn(data, a.path, v2) : data);
  }
  function chip(app, { state, data }, a) {
    const cur = [].concat((a.path ? walk(data, a.path) : state.vals[a.k]) || []);
    const next = cur.includes(a.label) ? cur.filter((x) => x !== a.label) : [...cur, a.label];
    return setVal(state, data, a, next);
  }
  var moved = (arr, a, b) => {
    const o = arr.slice();
    o.splice(b, 0, o.splice(a, 1)[0]);
    return o;
  };
  function move(app, store, a, env) {
    const { state, data } = store;
    const L = view(app, store, env).lists[a.k];
    if (!L || a.to < 0 || a.to >= L.n || a.pos === a.to) return ok(state, data);
    if (L.path) return ok(state, setIn(data, L.path, moved(walk(data, L.path), a.pos, a.to)));
    return ok({ ...state, order: { ...state.order, [a.k]: moved(L.order, a.pos, a.to) } }, data);
  }
  function moveAcross(app, store, a, env) {
    const lists = view(app, store, env).lists;
    const from = lists[a.k];
    const to = lists[a.to];
    if (!from || !to || !from.path || !to.path || from.group !== to.group) return ok(store.state, store.data);
    const src = walk(store.data, from.path).slice();
    const [item] = src.splice(a.pos, 1);
    const data = setIn(store.data, from.path, src);
    const dst = walk(data, to.path).slice();
    dst.splice(a.at, 0, item);
    return ok(store.state, setIn(data, to.path, dst));
  }
  function select(app, { state, data }, a) {
    const cur = state.sel[a.k] || [];
    const next = cur.includes(a.id) ? cur.filter((x) => x !== a.id) : [...cur, a.id];
    return ok({ ...state, sel: { ...state.sel, [a.k]: next } }, data);
  }
  function selMode(app, { state, data }, a) {
    return ok({ ...state, selMode: { ...state.selMode, [a.k]: !state.selMode[a.k] }, sel: { ...state.sel, [a.k]: [] } }, data);
  }
  function tip(app, { state, data }, a) {
    const seq = state.seq + 1;
    const timer = a.ms ? [{ type: "timer", ms: a.ms, action: { t: "hideTip", id: seq } }] : [];
    return ok({ ...state, seq, tip: { k: a.k, rich: !!a.rich, act: a.act || null, id: seq } }, data, timer);
  }
  var hideTip = (app, { state, data }, a) => ok(!a.id || state.tip && state.tip.id === a.id ? { ...state, tip: null } : state, data);
  function guideStep(app, { state, data }, a) {
    const i = state.guide.i + a.d;
    const done = i >= app.groups[state.guide.g].children.length || i < 0;
    return ok({ ...state, guide: done ? null : { ...state.guide, i } }, data);
  }
  function key(app, store, a, env) {
    const { state, data } = store;
    if (a.combo === "escape" && state.guide) return ok({ ...state, guide: null }, data);
    if (a.combo === "escape" && (state.pops.length || env.controlled)) return back(app, store, a, env);
    const hit = view(app, store, env).keys.find((k) => k.combo === a.combo);
    return hit ? reduce(app, store, hit.act, env) : ok(state, data);
  }
  function scroll(app, { state, data }, a) {
    const f2 = state.follow[a.k] || { n: 0, unseen: 0 };
    return ok({ ...state, follow: { ...state.follow, [a.k]: { ...f2, low: a.low, unseen: a.low ? 0 : f2.unseen } } }, data);
  }
  function jump(app, { state, data }, a) {
    const f2 = state.follow[a.k] || { n: 0, unseen: 0 };
    const to = f2.unseen ? { type: "scroll", k: a.k, row: f2.n - f2.unseen } : { type: "scroll", k: a.k, to: "end", smooth: true };
    return ok({ ...state, follow: { ...state.follow, [a.k]: { ...f2, unseen: 0 } } }, data, [to]);
  }
  function nav(app, { state, data }, a) {
    const has = (p) => !!app.groups[String(p).toLowerCase()];
    const low = (list) => (list || []).map((p) => String(p).toLowerCase()).filter(has);
    const page = a.page && has(a.page) ? a.page.toLowerCase() : state.page;
    const toast = a.toast && has(a.toast) ? a.toast.toLowerCase() : null;
    return ok({
      ...state,
      page,
      stack: a.stack ? low(a.stack) : state.stack,
      pops: low(a.pops),
      banners: a.banners ? low(a.banners) : state.banners,
      toast: "toast" in a ? toast : state.toast
    }, data);
  }
  var HANDLERS = {
    nav,
    go,
    back,
    closeNote,
    chip,
    move,
    moveAcross,
    select,
    sel: select,
    selMode,
    tip,
    hideTip,
    guideStep,
    key,
    scroll,
    jump,
    run: (app, { state, data }, a) => ok(state, data, [{ type: "run", fn: a.fn, label: a.label, ...a.at ? { at: a.at } : {} }, log(`ran ${a.fn}()`)]),
    press: (app, { state, data }, a) => ok(state, data, [log(`pressed "${a.label}"`)]),
    set: (app, { state, data }, a) => setVal(state, data, a, a.value),
    pick: (app, { state, data }, a) => setVal(state, data, a, a.value),
    open: (app, { state, data }, a) => ok({ ...state, open: { ...state.open, [a.k]: !a.was } }, data),
    // A text field opened full screen (its ⤢), and closed again.
    full: (app, { state, data }, a) => ok({ ...state, full: a.k || null }, data),
    copy: (app, { state, data }, a) => ok(state, data, [{ type: "copy", text: String(a.text ?? "") }]),
    tipMode: (app, { state, data }, a) => ok({ ...state, tipMode: !!a.on, tip: null }, data),
    guide: (app, { state, data }, a) => ok({ ...state, pops: [], guide: { g: a.name.toLowerCase(), i: 0 } }, data),
    guideEnd: (app, { state, data }) => ok({ ...state, guide: null }, data),
    data: (app, { state }, a) => ok(state, a.data),
    init: (app, { state, data }) => ok(state, data)
  };
  function reduce(app, store, a, env) {
    const h = HANDLERS[a.t];
    return h ? h(app, store, a, env) : ok(store.state, store.data, [log(`unknown action "${a.t}"`)]);
  }

  // impl/js/src/act.js
  var TAPS = ["go", "run", "press", "set", "pick", "chip", "open", "sel", "selMode", "move", "moveAcross"];
  function blockedByGuide(before, a) {
    const g = before.root.guide;
    if (!g || !g.lit || !a.from || a.from.startsWith("guide:")) return false;
    return !keysUnder(before.byKey[g.lit]).has(a.from);
  }
  var isOff = (before, a) => !!(a.from && before.byKey[a.from] && before.byKey[a.from].off);
  function intercept(store, a, before) {
    if (store.state.tipMode && TAPS.includes(a.t) && a.from && !a.pass) {
      return { t: "tip", k: a.from, rich: true, act: { ...a, pass: true } };
    }
    if (a.t === "doIt") {
      const t2 = store.state.tip;
      return t2 && t2.act ? { ...t2.act, pass: true, then: "hideTip" } : { t: "hideTip" };
    }
    return TAPS.includes(a.t) && blockedByGuide(before, a) ? null : a;
  }
  function noteOf(a) {
    const m = a.from && TAPS.includes(a.t) && /^note:([^|]+)\|/.exec(a.from);
    return m ? m[1] : null;
  }
  function settle(store, before, after) {
    const follow = { ...store.state.follow };
    const effects = [];
    Object.entries(after.follows).forEach(([k, n]) => {
      const f2 = follow[k];
      const fresh = !(k in before.follows) || !f2;
      if (fresh || n > f2.n && f2.low) effects.push({ type: "scroll", k, to: "end" });
      const unseen = fresh ? 0 : f2.unseen + (n > f2.n && !f2.low ? n - f2.n : 0);
      follow[k] = { n, low: fresh ? true : f2.low, unseen };
    });
    return { store: { ...store, state: { ...store.state, follow } }, effects };
  }
  function act(app, store, action, env = {}) {
    const before = view(app, store, env);
    const a = intercept(store, action, before);
    if (a && TAPS.includes(a.t) && isOff(before, a)) return { store, effects: [{ type: "log", text: "off: the line is turned off" }] };
    if (!a) return { store, effects: [{ type: "log", text: "blocked: the guide lights another line" }] };
    let r = reduce(app, store, a, env);
    if (a.then) r = { ...reduce(app, r, { t: a.then }, env), effects: r.effects };
    const note = noteOf(a);
    if (note) r = { ...reduce(app, r, { t: "closeNote", p: note }, env), effects: r.effects };
    const state = a.close && r.state.open[a.close] ? { ...r.state, open: { ...r.state.open, [a.close]: false } } : r.state;
    const next = { state, data: r.data };
    const s = settle(next, before, view(app, next, env));
    return { store: s.store, effects: [...r.effects, ...s.effects] };
  }

  // wrappers/js/dom/src/vdom.js
  var v = (tag, cls, kids2, more = {}) => ({ tag, cls, kids: [].concat(kids2 ?? []).filter((x) => x != null && x !== false), ...more });
  var t = (tag, cls, text2, more = {}) => ({ tag, cls, text: text2 == null ? "" : String(text2), ...more });

  // wrappers/js/dom/src/draw.js
  var dp = (n) => `calc(${n}px * var(--u))`;
  var sp = (n) => `calc(${n}px * var(--t))`;
  var esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  var send = (D, a, k) => a ? (e) => {
    if (e && e.stopPropagation && a.stop) e.stopPropagation();
    D.send(a, k);
  } : void 0;
  var glyph = (D, s, cls = "") => D.ICONS[s] && D.msym ? t("span", (cls + " msym").trim(), D.ICONS[s]) : t("span", cls, s);
  var helpId = (k) => "h:" + k;
  var DRAW = {};
  var register = (table) => Object.assign(DRAW, table);
  function draw(node, D) {
    if (!node) return t("span", "gone", "");
    const f2 = DRAW[node.t];
    if (!f2) return t("span", "gone", "");
    return deco(f2(node, D), node, D);
  }
  function lookCss(look) {
    if (!look) return { style: {}, cls: "" };
    const s = {};
    if (look.bg) s.background = look.bg;
    if (look.fg) s.color = look.fg;
    if (look.radius != null) s["border-radius"] = dp(look.radius);
    if (look.font) Object.assign(s, { "font-size": sp(look.font.size), "line-height": sp(look.font.line) });
    if (look.weight) s["font-weight"] = look.weight;
    if (look.align) s["text-align"] = { start: "left", end: "right" }[look.align] || "center";
    if (look.gap != null) s.gap = dp(look.gap);
    if (look.grow) s.flex = `${look.grow} 1 0`;
    if (look.width != null) s.width = typeof look.width === "number" ? dp(look.width) : look.width;
    if (look.margin != null) s.margin = dp(look.margin);
    if (look.ring) s["--ring"] = look.ring;
    return { style: s, cls: (look.fg ? " inkset" : "") + (look.ring ? " ring" : "") };
  }
  function dress(vn, look) {
    const c = lookCss(look);
    vn.style = { ...vn.style || {}, ...c.style };
    vn.cls = (vn.cls || "") + c.cls;
    return vn;
  }
  var motionOf2 = (m, D) => m ? { enter: m.enter && D.spec(m.enter, false, m.side), exit: m.exit && D.spec(m.exit, true, m.side) } : null;
  function addBadges(vn, list) {
    const host = (vn.kids || []).find((k) => k.cls && /\bchips\b/.test(k.cls))?.kids?.[0] || vn;
    list.forEach((b) => {
      if (host.html != null) host.html = b.kind === "status" ? `<span class="sdot ${b.state}"></span>` + host.html : host.html + `<span class="${b.kind === "count" ? "bdg big" : "bdg"}">${b.count ?? ""}</span>`;
      else if (b.kind === "status") host.kids = [t("span", "sdot " + b.state, ""), ...host.kids || []];
      else host.kids = [...host.kids || [], t("span", b.kind === "count" ? "bdg big" : "bdg", b.count ?? "")];
    });
  }
  var STICK = { bottom: " stick-b", top: " stick-t" };
  var JUSTIFY = { center: "center", start: "flex-start", end: "flex-end" };
  function litOf(vn, node) {
    if (node.t !== "expand") return vn;
    const head = vn.kids[0];
    return head.cls === "exhc" ? head.kids[0] : head;
  }
  function turnOff2(vn) {
    vn.cls += " off";
    vn.attrs["aria-disabled"] = "true";
    if (vn.tag === "button") vn.props = { ...vn.props || {}, disabled: true };
  }
  function deco(vn, node, D) {
    vn.key = node.k;
    vn.attrs = { ...vn.attrs || {}, "data-k": node.k };
    if (node.lit) litOf(vn, node).cls += " hl";
    if (node.off) turnOff2(vn);
    if (node.badges) addBadges(vn, node.badges);
    if (node.shape) (node.tuck ? vn.kids[0] : vn).cls += " " + node.shape;
    if (node.follow) vn.cls += " follow";
    if (node.stick) vn.cls += STICK[node.stick];
    if (node.align) {
      vn.style = { ...vn.style || {}, "text-align": node.align, "justify-content": JUSTIFY[node.align] };
      vn.cls += " aligned";
    }
    const m = motionOf2(node.motion, D);
    if (m) vn.motion = { ...m, ...vn.motion || {} };
    return vn;
  }
  function hooks(node, D) {
    const on = node.on || {};
    const out = {};
    if (on.tap) out.click = send(D, on.tap, node.k);
    if (on.menu) out.contextmenu = (e) => {
      e.preventDefault();
      D.send(on.menu, node.k);
    };
    if (on.hover) out.pointerenter = (e) => {
      if (e.pointerType === "mouse") D.send(on.hover, node.k);
    };
    if (on.leave) out.pointerleave = (e) => {
      if (e.pointerType === "mouse") D.send(on.leave, node.k);
    };
    if (on.hold) out.pointerdown = (e) => D.hold(e, on.hold, node.k);
    return out;
  }
  var helpSpan = (node) => node.help ? t("span", "help", node.help, { attrs: { id: helpId(node.k) } }) : null;
  var described = (node) => node.help ? { "aria-describedby": helpId(node.k) } : {};
  var boldHtml = (s) => String(s).split(/(\*\*[^*]+\*\*)/).map((p) => p.startsWith("**") ? `<mark>${esc(p.slice(2, -2))}</mark>` : esc(p)).join("");
  var LANG = /<code class="[^"]*\blanguage-([\w#+.-]+)/;
  function blocksHtml(html) {
    return html.replace(/<pre>([\s\S]*?)<\/pre>/g, (all, inner) => {
      const m = LANG.exec(inner);
      const lang = m ? `<span class="clang">${esc(m[1])}</span>` : '<span class="clang"></span>';
      return `<div class="code"><div class="cbar">${lang}<button type="button" class="ccopy">Copy</button></div>${all}</div>`;
    }).replace(/<table>/g, '<div class="tblw"><table>').replace(/<\/table>/g, "</table></div>");
  }
  function copyOn(on, D, k) {
    const tap = on.click;
    return { ...on, click: (e) => {
      const btn = e.target.closest && e.target.closest(".ccopy");
      if (!btn) return tap && tap(e);
      e.stopPropagation();
      D.send({ t: "copy", text: btn.closest(".code").querySelector("pre").textContent }, k);
    } };
  }
  function textHtml(node, D) {
    const md = D.md;
    if (node.format === "bold" || (node.format === "md-inline" || node.format === "md-block") && !md) return boldHtml(node.text);
    if (node.format === "md-block") return blocksHtml(md.purify.sanitize(md.marked.parse(String(node.text), { breaks: true })));
    return md.purify.sanitize(md.marked.parseInline(String(node.text)));
  }
  function drawText(node, D) {
    const tap = !!(node.on && node.on.tap);
    const attrs = { ...described(node), ...tap ? { role: "button", tabindex: 0 } : {} };
    const on = hooks(node, D);
    let vn;
    if (node.format === "image" && node.src) vn = v("div", "ico img pic", [{ tag: "img", attrs: { src: node.src, alt: node.help || "" } }], { attrs, on });
    else if (node.format === "image") vn = t("div", "ico img", node.text, { attrs, on });
    else if (node.format === "plain") vn = v("span", "txt", [t("span", "", node.text), helpSpan(node)], { attrs, on });
    else {
      const plainMark = node.format === "bold" || !D.md;
      const cls = node.sub ? "sub2" : plainMark ? "txt" : "txt mdt";
      const help = node.help ? `<span class="help" id="${esc(helpId(node.k))}">${esc(node.help)}</span>` : "";
      const block = node.format === "md-block" && !plainMark;
      vn = { tag: block ? "div" : "span", cls, html: textHtml(node, D) + help, attrs, on: block ? copyOn(on, D, node.k) : on };
    }
    if (tap) vn.cls += " tap";
    dress(vn, node.look);
    return node.tuck ? tuck(vn, node, D) : vn;
  }
  function tuck(vn, node, D) {
    const open = node.tuck.open;
    if (!open) vn.cls += " tuck";
    vn.style = { ...vn.style, "--tk": node.tuck.lines };
    const btn = v(
      "button",
      "tucktog",
      [glyph(D, open ? "\u2303" : "\u2304", "chev"), t("span", "", open ? "Show less" : "Show more")],
      { attrs: { "aria-expanded": String(open) }, on: { click: send(D, node.tuck.toggle, node.k) } }
    );
    return v("div", "tuckwrap", [vn, btn]);
  }
  var TAGS = { button: "button", label: "label", item: "div" };
  function rowMain(node, D, iconOnly) {
    const lbl = iconOnly ? glyph(D, node.label, "lbl") : t("span", "lbl", node.label);
    return v("span", "main", [lbl, ...node.subs.map((s) => draw(s, D)), helpSpan(node)]);
  }
  function rowEnd(node, D) {
    const m = node.mark;
    const end = [node.trail ? t("span", "trail", node.trail) : null, m ? m.dot ? t("span", "dot", "") : t("span", "badge", m.text) : null];
    if (node.chev) end.push(glyph(D, "\u203A", "chev"));
    if (node.radio) end.push(t("span", "rad" + (node.radio.on ? " on" : ""), ""));
    if (node.toggle) end.push(toggle(node, D));
    if (node.tool) end.push(v("span", "rtool", [draw(node.tool, D)], { on: { click: (e) => e.stopPropagation() } }));
    (node.hover || []).forEach((h) => end.push(v(
      "button",
      "iconbtn onhover",
      [glyph(D, h.label)],
      { key: h.k, attrs: { title: h.label }, on: { click: (e) => {
        e.stopPropagation();
        D.send(h.act, h.k);
      } } }
    )));
    return end;
  }
  function toggle(node, D) {
    const tg = node.toggle;
    const on = tg.tap ? { click: (e) => {
      e.preventDefault();
      D.send(tg.tap, node.k);
    } } : { change: (e) => D.send({ ...tg.change, value: e.target.checked }, node.k) };
    const box = { tag: "input", props: { type: "checkbox", checked: tg.on, disabled: !!tg.readOnly }, on };
    return v("span", "sw", [box, t("i", "", "")], { on: { click: (e) => e.stopPropagation() } });
  }
  function drawRow(node, D) {
    const iconOnly = node.variant === "icon";
    const tag = TAGS[node.role] || "div";
    const cls = "item" + (iconOnly ? " iconbtn" : node.variant === "button" ? " btn" : "");
    const tap = node.on && node.on.tap && tag === "div";
    const attrs = { ...described(node), ...tap ? { role: "button", tabindex: 0 } : {} };
    const pic = iconOnly && node.icon && node.icon.img;
    const icon = iconOnly ? null : rowIcon(node.icon, D);
    const main = pic ? v("span", "main", [picture(node.icon, "ico pic small"), helpSpan(node)]) : rowMain(node, D, iconOnly);
    const vn = v(tag, cls, [icon, main, ...rowEnd(node, D)], { attrs, on: hooks(node, D) });
    return iconOnly && node.look && node.look.bg ? filledIcon(vn, node.look) : dress(vn, node.look);
  }
  function filledIcon(vn, look) {
    const { bg, width, radius, ...rest } = look;
    const out = dress(vn, rest);
    out.cls += " filled";
    out.style = { ...out.style, "--fill": bg };
    return out;
  }
  function picture(icon, cls) {
    const img = {
      tag: "img",
      attrs: { src: icon.img, alt: "", loading: "lazy", decoding: "async" },
      on: { error: (e) => {
        e.target.style.display = "none";
      } }
    };
    return v("span", cls, [t("span", "pl", icon.letter), img], { attrs: { "aria-hidden": "true" } });
  }
  function rowIcon(icon, D) {
    if (!icon) return null;
    if (icon.img) return picture(icon, "ico pic");
    if (icon.sym && D.msym) return t("span", "ico sym msym", icon.sym, { attrs: { "aria-hidden": "true" } });
    return t("span", "ico", icon.letter, { attrs: { "aria-hidden": "true" } });
  }
  register({ text: drawText, row: drawRow, divider: (n) => t("hr", "divider", "") });

  // wrappers/js/dom/src/measure.js
  var unit = (el) => +getComputedStyle(el.closest(".phone") || el).getPropertyValue("--u") || 1;
  var phoneOf = (el) => el.closest(".phone") || el.parentElement;
  var byKey = (root, k) => root.querySelector(`[data-k="${CSS.escape(k)}"]`);
  function placeTitle(top) {
    const cell = top.querySelector(".splitcell.fill");
    if (!top.classList.contains("center") || !cell) return;
    const cells = [...top.querySelectorAll(".splitcell")];
    const i = cells.indexOf(cell);
    const sum = (list) => list.reduce((w2, c) => w2 + c.offsetWidth, 0);
    const u = unit(top);
    const start = Math.max(16 * u, 4 * u + sum(cells.slice(0, i)));
    const end = 4 * u + sum(cells.slice(i + 1));
    const bw = top.clientWidth;
    const w = Math.min(cell.firstChild.scrollWidth, bw - start - end);
    let x = (bw - w) / 2;
    if (x < start) x = start;
    else if (x + w > bw - end) x = bw - end - w;
    Object.assign(cell.style, { left: x + "px", width: w + "px" });
  }
  function placeTip(tip2) {
    const ph = phoneOf(tip2);
    const el = byKey(ph, tip2.dataset.anchor);
    if (!el) return;
    const p = ph.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const gap = 4 * unit(ph);
    const above = r.top - p.top - tip2.offsetHeight - gap;
    const top = above >= 0 ? above : r.bottom - p.top + gap;
    const mid = r.left - p.left + r.width / 2 - tip2.offsetWidth / 2;
    Object.assign(tip2.style, { top: top + "px", left: Math.max(8, Math.min(mid, p.width - tip2.offsetWidth - 8)) + "px" });
  }
  function placeGuide(card) {
    const ph = phoneOf(card);
    const el = card.dataset.lit && byKey(ph, card.dataset.lit);
    const spot = ph.querySelector(".spot");
    if (!el || !spot) return;
    const place = () => {
      const p = ph.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      Object.assign(spot.style, { left: r.left - p.left + "px", top: r.top - p.top + "px", width: r.width + "px", height: r.height + "px" });
      card.classList.toggle("top", r.top - p.top + r.height / 2 > p.height / 2);
    };
    if (!card._scrolled) el.scrollIntoView({ block: "nearest" });
    card._scrolled = true;
    place();
    ph.querySelectorAll(".screen, .scroll").forEach((s) => {
      if (!s._guide) s.addEventListener("scroll", () => s._guideFn && s._guideFn());
      s._guide = 1;
      s._guideFn = place;
    });
  }
  var fromBottom = (s) => s.scrollHeight - s.scrollTop - s.clientHeight;
  function placeJump(pill, f2, D) {
    const ph = phoneOf(pill);
    const list = byKey(ph, f2.k);
    const scr = list && (list.closest(".scroll") || list.closest(".screen"));
    if (!scr) return pill.hidden = true;
    const show = () => {
      const fb = fromBottom(scr);
      const low = fb < f2.seenUnder;
      if (scr._low !== low) {
        scr._low = low;
        D.send({ ...f2.report, low }, f2.k);
      }
      pill.hidden = !(f2.unseen > 0 || fb > f2.showOver);
      const bar = scr.parentElement && scr.parentElement.querySelector(":scope>.botbar");
      const edge = (bar || scr).getBoundingClientRect()[bar ? "top" : "bottom"];
      pill.style.bottom = ph.getBoundingClientRect().bottom - edge + 12 + "px";
    };
    scr._jumpFn = show;
    if (!scr._jump) scr.addEventListener("scroll", () => scr._jumpFn(), { passive: true });
    scr._jump = 1;
    scr._low = scr._low ?? true;
    show();
  }
  function scrollTo(root, e) {
    const list = byKey(root, e.k);
    const scr = list && (list.closest(".scroll") || list.closest(".screen"));
    if (!scr) return;
    const row = e.row != null ? list.querySelectorAll(".row")[e.row] : null;
    if (row) row.scrollIntoView({ behavior: "smooth", block: "start" });
    else if (e.smooth) scr.scrollTo({ top: scr.scrollHeight, behavior: "smooth" });
    else scr.scrollTop = scr.scrollHeight;
  }
  function fitTabs(bar) {
    bar.classList.add("scroll");
    const tabs = [...bar.children];
    const need = tabs.reduce((w, x) => w + x.offsetWidth, 0) + 52 * unit(bar);
    const fits = need <= bar.clientWidth;
    bar.classList.toggle("scroll", !fits);
    const on = bar.querySelector(".on");
    if (!fits && on && !bar._seen) on.scrollIntoView({ block: "nearest", inline: "nearest" });
    bar._seen = !fits;
  }
  function placeMenu(menu, r) {
    const ph = phoneOf(menu);
    const p = ph.getBoundingClientRect();
    const edge = 8 * unit(ph);
    const w = menu.offsetWidth;
    const left = r.left + r.width / 2 > p.left + p.width / 2 ? r.right - p.left - w : r.left - p.left;
    const top = r.bottom - p.top;
    Object.assign(menu.style, {
      left: Math.max(edge, Math.min(left, p.width - w - edge)) + "px",
      top: top + "px",
      maxHeight: p.height - top - edge + "px"
    });
  }

  // wrappers/js/dom/src/draw-layers.js
  function noteOpener(D, e) {
    const at = e.composedPath && e.composedPath()[0] || e.target;
    const el = at.closest && at.closest(".chip, .iconbtn");
    D.opener = el ? { rect: el.getBoundingClientRect(), at: Date.now() } : null;
  }
  function drawBar(node, D) {
    if (!node) return null;
    return v(
      "div",
      node.center ? "topbar center" : "topbar",
      [draw(node.row, D)],
      { key: node.k, after: placeTitle, on: { pointerdown: (e) => noteOpener(D, e) } }
    );
  }
  function drawScreen(node, D, cls = "screen") {
    const low = node.kids.filter((k) => k && k.stick === "bottom");
    const kids2 = node.kids.filter((k) => !low.includes(k)).map((k) => draw(k, D));
    if (node.busy) kids2.unshift(v("div", "lprog", [t("i", "", "")], { key: node.k + "|busy", attrs: { role: "progressbar", "aria-label": "Working" } }));
    if (node.empty) kids2.push(t("div", "sub2", node.empty));
    if (!low.length) return v("div", cls, kids2, { key: node.k });
    const scroll2 = v("div", "scroll", kids2, { key: node.k + "|scroll" });
    return v("div", cls, [scroll2, v("div", "botbar", low.map((k) => draw(k, D)), { key: node.k + "|bar" })], { key: node.k });
  }
  var scrimMotion = (box, D) => ({ enter: box.enter && { ...box.enter, scrim: true }, exit: box.exit && { ...box.exit, scrim: true } });
  function drawDrawer(node, D) {
    const m = { enter: D.spec(node.motion.enter, false, node.side), exit: D.spec(node.motion.exit, true, node.side) };
    const box = v(
      "div",
      "drawer" + (node.full ? " full" : ""),
      [drawBar(node.bar, D), drawScreen({ k: node.k + "|scr", kids: node.kids, busy: node.busy }, D)],
      { on: { click: (e) => e.stopPropagation() } }
    );
    return v("div", "scrim side d" + node.side, [box], { key: node.k, on: { click: send(D, node.close, node.k) }, motion: scrimMotion(m, D) });
  }
  function focusIn(el) {
    if (el.contains(el.getRootNode().activeElement)) return;
    const first = el.querySelector("input[type=text],textarea,input[type=date]") || el.querySelector("button");
    if (first) first.focus({ preventScroll: true });
  }
  function drawPanel(node, D) {
    const m = { enter: D.spec(node.motion.enter, false), exit: D.spec(node.motion.exit, true) };
    const at = D.anchors[node.k];
    const body = drawScreen({ k: node.k + "|scr", kids: node.kids, busy: node.busy }, D, "screen fbody");
    const box = at ? v("div", "floatp menu", [body], { attrs: { role: "menu" }, on: { click: (e) => e.stopPropagation() }, after: (el) => placeMenu(el, at) }) : v(
      "div",
      "floatp",
      [node.title ? t("div", "fhead", node.title) : null, body],
      { attrs: { role: "dialog", "aria-modal": "true" }, on: { click: (e) => e.stopPropagation() }, after: focusIn }
    );
    return v("div", at ? "scrim menu" : "scrim center", [box], { key: node.k, on: { click: send(D, node.close, node.k) }, motion: scrimMotion(m, D) });
  }
  function anchorPanels(pops, D) {
    const was = D.anchors || {};
    D.anchors = {};
    pops.filter((p) => p.t === "panel").forEach((p) => {
      const fresh = D.opener && Date.now() - D.opener.at < 1e3;
      D.anchors[p.k] = p.k in was ? was[p.k] : fresh ? D.opener.rect : null;
      if (!(p.k in was)) D.opener = null;
    });
  }
  function drawNote(node, D) {
    const msg = v("div", "nmsg", [t("span", "", node.msg), ...node.extra.map((k) => draw(k, D))]);
    return v(
      "div",
      "note " + node.kind,
      [msg, v("div", "nacts", node.acts.map((k) => draw(k, D)))],
      { key: node.k, attrs: { "data-note": node.k, role: node.kind === "toast" ? "status" : "alert" } }
    );
  }
  function drawTip(node, D) {
    const kids2 = [
      node.rich ? t("div", "tsub", node.name) : null,
      t("div", "ttxt", node.text),
      node.doIt ? t("button", "tact", "Do it", { on: { click: (e) => {
        e.stopPropagation();
        D.send(node.doIt, node.k);
      } } }) : null
    ];
    return v("div", node.rich ? "tip rich" : "tip", kids2, { key: node.k, attrs: { role: "tooltip", "data-anchor": node.anchor }, after: placeTip });
  }
  function drawGuide(node, D) {
    const btns = node.buttons.map((b) => t("button", "tact", b.label, { key: b.k, on: { click: send(D, b.act, b.k) } }));
    const card = v(
      "div",
      "gcard",
      [
        t("div", "gtitle", node.title),
        t("div", "gtext", node.text),
        v("div", "gbtns", [...node.extra.map((k) => draw(k, D)), ...btns])
      ],
      { key: node.k, attrs: { role: "dialog", "data-lit": node.lit || "" }, after: placeGuide }
    );
    const spot = node.lit ? t("div", "spot", "", { key: node.k + "|spot", motion: { enter: D.spec("spot", false), exit: D.spec("spot", true) } }) : null;
    return [spot, card];
  }
  function jumpPills(D) {
    return D.follows.map((f2) => t(
      "button",
      f2.unseen ? "jump new" : "jump",
      f2.label,
      {
        key: "jump:" + f2.k,
        attrs: { "data-for": f2.k },
        props: { hidden: true },
        on: { click: send(D, f2.jump, f2.k) },
        after: (el) => placeJump(el, f2, D)
      }
    ));
  }
  function follows(node, acc = []) {
    if (!node || typeof node !== "object") return acc;
    if (Array.isArray(node)) node.forEach((x) => follows(x, acc));
    else {
      if (node.follow) acc.push({ k: node.k, ...node.follow });
      Object.values(node).forEach((x) => {
        if (typeof x === "object") follows(x, acc);
      });
    }
    return acc;
  }
  function drawFull(node, D) {
    const bar = v("div", "topbar", [v("div", "split", [
      v("div", "splitcell", [v(
        "button",
        "item iconbtn",
        [glyph(D, "\u2039")],
        { attrs: { title: "Back", "aria-label": "Back" }, on: { click: send(D, node.close, node.k) } }
      )]),
      v("div", "splitcell fill", [t("span", "txt ttl", node.title)])
    ])]);
    return v("div", "fullp", [bar, drawScreen({ k: node.k + "|scr", kids: [node.field] }, D)], { key: node.k, attrs: { role: "dialog", "aria-modal": "true" } });
  }
  function drawRoot(root, D) {
    D.follows = follows(root.screen);
    anchorPanels(root.pops, D);
    const pops = root.pops.map((p) => (p.t === "drawer" ? drawDrawer : drawPanel)(p, D));
    const guide = root.guide ? drawGuide(root.guide, D) : [];
    return [
      drawBar(root.top, D),
      ...root.banners.map((b) => drawNote(b, D)),
      drawScreen(root.screen, D),
      ...pops,
      root.full ? drawFull(root.full, D) : null,
      root.toast ? drawNote(root.toast, D) : null,
      root.tip ? drawTip(root.tip, D) : null,
      ...guide,
      ...jumpPills(D)
    ].filter(Boolean).map((vn) => withMotion(vn, root, D));
  }
  function withMotion(vn, root, D) {
    const node = [...root.banners, root.toast, root.tip, root.guide].find((n) => n && n.k === vn.key);
    if (node && node.motion && !vn.motion) vn.motion = { enter: D.spec(node.motion.enter, false), exit: D.spec(node.motion.exit, true) };
    return vn;
  }
  register({ bar: drawBar });

  // wrappers/js/dom/src/input.js
  function holdGesture(e, ms, fire) {
    const el = e.currentTarget;
    let done = false;
    const timer = setTimeout(() => {
      done = true;
      fire();
    }, ms);
    const stop = (ev) => {
      clearTimeout(timer);
      ["pointerup", "pointerleave", "pointercancel"].forEach((t2) => el.removeEventListener(t2, stop));
      if (done && ev.type === "pointerup") swallowClick(el);
    };
    ["pointerup", "pointerleave", "pointercancel"].forEach((t2) => el.addEventListener(t2, stop));
  }
  function dropTarget(x, y, group, row) {
    const el = row.getRootNode().elementFromPoint(x, y);
    const exh = el && el.closest(".exh");
    const exp = exh && exh.parentElement;
    const host = exp ? exp.matches("[data-mg]") ? exp : exp.querySelector("[data-mg]") : el && el.closest("[data-mg]");
    if (!host || host.dataset.mg !== group || row.contains(host)) return null;
    return host;
  }
  function dropAction(ev, row, listK, pos, mids) {
    const host = row.parentElement;
    const to = host.dataset.mg && dropTarget(ev.clientX, ev.clientY, host.dataset.mg, row);
    if (to && to !== host) {
      const rows = [...to.children].filter((r) => r.classList.contains("row"));
      const at = rows.filter((r) => {
        const b = r.getBoundingClientRect();
        return b.top + b.height / 2 < ev.clientY;
      }).length;
      return { t: "moveAcross", k: listK, pos, to: to.dataset.fk, at };
    }
    return { t: "move", k: listK, pos, to: mids.filter((m, i) => i !== pos && m < ev.clientY).length };
  }
  function startDrag(row, y0, listK, pos, send2) {
    const rows = [...row.parentElement.children].filter((x) => x.classList.contains("row"));
    const mids = rows.map((r) => r.getBoundingClientRect()).map((b) => b.top + b.height / 2);
    row.classList.add("dragging");
    row.style.pointerEvents = "none";
    const onMove = (ev) => {
      row.style.transform = `translateY(${ev.clientY - y0}px)`;
    };
    const onUp = (ev) => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      row.classList.remove("dragging");
      row.style.transform = row.style.pointerEvents = "";
      send2(dropAction(ev, row, listK, pos, mids));
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }
  function dragGesture(e, listK, pos, send2) {
    e.preventDefault();
    e.stopPropagation();
    startDrag(e.currentTarget.closest(".row"), e.clientY, listK, pos, send2);
  }
  var SLOP = 8;
  var SKIP = ".iconbtn, input, textarea, .handle, .mv";
  function liftGesture(e, ms, listK, lift, send2) {
    if (e.button > 0 || e.target.closest(SKIP)) return;
    const row = e.currentTarget, x0 = e.clientX, y0 = e.clientY;
    let armed = false;
    const off = () => ["pointermove", "pointerup", "pointercancel"].forEach((t2) => window.removeEventListener(t2, on[t2]));
    const quit = () => {
      clearTimeout(timer);
      off();
      row.classList.remove("lifted");
      window.removeEventListener("touchmove", hush);
    };
    const hush = (ev) => {
      if (armed) ev.preventDefault();
    };
    const on = {
      pointermove: (ev) => {
        const far = Math.hypot(ev.clientX - x0, ev.clientY - y0) > SLOP;
        if (!far) return;
        if (!armed) return quit();
        quit();
        startDrag(row, y0, listK, lift.pos, send2);
        row.style.transform = `translateY(${ev.clientY - y0}px)`;
      },
      pointerup: () => {
        const was = armed;
        quit();
        if (!was) return;
        swallowClick(row);
        if (lift.hold) send2({ ...lift.hold, from: lift.from });
      },
      pointercancel: quit
    };
    const timer = setTimeout(() => {
      armed = true;
      row.classList.add("lifted");
      if (navigator.vibrate) navigator.vibrate(10);
    }, ms);
    off();
    ["pointermove", "pointerup", "pointercancel"].forEach((t2) => window.addEventListener(t2, on[t2]));
    window.addEventListener("touchmove", hush, { passive: false });
  }
  function swallowClick(el) {
    const eat = (ev) => {
      ev.stopImmediatePropagation();
      ev.preventDefault();
      done();
    };
    const done = () => {
      clearTimeout(timer);
      el.removeEventListener("click", eat, { capture: true });
      window.removeEventListener("pointerdown", done, { capture: true });
    };
    const timer = setTimeout(done, 400);
    el.addEventListener("click", eat, { capture: true });
    window.addEventListener("pointerdown", done, { capture: true });
  }
  function keyCombo(e) {
    const k = e.key.toLowerCase();
    return [e.ctrlKey && "ctrl", e.altKey && "alt", e.shiftKey && "shift", k].filter(Boolean).join("+");
  }
  function cssFrame(f2, side) {
    const px = (x) => typeof x === "string" ? x : x + "px";
    const neg = (d) => parseFloat(d) === 0 ? d : "-" + d;
    const sl = f2.slide !== void 0 ? {
      s: `translateX(${neg(px(f2.slide))})`,
      e: `translateX(${px(f2.slide)})`,
      u: `translateY(${neg(px(f2.slide))})`,
      b: `translateY(${px(f2.slide)})`
    }[side || "b"] : "";
    const tr = [
      sl,
      f2.x !== void 0 && `translateX(${px(f2.x)})`,
      f2.y !== void 0 && `translateY(${px(f2.y)})`,
      f2.scale !== void 0 && `scale(${f2.scale})`,
      f2.turn !== void 0 && `rotate(${f2.turn}deg)`
    ].filter(Boolean);
    const out = { transform: tr.join(" ") || "none" };
    if (f2.fade !== void 0) out.opacity = f2.fade;
    return out;
  }
  var easing = (ease) => ease.samples ? `linear(${ease.samples.join(",")})` : `cubic-bezier(${ease.cubic.join(",")})`;
  function play(el, spec) {
    if (!el || !spec || !el.animate) return Promise.resolve();
    const opts = { duration: spec.time, easing: easing(spec.ease), fill: "both" };
    const target = spec.scrim ? el.firstElementChild : el;
    const anims = [target.animate([cssFrame(spec.from, spec.side), cssFrame(spec.to, spec.side)], opts)];
    if (spec.scrim) {
      const shown = getComputedStyle(el).backgroundColor;
      const fr = [{ backgroundColor: "rgba(0,0,0,0)" }, { backgroundColor: shown }];
      anims.push(el.animate(spec.closing ? fr.reverse() : fr, opts));
    }
    return Promise.all(anims.map((a) => a.finished.then(() => a.cancel(), () => null)));
  }

  // wrappers/js/dom/src/draw-parts.js
  var inputOn = (node, D) => ({ input: (e) => D.send({ ...node.change, value: e.target.value }, node.k) });
  function fitBox(f2) {
    f2.style.height = "auto";
    f2.style.height = f2.scrollHeight + "px";
  }
  function rangeInput(node, D) {
    const [min, max] = node.range || [0, 100];
    return {
      tag: "input",
      attrs: { type: "range", min, max, step: node.step || null, ...described(node) },
      props: { value: String(node.value), disabled: !!node.readOnly },
      on: {
        input: (e) => {
          e.target.previousSibling.textContent = e.target.value;
        },
        change: (e) => D.send({ ...node.change, value: +e.target.value }, node.k)
      }
    };
  }
  function plainField(node, D) {
    const range = node.input === "range";
    const input = range ? rangeInput(node, D) : {
      tag: "input",
      attrs: { type: node.input, ...described(node) },
      props: { value: String(node.value ?? ""), disabled: !!node.readOnly },
      on: inputOn(node, D)
    };
    const ticks = node.ticks ? v("div", "ticks", Array.from({ length: node.ticks }, () => t("i", "", ""))) : null;
    return v("label", "fld", [
      t("span", "lbl", node.label),
      range ? t("span", "sub2", node.value) : null,
      input,
      ticks,
      ...(node.subs || []).map((s) => draw(s, D)),
      helpSpan(node)
    ]);
  }
  function textBox(node, D) {
    const attrs = { placeholder: node.placeholder, "aria-label": node.label || node.placeholder, ...described(node) };
    const props = { value: String(node.value ?? ""), disabled: !!node.readOnly };
    if (node.variant === "search") {
      return v("label", "fld sbar", [glyph(D, "\u{1F50D}", "sico"), { tag: "input", attrs: { type: "text", ...attrs }, props, on: inputOn(node, D) }, helpSpan(node)]);
    }
    const style = node.fill ? {} : { "max-height": `calc(${node.maxLines} * 24px * var(--t) + 16px * var(--u))` };
    const on = inputOn(node, D);
    const input = (e) => {
      fitBox(e.target);
      on.input(e);
    };
    const area = { tag: "textarea", attrs: { rows: 1, ...attrs }, props, on: { ...on, input }, after: fitBox };
    const label = node.label ? t("span", "lbl", node.label) : null;
    const cls = "fld grow" + (node.fill ? " fillh" : "") + (node.form ? " form" : "");
    const big = node.full ? v("button", "item iconbtn fullbtn", [glyph(D, "\u2922")], {
      attrs: { title: "Full screen", "aria-label": "Full screen" },
      on: { click: (e) => {
        e.preventDefault();
        D.send(node.full, node.k);
      } }
    }) : null;
    return v("label", cls, [label, v("div", "boxscroll", [area], { style }), big, ...(node.subs || []).map((s) => draw(s, D)), helpSpan(node)]);
  }
  var drawField = (node, D) => dress(node.variant ? textBox(node, D) : plainField(node, D), node.look);
  function drawGroup(node, D) {
    const cap = node.cap && (node.icon ? v("div", "cap", [rowIcon(node.icon, D), t("span", "", node.cap)]) : t("div", "cap", node.cap));
    return dress(v("div", "grp", [cap || null, ...node.kids.map((k) => draw(k, D))]), node.look);
  }
  function expHead(node, D) {
    const lbl = node.iconOnly ? glyph(D, node.label, "lbl") : t("span", "lbl", node.label);
    const chev = node.tree ? glyph(D, node.open ? "\u2304" : "\u203A", "chev") : glyph(D, node.open ? "\u2303" : "\u2304", "chev");
    if (node.compact) return compactHead(node, D, lbl, chev);
    return v(
      "div",
      "item exh",
      [
        node.tree ? chev : null,
        rowIcon(node.icon, D),
        v("span", "main", [lbl]),
        v("span", "exhtools", node.tools.map((k) => draw(k, D)), { on: { click: (e) => e.stopPropagation() } }),
        node.tree ? null : chev
      ],
      {
        key: node.k + "|head",
        attrs: { role: "button", tabindex: 0, "aria-expanded": String(node.open) },
        on: { ...hooks(node, D), click: send(D, node.toggle, node.k) }
      }
    );
  }
  function compactHead(node, D, lbl, chev) {
    const head = v("div", "item exh compact", [lbl, chev], {
      key: node.k + "|head",
      attrs: { role: "button", tabindex: 0, "aria-expanded": String(node.open) },
      on: { ...hooks(node, D), click: send(D, node.toggle, node.k) }
    });
    const tools = node.tools.map((k) => draw(k, D));
    return v("div", "exhc", [dress(head, node.look), ...tools], { key: node.k + "|line" });
  }
  var drawExpand = (node, D) => v("div", node.tree ? "grp exp tree" : "grp exp", [expHead(node, D), ...node.kids.map((k) => draw(k, D))]);
  function drawSplit(node, D) {
    return v("div", "split", node.cells.map((c, i) => v(
      "div",
      c.fill ? "splitcell fill" : "splitcell",
      [draw(c.node, D)],
      { key: node.k + "#" + i, style: c.grow ? { flex: `${c.grow} 1 0` } : {} }
    )));
  }
  function selectBar(node, D) {
    const s = node.select;
    return v("div", s.selecting ? "selbar" : "selhead", [
      s.selecting ? t("span", "", s.count + " selected") : null,
      t("button", "", s.selecting ? "Done" : "Select", { on: { click: send(D, s.toggle, node.k) } })
    ], { key: node.k + "|sel" });
  }
  function moveControls(row, list, D) {
    const m = row.move;
    const last = list.rows.length - 1;
    const btn = (label, title, to, off) => v("button", "item iconbtn", [glyph(D, label)], {
      attrs: { title, "aria-label": title },
      props: { disabled: off },
      on: { click: () => D.send({ t: "move", k: list.k, pos: m.pos, to }, row.k) }
    });
    const handle = m.handle ? v("span", "handle", [glyph(D, "\u22EE\u22EE")], {
      attrs: { title: "Drag to move" },
      on: { pointerdown: (e) => D.drag(e, list.k, m.pos, row.k) }
    }) : null;
    if (!m.buttons) return handle;
    return v("div", "mv", [handle, btn("\u2191", "Move up", m.pos - 1, m.pos <= 0), btn("\u2193", "Move down", m.pos + 1, m.pos >= last)]);
  }
  function listRow2(row, list, D) {
    const check = row.check ? {
      tag: "input",
      cls: "chk",
      attrs: { type: "checkbox" },
      props: { checked: row.check.on },
      on: { change: send(D, row.check.change, row.k) }
    } : null;
    const lift = row.lift ? { pointerdown: (e) => D.lift(e, list.k, row.lift, row.k), contextmenu: (e) => e.preventDefault() } : void 0;
    const cls = (row.card ? "row card" : "row") + (row.lift ? " lift" : "");
    return v("div", cls, [
      check,
      v("div", "grp cell", row.kids.map((k) => draw(k, D))),
      row.move ? moveControls(row, list, D) : null
    ], {
      key: row.k,
      attrs: { "data-k": row.k },
      on: lift,
      motion: row.motion && { enter: D.spec(row.motion.enter, false), exit: D.spec(row.motion.exit, true) }
    });
  }
  function drawList(node, D) {
    const fk = { "data-fk": node.k, "data-n": node.rows.length };
    const mg = node.drop ? { "data-mg": node.drop, "data-fk": node.k } : {};
    const drawn = node.rows.map((r) => listRow2(r, node, D));
    const flow = node.flow ? [v("div", node.flow, drawn, { key: node.k + "|flow" })] : drawn;
    const rows = [node.select ? selectBar(node, D) : null, ...flow];
    if (node.head) {
      const exp = v("div", "grp exp", [expHead({ ...node.head, k: node.k }, D), ...rows], { key: node.k + "|exp", attrs: mg });
      return dress(v("div", "grp", [exp], { attrs: fk }), node.look);
    }
    const cap = node.capTools ? v("div", "caprow", [t("div", "cap", node.cap || ""), ...node.capTools.map((k) => draw(k, D))], { key: node.k + "|cap" }) : node.cap ? t("div", "cap", node.cap) : null;
    return dress(v("div", "grp", [cap, ...rows], { attrs: { ...fk, ...mg } }), node.look);
  }
  var stopThen = (f2) => (e) => {
    e.stopPropagation();
    if (f2) f2(e);
  };
  function tabItem(it, node, D) {
    const mark = it.mark ? it.mark.dot ? t("span", "dot", "") : t("span", "badge", it.mark.text) : null;
    const own = (it.parts || []).map((x) => {
      const vn2 = draw(x, D);
      vn2.on = { ...vn2.on, click: stopThen(vn2.on && vn2.on.click) };
      return vn2;
    });
    const tag = own.length ? "div" : "button";
    const vn = v(
      tag,
      node.variant === "chips" ? "chip" : "tab",
      [t("span", "tl", it.label), mark, ...own],
      { key: it.k, attrs: own.length ? { role: "tab", tabindex: 0 } : {}, on: { click: send(D, it.act, node.k) } }
    );
    if (it.on) vn.cls += " on";
    it.badges.forEach((b) => {
      if (b.kind === "status") vn.kids.unshift(t("span", "sdot " + b.state, ""));
      else vn.kids.push(t("span", b.kind === "count" ? "bdg big" : "bdg", b.count ?? ""));
    });
    return vn;
  }
  function drawTabs(node, D) {
    const end = (node.end || []).map((x) => draw(x, D));
    const bar = v(
      "div",
      node.variant === "chips" ? "chips" : "tabbar",
      [...node.items.map((it) => tabItem(it, node, D)), ...end],
      { key: node.k + "|bar", after: node.variant === "chips" ? null : fitTabs }
    );
    return v("div", "grp", [bar, ...node.body.map((k) => draw(k, D))]);
  }
  function drawDropdown(node, D) {
    const card = v(
      "button",
      "item dd" + (node.open ? " open" : ""),
      [v("span", "main", [
        t("span", "lbl", node.value),
        node.cap ? t("span", "sub2", node.cap) : null
      ]), glyph(D, "\u25BE", "chev")],
      { key: node.k + "|card", attrs: { "aria-haspopup": "listbox", "aria-expanded": String(node.open) }, on: { click: send(D, node.toggle, node.k) } }
    );
    const field = v("div", "ddw", [card, node.open ? ddMenu(node, D) : null], { key: node.k + "|w" });
    return v("div", "grp", [field, ...node.body.map((k) => draw(k, D))]);
  }
  function ddMenu(node, D) {
    const choices = node.choices.map((c) => v(
      "button",
      c.on ? "item on" : "item",
      [t("span", "main", c.label)],
      { key: c.k, attrs: { role: "option", "aria-selected": String(c.on) }, on: { click: send(D, c.act, node.k) } }
    ));
    const acts = node.actions.map((a) => draw(a, D));
    const menu = v(
      "div",
      "ddmenu",
      [...choices, acts.length ? t("hr", "divider", "") : null, ...acts],
      { key: node.k + "|menu", attrs: { role: "listbox" } }
    );
    return v("div", "ddlayer", [v("div", "ddscrim", [], { on: { click: send(D, node.close, node.k) } }), menu], { key: node.k + "|layer" });
  }
  function drawChips(node, D) {
    const chips = node.items.map((it) => dress(v(
      "button",
      it.on ? "chip on" : "chip",
      [t("span", "tl", it.label), it.drop ? glyph(D, "\u25BE", "chev") : null],
      { key: it.k, attrs: it.drop ? { "aria-haspopup": "menu" } : {}, on: { click: send(D, it.act, node.k) } }
    ), it.look));
    return v("div", "grp", [node.cap ? t("div", "cap", node.cap) : null, v("div", "chips", chips, { key: node.k + "|bar" })]);
  }
  function drawU(node, D) {
    if (!node.triggers.includes("hover")) return t("span", "ubind", "");
    return v("button", "iconbtn onhover", [glyph(D, node.label)], { attrs: { title: node.label }, on: { click: send(D, node.act, node.k) } });
  }
  register({
    gone: () => t("span", "gone", ""),
    field: drawField,
    group: drawGroup,
    expand: drawExpand,
    split: drawSplit,
    list: drawList,
    tabs: drawTabs,
    dropdown: drawDropdown,
    chips: drawChips,
    u: drawU
  });

  // wrappers/js/dom/src/mount.js
  function setVars(host, app, env, root) {
    Object.entries(app.roles).forEach(([k, pair]) => host.style.setProperty("--m-" + k, pair[env.dark ? 1 : 0]));
    host.style.setProperty("--u", app.sizing.u);
    host.style.setProperty("--t", app.sizing.t);
    host.style.setProperty("--dn", app.sizing.density + "px");
    host.classList.toggle("tipmode", !!root.tipMode);
    host.classList.toggle("seg", app.sizing.grouped);
  }
  function makeD(m) {
    return {
      ICONS,
      get msym() {
        return !!m.opts.msym;
      },
      get md() {
        return m.opts.md || null;
      },
      send: (a, from) => m.dispatch({ ...a, from: a.from || from }),
      spec: (name, closing2, side) => name ? playSpec(m.app.motion, name, closing2, side) : null,
      hold: (e, a, from) => {
        if (!m.last.root.tipMode) holdGesture(e, m.app.gestures.hold, () => m.dispatch({ ...a, from }));
      },
      drag: (e, k, pos, from) => {
        if (!m.last.root.tipMode) dragGesture(e, k, pos, (a) => m.dispatch({ ...a, from }));
      },
      lift: (e, k, lift, from) => {
        if (!m.last.root.tipMode) liftGesture(e, m.app.gestures.hold, k, lift, (a) => m.dispatch({ from, ...a }));
      }
    };
  }
  function runEffect(m, e) {
    if (e.type === "timer") setTimeout(() => m.dispatch(e.action), e.ms);
    else if (e.type === "scroll") m.later.push(() => scrollTo(m.host, e));
    else if (m.opts.onEffect) m.opts.onEffect(e);
    else if (e.type === "copy" && navigator.clipboard) navigator.clipboard.writeText(e.text).catch(() => null);
  }
  function onKey(m, e) {
    const at = e.composedPath && e.composedPath()[0] || e.target;
    if (at.closest && at.closest("textarea, input, [contenteditable], .CodeMirror")) return;
    const combo = keyCombo(e);
    const known = combo === "escape" || m.last.keys.some((k) => k.combo === combo);
    if (!known) return;
    e.preventDefault();
    m.dispatch({ t: "key", combo });
  }
  function createMount(host, opts, drawInto, clear) {
    const m = { host, opts, app: opts.app, store: opts.store, env: opts.env || {}, later: [], last: null };
    const D = makeD(m);
    m.draw = () => {
      m.last = view(m.app, m.store, m.env);
      setVars(host, m.app, m.env, m.last.root);
      drawInto(host, drawRoot(m.last.root, D), play);
      m.later.splice(0).forEach((f2) => f2());
      if (opts.onDraw) opts.onDraw(m.last);
    };
    m.dispatch = (a) => {
      const r = act(m.app, m.store, a, m.env);
      m.store = r.store;
      r.effects.forEach((e) => runEffect(m, e));
      if (opts.onStore) opts.onStore(m.store, a);
      m.draw();
    };
    const keys = (e) => onKey(m, e);
    document.addEventListener("keydown", keys);
    m.dispatch({ t: "init" });
    return api(m, keys, clear);
  }
  function api(m, keys, clear) {
    return {
      dispatch: m.dispatch,
      get store() {
        return m.store;
      },
      // The last view (its lists, keys, rows by key): what the app reads to map a move back.
      get last() {
        return m.last;
      },
      redraw: () => m.draw(),
      setOpts(o) {
        Object.assign(m.opts, o);
        m.draw();
      },
      // The app is working (or not): the busy bar on the top-most page; nothing else changes.
      busy(on) {
        m.env = { ...m.env, busy: !!on };
        m.draw();
      },
      // A new app, store or env (dark mode): drawn at once, lists settle to their end.
      update(next) {
        Object.assign(m, next);
        m.dispatch({ t: "init" });
      },
      unmount() {
        document.removeEventListener("keydown", keys);
        clear();
      }
    };
  }

  // wrappers/js/preact/src/to-preact.js
  var styleText = (s) => Object.entries(s).map(([k, x]) => `${k}:${x}`).join(";");
  function propsOf(vn, ctx) {
    const p = { key: vn.key, class: vn.cls || void 0, ...vn.attrs || {}, ...vn.props || {} };
    if (vn.style) p.style = styleText(vn.style);
    Object.entries(vn.on || {}).forEach(([type, f2]) => {
      p["on" + type] = f2;
    });
    if (vn.html != null) p.dangerouslySetInnerHTML = { __html: vn.html };
    p.ref = (el) => {
      if (el) ctx.seen(el, vn);
    };
    return p;
  }
  function toPreact(h, vn, ctx) {
    if (vn == null) return null;
    const kids2 = vn.html != null ? null : vn.text != null ? vn.text : (vn.kids || []).map((k) => toPreact(h, k, ctx));
    return h(vn.tag, propsOf(vn, ctx), kids2);
  }

  // wrappers/js/preact/src/mount.js
  var bornNow = (el, n, host) => !!el && el !== host && el._born === n;
  function makeCtx(n, host, play2) {
    const ctx = { n, after: [], fresh: n === 1, live: /* @__PURE__ */ new Map() };
    ctx.seen = (el, vn) => {
      if (el._born == null) el._born = n;
      const m = vn.motion || {};
      if (m.exit && vn.key != null) ctx.live.set(vn.key, { el, spec: m.exit });
      if (m.enter && el._born === n && !ctx.fresh) {
        ctx.after.push(() => {
          if (!bornNow(el.parentElement, n, host)) play2(el, m.enter);
        });
      }
      if (vn.after) ctx.after.push(() => vn.after(el));
    };
    return ctx;
  }
  function snapshot(live, host) {
    const base = host.getBoundingClientRect();
    const out = /* @__PURE__ */ new Map();
    live.forEach((x, k) => {
      if (!x.el.isConnected) return;
      const r = x.el.getBoundingClientRect();
      out.set(k, { ...x, box: { left: r.left - base.left, top: r.top - base.top, width: r.width, height: r.height } });
    });
    return out;
  }
  function ghost(x, host, play2) {
    const c = x.el.cloneNode(true);
    const b = x.box;
    Object.assign(c.style, {
      position: "absolute",
      left: b.left + "px",
      top: b.top + "px",
      width: b.width + "px",
      height: b.height + "px",
      margin: 0,
      pointerEvents: "none",
      zIndex: 3
    });
    host.appendChild(c);
    play2(c, x.spec).then(() => c.remove());
  }
  function preactInto(P) {
    let n = 0;
    let live = /* @__PURE__ */ new Map();
    return (host, kids2, play2) => {
      const before = snapshot(live, host);
      const ctx = makeCtx(++n, host, play2);
      P.render(P.h(P.Fragment, null, kids2.map((k) => toPreact(P.h, k, ctx))), host);
      before.forEach((x, k) => {
        if (!ctx.live.has(k) || !x.el.isConnected) ghost(x, host, play2);
      });
      live = ctx.live;
      ctx.after.forEach((f2) => f2());
    };
  }
  function mount(host, opts) {
    const P = opts.preact;
    return createMount(host, opts, preactInto(P), () => P.render(null, host));
  }

  // <stdin>
  globalThis.Iske = { ...js_exports, walk, mount, css: `/* The phone: system font (M3 uses the platform font). */
.phone,.phone *,.phone *::before,.phone *::after{box-sizing:border-box}
.phone{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
/* ---- the app preview (drawn by the playground) ---- */
.phone{font-size:calc(16px*var(--t));line-height:1.5;width:min(100%,360px);height:600px;margin:0 auto;border:2px solid var(--line);border-radius:26px;overflow:hidden;display:flex;flex-direction:column;position:relative;background:var(--m-surface);color:var(--m-on-surface)}
.topbar{padding:0 calc(4px*var(--u));min-height:calc((64px - var(--dn,0px))*var(--u));display:flex;align-items:center}
.topbar>*{flex:1}
.top{display:flex;align-items:center;gap:calc(6px*var(--u));padding:calc(8px*var(--u)) calc(10px*var(--u));border-bottom:calc(1px*var(--u)) solid var(--m-outline);font-size:calc(13px*var(--t));min-height:calc((44px - var(--dn,0px))*var(--u))}
.top b{flex:1;text-align:center;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.top button{border:0;background:none;color:var(--m-primary);font:inherit;min-width:calc(44px*var(--u));min-height:calc((40px - var(--dn,0px))*var(--u))}
.screen{flex:1;min-height:0;overflow:auto;padding:calc(8px*var(--u)) 0 calc(16px*var(--u));display:flex;flex-direction:column;gap:0}
.screen:has(>.grp:first-child>.tabbar:first-child){padding-top:0}
.screen .cap,.screen .txt,.screen .fld,.screen .chips,.screen .divider,.screen .item.btn,.screen .selbar,.screen .panel,.screen .split,.screen .selhead{margin-inline:calc(16px*var(--u));width:auto}
.screen .split .item{padding-inline:0}
.screen .item.btn{margin-block:max(calc(8px*var(--u)),calc((var(--tgt,48px) - 40px*var(--u))/2))}
.screen .chips{margin-block:calc(8px*var(--u))}
.grp{display:flex;flex-direction:column;gap:0;min-width:0}
.cap{font-size:calc(14px*var(--t));line-height:calc(20px*var(--t));font-weight:500;color:var(--m-primary);padding:calc(16px*var(--u)) 0 calc(4px*var(--u))}
.txt{padding:calc(2px*var(--u))}
.mdt p{margin:0 0 calc(8px*var(--u))}
.mdt>:last-child{margin-bottom:0}
.mdt h1,.mdt h2,.mdt h3,.mdt h4{margin:calc(12px*var(--u)) 0 calc(4px*var(--u));font-weight:500}
.mdt h1{font-size:calc(22px*var(--t));line-height:calc(28px*var(--t))}
.mdt h2{font-size:calc(16px*var(--t));line-height:calc(24px*var(--t))}
.mdt h3,.mdt h4{font-size:calc(14px*var(--t));line-height:calc(20px*var(--t))}
.mdt ul,.mdt ol{margin:0 0 calc(8px*var(--u));padding-left:calc(24px*var(--u))}
.mdt blockquote{margin:0 0 calc(8px*var(--u));padding-left:calc(12px*var(--u));border-left:calc(3px*var(--u)) solid var(--m-outline-variant);color:var(--m-on-surface-variant)}
.mdt code{font-family:ui-monospace,monospace;font-size:.9em;background:var(--m-surface-container-highest);border-radius:calc(4px*var(--u));padding:0 calc(4px*var(--u))}
.mdt pre{margin:0 0 calc(8px*var(--u));padding:calc(12px*var(--u));background:var(--m-surface-container-highest);border-radius:calc(8px*var(--u));overflow-x:auto}
.mdt pre code{padding:0;background:none}
.mdt a{color:var(--m-primary)}
/* Markdown blocks. Code: monospace, scrolls across, a bar with its language and Copy (a text
   button, M3 label large, primary). Tables: M3 data table look (header row 56 -> 48 here,
   rows 52 -> 40 here for text in a chat, outline-variant lines), scroll across in a box.
   Quotes, rules, task lists, strikethrough. */
.mdt .code{margin:0 0 calc(8px*var(--u));background:var(--m-surface-container-highest);border-radius:calc(8px*var(--u));overflow:hidden}
.mdt .code>pre{margin:0;border-radius:0;background:none;padding:calc(4px*var(--u)) calc(12px*var(--u)) calc(12px*var(--u));white-space:pre}
.mdt pre,.mdt code{font-family:ui-monospace,"Roboto Mono",Menlo,monospace}
.mdt .cbar{display:flex;align-items:center;justify-content:space-between;padding:0 0 0 calc(12px*var(--u));font-size:calc(12px*var(--t));color:var(--m-on-surface-variant)}
.mdt .ccopy{border:0;background:none;color:var(--m-primary);font:inherit;font-weight:500;font-size:calc(14px*var(--t));min-height:max(var(--tgt,48px),calc(40px*var(--u)));padding:0 calc(12px*var(--u));cursor:pointer}
.mdt .tblw{margin:0 0 calc(8px*var(--u));overflow-x:auto;border:calc(1px*var(--u)) solid var(--m-outline-variant);border-radius:calc(8px*var(--u))}
.mdt table{border-collapse:collapse;min-width:100%;font-size:calc(14px*var(--t))}
.mdt th,.mdt td{padding:calc(10px*var(--u)) calc(16px*var(--u));text-align:left;vertical-align:top;border-bottom:calc(1px*var(--u)) solid var(--m-outline-variant);white-space:nowrap}
.mdt td{white-space:normal;min-width:calc(96px*var(--u))}
.mdt th{font-weight:500;color:var(--m-on-surface-variant);background:var(--m-surface-container)}
.mdt tr:last-child td{border-bottom:0}
.mdt hr{border:0;border-top:calc(1px*var(--u)) solid var(--m-outline-variant);margin:calc(12px*var(--u)) 0}
.mdt del,.mdt s{color:var(--m-on-surface-variant)}
.mdt li:has(>input[type=checkbox]){list-style:none;margin-left:calc(-24px*var(--u))}
.mdt li>input[type=checkbox]{margin:0 calc(8px*var(--u)) 0 0;accent-color:var(--m-primary);vertical-align:middle}
.sub2{font-size:calc(14px*var(--t));line-height:calc(20px*var(--t));color:var(--m-on-surface-variant)}
.item{display:flex;align-items:center;gap:calc(16px*var(--u));padding:calc(max(2px, 10px - var(--dn,0px) / 2)*var(--u)) calc(16px*var(--u));border-radius:0;background:transparent;color:var(--m-on-surface);border:0;font:inherit;text-align:left;width:100%;min-height:max(var(--tgt,48px),calc((56px - var(--dn,0px))*var(--u)));position:relative;flex-shrink:0}
button.item{cursor:pointer}
/* Every control's touch target is at least 48x48 px at any UI scale (--tgt; M3 minimum target
   48 dp, Compose minimumInteractiveComponentSize), centred on it, whatever its drawn size; rows,
   icon buttons, chip rows and button margins reserve that space so targets don't overlap. */
.item::after{content:"";position:absolute;left:50%;top:50%;width:max(100%,var(--tgt,48px));height:max(100%,var(--tgt,48px));transform:translate(-50%,-50%)}
.item .main{flex:1;min-width:0;display:flex;flex-direction:column}
.item .lbl{letter-spacing:calc(.5px*var(--t))}
.sub2{letter-spacing:calc(.25px*var(--t))}
.item:has(.sub2){min-height:max(var(--tgt,48px),calc((72px - var(--dn,0px))*var(--u)))}
.item.btn{min-height:calc((40px - var(--dn,0px))*var(--u));border-radius:calc(20px*var(--u));padding:calc(8px*var(--u)) calc(24px*var(--u));background:var(--m-secondary-container);color:var(--m-on-secondary-container);justify-content:center;text-align:center;font-size:calc(14px*var(--t));font-weight:500;gap:calc(8px*var(--u))}
.item.btn .main{flex:0 1 auto}
.badge{background:var(--m-primary);color:var(--m-on-primary);border-radius:calc(8px*var(--u));font-size:calc(11px*var(--t));line-height:calc(16px*var(--t));font-weight:500;min-width:calc(16px*var(--u));height:calc(16px*var(--u));padding:0 calc(4px*var(--u));display:inline-flex;align-items:center;justify-content:center;flex:none}
.dot{width:calc(6px*var(--u));height:calc(6px*var(--u));border-radius:50%;background:var(--m-error);flex:none}
.item .chev{color:var(--m-on-surface-variant);font-size:calc(18px*var(--t))}
.ico{width:calc(24px*var(--u));height:calc(24px*var(--u));border-radius:calc(6px*var(--u));font-size:calc(11px*var(--t));background:var(--m-secondary-container);color:var(--m-on-secondary-container);display:flex;align-items:center;justify-content:center;font-weight:700;flex:none;overflow:hidden}
.help{display:none}
.tip.going{pointer-events:none}
.tip{position:absolute;z-index:6;min-width:calc(40px*var(--u));min-height:calc(24px*var(--u));max-width:calc(200px*var(--u));padding:calc(4px*var(--u)) calc(8px*var(--u));background:var(--m-inverse-surface);color:var(--m-inverse-on-surface);border-radius:calc(4px*var(--u));font-size:calc(12px*var(--t));line-height:calc(16px*var(--t));pointer-events:none;box-sizing:border-box}
.tip.rich{max-width:calc(320px*var(--u));padding:calc(12px*var(--u)) calc(16px*var(--u)) calc(8px*var(--u));background:var(--m-surface-container);color:var(--m-on-surface-variant);border-radius:calc(12px*var(--u));pointer-events:auto;box-shadow:0 1px 3px rgba(0,0,0,.3)}
.tip .tsub{font-size:calc(14px*var(--t));line-height:calc(20px*var(--t));font-weight:500;margin-bottom:calc(4px*var(--u))}
.tip.rich .ttxt{font-size:calc(14px*var(--t));line-height:calc(20px*var(--t))}
.spot{position:absolute;z-index:5;border-radius:calc(12px*var(--u));box-shadow:0 0 0 2px var(--m-primary),0 0 0 9999px rgba(0,0,0,.6);pointer-events:none}
.gcard{position:absolute;z-index:6;left:calc(16px*var(--u));right:calc(16px*var(--u));bottom:calc(16px*var(--u));padding:calc(12px*var(--u)) calc(16px*var(--u)) calc(8px*var(--u));background:var(--m-surface-container);color:var(--m-on-surface-variant);border-radius:calc(12px*var(--u));box-shadow:0 1px 3px rgba(0,0,0,.3)}
.gcard.top{top:calc(16px*var(--u));bottom:auto}
.gcard .gtitle{font-size:calc(14px*var(--t));line-height:calc(20px*var(--t));font-weight:500;color:var(--m-on-surface);margin-bottom:calc(4px*var(--u))}
.gcard .gtext{font-size:calc(14px*var(--t));line-height:calc(20px*var(--t))}
.gcard .gbtns{display:flex;flex-wrap:wrap;justify-content:flex-end;margin-top:calc(4px*var(--u))}
.gcard .gbtns>.item{background:none!important;width:auto;min-height:calc((40px - var(--dn,0px))*var(--u));margin:0;padding:0 calc(12px*var(--u));color:var(--m-primary);font-weight:500}
.gcard .gbtns>.item .chev{display:none}
.gcard .tact.tact{margin:0}
.tip .tact,.gcard .tact{background:none;border:0;color:var(--m-primary);font:500 calc(14px*var(--t))/calc(20px*var(--t)) inherit;padding:calc(10px*var(--u)) calc(12px*var(--u));margin:calc(4px*var(--u)) calc(-12px*var(--u)) 0;border-radius:999px;cursor:pointer}
.tipmode .item,.tipmode button{cursor:help}
.sw{position:relative;width:calc(52px*var(--u));height:calc(32px*var(--u));flex:none}
.sw input{position:absolute;inset:0;z-index:1;opacity:0;margin:0;width:100%;height:100%;cursor:pointer}
.sw i{position:absolute;inset:0;border-radius:calc(16px*var(--u));background:var(--m-surface-container-highest);border:calc(2px*var(--u)) solid var(--m-outline);transition:background .15s}
.sw i::after{content:"";position:absolute;top:calc(6px*var(--u));left:calc(6px*var(--u));width:calc(16px*var(--u));height:calc(16px*var(--u));border-radius:50%;background:var(--m-outline);transition:all .15s}
.sw input:checked+i{background:var(--m-toggle-on);border-color:var(--m-toggle-on)}
.sw input:checked+i::after{top:calc(2px*var(--u));left:calc(22px*var(--u));width:calc(24px*var(--u));height:calc(24px*var(--u));background:var(--m-on-primary)}
.sw input:disabled{cursor:default}.sw input:disabled+i{opacity:.55}
.rad{width:calc(20px*var(--u));height:calc(20px*var(--u));border-radius:50%;border:calc(2px*var(--u)) solid var(--m-outline);flex:none;display:flex;align-items:center;justify-content:center}
.rad.on{border-color:var(--m-primary)}.rad.on::after{content:"";width:calc(10px*var(--u));height:calc(10px*var(--u));border-radius:50%;background:var(--m-primary)}
.fld{display:flex;flex-direction:column;gap:calc(4px*var(--u));padding:calc(4px*var(--u)) calc(2px*var(--u))}
/* Text fields (and "fl" growing boxes): the M3 filled text field (FilledTextFieldTokens):
   SurfaceContainerHighest container, ExtraSmallTop corners (4), a 1 on-surface-variant active
   indicator, 2 primary when focused, at least 56 high; the label inside, BodySmall 12/16 in
   on-surface-variant (primary when focused); the text BodyLarge 16/24. */
.fld:not(.sbar):has(>input[type=text],>input[type=date]),.fld.grow.fill,.fld.grow.form{justify-content:center;gap:0;padding:calc(8px*var(--u)) calc(16px*var(--u)) 0;min-height:calc((56px - var(--dn,0px))*var(--u));box-sizing:border-box;background:var(--m-surface-container-highest);border-radius:calc(4px*var(--u)) calc(4px*var(--u)) 0 0;box-shadow:inset 0 calc(-1px*var(--u)) 0 var(--m-on-surface-variant)}
.fld:not(.sbar):has(>input[type=text],>input[type=date]):focus-within,.fld.grow.fill:focus-within,.fld.grow.form:focus-within{box-shadow:inset 0 calc(-2px*var(--u)) 0 var(--m-primary)}
.fld:not(.sbar):has(>input[type=text],>input[type=date])>.lbl,.fld.grow.fill>.lbl,.fld.grow.form>.lbl{font-size:calc(12px*var(--t));line-height:calc(16px*var(--t));color:var(--m-on-surface-variant)}
.fld:not(.sbar):has(>input[type=text],>input[type=date]):focus-within>.lbl,.fld.grow.fill:focus-within>.lbl,.fld.grow.form:focus-within>.lbl{color:var(--m-primary)}
.fld input[type=text],.fld input[type=date]{padding:0 0 calc(8px*var(--u));min-height:calc(24px*var(--t));border:0;border-radius:0;background:transparent;color:var(--m-on-surface);font:inherit;font-size:calc(16px*var(--t));line-height:calc(24px*var(--t));outline:none}
.fld input[type=range]{width:100%;min-height:calc(32px*var(--u));accent-color:var(--m-primary)}
/* Move arrows: M3 standard icon buttons, 48 touch target, on-surface-variant; dim (38%) at the ends. */
.mv{display:flex;align-items:center;flex:none}
.mv .item.iconbtn{color:var(--m-on-surface-variant);font-size:calc(24px*var(--u))}
/* Off (M3 disabled, "-- of"; also the move arrows at the ends): content 38% (the container stays, as M3 list items),
   no state layer, same size. */
.off,.item:disabled{cursor:default}
.off>*,.item:disabled>*{opacity:.38}
:is(.off,.item:disabled):active::before{opacity:0}
.drag{cursor:grab;color:var(--m-on-surface-variant);padding:0 calc(2px*var(--u));font-size:calc(16px*var(--t));flex:none}
.over{outline:calc(2px*var(--u)) solid var(--m-primary)}
.chk{width:calc(22px*var(--u));height:calc(22px*var(--u));flex:none;accent-color:var(--m-primary)}
.selbar{display:flex;justify-content:space-between;align-items:center;font-size:calc(12px*var(--t));padding:calc(6px*var(--u)) calc(10px*var(--u));border-radius:calc(10px*var(--u));background:var(--m-secondary-container);color:var(--m-on-secondary-container)}
.selbar button{border:0;background:none;color:inherit;font:inherit;text-decoration:underline;min-height:calc(32px*var(--u))}
.panel{border-radius:calc(14px*var(--u));border:calc(1px*var(--u)) solid var(--m-outline);overflow:hidden}
.panel>button{display:flex;justify-content:space-between;align-items:center;width:100%;padding:calc(10px*var(--u)) calc(12px*var(--u));border:0;background:var(--m-surface-container);color:var(--m-on-surface);font:inherit;font-weight:500;min-height:calc((44px - var(--dn,0px))*var(--u))}
.panel>div{padding:calc(8px*var(--u));display:flex;flex-direction:column;gap:calc(8px*var(--u))}
.scrim{position:absolute;inset:0;z-index:2;background:rgba(0,0,0,.32);display:flex;align-items:flex-end}
.scrim.side{align-items:stretch}
.drawer{width:min(calc(360px*var(--u)),calc(100% - 56px*var(--u)));background:var(--m-surface-container-low);color:var(--m-on-surface);border-radius:0 calc(16px*var(--u)) calc(16px*var(--u)) 0;display:flex;flex-direction:column;overflow:hidden}
@keyframes slidein{from{transform:translateX(-100%)}}
.sheet{background:var(--m-surface);color:var(--m-on-surface);width:100%;max-height:80%;overflow:auto;border-radius:calc(22px*var(--u)) calc(22px*var(--u)) 0 0;padding:calc(12px*var(--u)) calc(14px*var(--u)) calc(16px*var(--u));display:flex;flex-direction:column;gap:calc(8px*var(--u))}
.sheet .hd{display:flex;justify-content:space-between;align-items:center;font-weight:600}
.sheet .hd button{border:0;background:none;color:var(--m-primary);font:inherit;min-height:calc((40px - var(--dn,0px))*var(--u))}
.row{display:flex;align-items:center;gap:calc(6px*var(--u))}
.split{display:flex;gap:calc(8px*var(--u));align-items:stretch}
.split{align-items:center}
.splitcell{flex:0 0 auto;min-width:0;display:flex;flex-direction:column;justify-content:center}
.splitcell.fill{flex:1 1 0}
.splitcell>.item{width:auto}
.sdot{width:calc(8px*var(--u));height:calc(8px*var(--u));border-radius:50%;flex:none;margin-inline-end:calc(6px*var(--u));background:var(--m-ok)}
.sdot.busy{background:var(--m-primary);animation:sdpulse 1.4s ease-in-out infinite}.sdot.off{background:var(--m-warn)}.sdot.idle{background:var(--m-outline)}.sdot.none{background:var(--m-error)}
.txt>.sdot{display:inline-block;vertical-align:middle}
@keyframes sdpulse{50%{opacity:.35}}
.bdg{position:absolute;top:calc(8px*var(--u));right:calc(8px*var(--u));min-width:calc(6px*var(--u));height:calc(6px*var(--u));border-radius:999px;background:var(--m-error);pointer-events:none}
.bdg.big{height:calc(16px*var(--u));min-width:calc(16px*var(--u));padding:0 calc(4px*var(--u));box-sizing:border-box;color:var(--m-on-error);font-size:calc(11px*var(--t));line-height:calc(16px*var(--t));font-weight:500;text-align:center;top:calc(2px*var(--u));right:calc(2px*var(--u))}
.chip>.bdg{top:calc(-2px*var(--u));right:calc(-2px*var(--u));box-shadow:0 0 0 calc(2px*var(--u)) var(--m-surface)}
.chip{display:inline-flex;align-items:center}
.tuck{max-height:calc(var(--tk)*24px*var(--t) + 24px*var(--u));overflow:hidden;-webkit-mask-image:linear-gradient(#000 55%,transparent);mask-image:linear-gradient(#000 55%,transparent)}
.tuckwrap{display:flex;flex-direction:column;align-items:flex-start;min-width:0}
.tuckwrap:has(>.bubble){align-self:stretch;align-items:flex-end}
.plain .grp:has(>.tuckwrap>.bubble)>.cap:not(:has(>.ico)){display:none}
.plain .grp:has(>.tuckwrap>.bubble)>.split{align-self:flex-end}
.tucktog{display:flex;align-items:center;gap:calc(4px*var(--u));border:0;background:none;color:var(--m-on-surface-variant);font:inherit;font-size:calc(13px*var(--t));min-height:max(var(--tgt,48px),calc(32px*var(--u)));padding:0 calc(4px*var(--u));cursor:pointer}
.tucktog .chev{font-size:calc(18px*var(--t))}
.jump{position:absolute;left:50%;transform:translateX(-50%);z-index:1;border:0;border-radius:999px;min-height:calc(40px*var(--u));padding:0 calc(16px*var(--u));background:var(--m-surface-container-high);color:var(--m-on-surface);font:inherit;font-size:calc(14px*var(--t));font-weight:500;box-shadow:0 1px 3px rgba(0,0,0,.3),0 4px 8px 3px rgba(0,0,0,.15);cursor:pointer}
.jump[hidden]{display:none}
.jump.new{background:var(--m-primary);color:var(--m-on-primary)}
.drawer .botbar{border-top:calc(1px*var(--u)) solid var(--m-outline-variant)}
span.txt:not(.mdt){white-space:pre-line}
.ring{position:relative}.ring::after{content:"";position:absolute;left:50%;top:50%;width:calc(34px*var(--u));height:calc(34px*var(--u));transform:translate(-50%,-50%);border-radius:50%;border:calc(1.5px*var(--u)) solid var(--ring);pointer-events:none;box-sizing:border-box}
.item.iconbtn{width:max(var(--tgt,48px),calc(48px*var(--u)));height:max(var(--tgt,48px),calc(48px*var(--u)));min-height:max(var(--tgt,48px),calc((48px - var(--dn,0px))*var(--u)));padding:0;justify-content:center;border-radius:50%;background:transparent;font-size:calc(24px*var(--u));line-height:1}
.item.iconbtn::before{content:"";position:absolute;left:50%;top:50%;width:var(--iv,calc(40px*var(--u)));height:var(--iv,calc(40px*var(--u)));transform:translate(-50%,-50%);border-radius:50%}
.item.iconbtn:active::before{background:var(--m-on-surface);opacity:.1}
.item.iconbtn .main{flex:none;text-align:center}
.topbar .split{gap:0}
.topbar.center{position:relative}
.topbar.center .splitcell.fill{position:absolute;top:0;bottom:0;text-align:center;pointer-events:none}
.topbar.center .splitcell.fill>.txt{padding:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.topbar.center .splitcell.fill+.splitcell{margin-left:auto}
.aligned .main{text-align:inherit}
.topbar .splitcell:first-child>.txt{padding:0 0 0 calc(12px*var(--u))}
.topbar .splitcell:not(:first-child) .iconbtn{color:var(--m-on-surface-variant)}
.msym{font-family:'Material Symbols Outlined';font-weight:normal;font-style:normal;font-size:calc(24px*var(--u));line-height:1;letter-spacing:normal;text-transform:none;white-space:nowrap;direction:ltr;font-feature-settings:'liga';-webkit-font-smoothing:antialiased;display:inline-block;overflow:hidden}
.handle .msym,.chev.msym{color:var(--m-on-surface-variant)}
.tabbar{display:flex;border-bottom:calc(1px*var(--u)) solid var(--m-outline-variant);margin:0 0 calc(8px*var(--u))}
.tab{flex:1;background:none;border:0;color:var(--m-on-surface-variant);font:inherit;font-size:calc(14px*var(--t));line-height:calc(20px*var(--t));letter-spacing:.calc(1px*var(--t));font-weight:500;min-height:calc((48px - var(--dn,0px))*var(--u));padding:0 calc(16px*var(--u));display:flex;gap:calc(4px*var(--u));align-items:center;justify-content:center;position:relative}
.tab.on{color:var(--m-primary)}
.tabbar.scroll{overflow-x:auto;scrollbar-width:none;padding-left:calc(52px*var(--u))}
.tabbar.scroll::-webkit-scrollbar{display:none}
.tabbar>.item.iconbtn{flex:0 0 auto;width:auto;align-self:center}
.tabbar .item.iconbtn{background:none!important;box-shadow:none}
.tab .iconbtn{min-height:0;min-width:0;width:calc(24px*var(--u));height:calc(24px*var(--u));padding:0;margin-left:calc(4px*var(--u));color:var(--m-on-surface-variant)}
.tab .iconbtn .msym{font-size:calc(18px*var(--u))}
.tabbar.scroll>.item.iconbtn{position:sticky;right:0;padding:0 calc(8px*var(--u));background:var(--m-surface)!important}
.tabbar.scroll .tab{flex:0 0 auto;min-width:calc(90px*var(--u));white-space:nowrap}
.gone{display:none}
.item.hl{background:var(--m-secondary-container);color:var(--m-on-secondary-container);border-radius:calc(28px*var(--u))}
.item.hl .sub2{color:inherit;opacity:.8}
.ticks{display:flex;justify-content:space-between;padding:0 calc(8px*var(--u));margin-top:calc(-6px*var(--u))}
.ticks i{width:calc(4px*var(--u));height:calc(4px*var(--u));border-radius:50%;background:var(--m-on-surface-variant);opacity:.6}
.tab .tl{position:relative}
.tab.on .tl::after{content:"";position:absolute;bottom:calc(-14px*var(--u));left:0;right:0;height:calc(3px*var(--u));border-radius:calc(3px*var(--u)) calc(3px*var(--u)) 0 0;background:var(--m-primary)}
.inkset .sub2{color:inherit}
.chips{display:flex;flex-wrap:wrap;gap:calc(8px*var(--u));margin:0 0 calc(4px*var(--u))}
.chip{background:none;border:calc(1px*var(--u)) solid var(--m-outline-variant);border-radius:calc(8px*var(--u));color:var(--m-on-surface-variant);letter-spacing:.calc(1px*var(--t));font:inherit;font-size:calc(14px*var(--t));font-weight:500;height:calc(32px*var(--u));padding:0 calc(16px*var(--u));position:relative}
.chip::before{content:"";position:absolute;left:50%;top:50%;width:max(calc(100% + 2px*var(--u)),var(--tgt,48px));height:max(calc(100% + 18px*var(--u)),calc(var(--tgt,48px) + 2px));transform:translate(-50%,-50%)}
.chip.on{background:var(--m-secondary-container);border-color:transparent;color:var(--m-on-secondary-container);padding-left:calc(8px*var(--u))}
.chip.on::after{content:"\u2713"}
.chip.on{display:inline-flex;align-items:center;gap:calc(8px*var(--u));flex-direction:row-reverse}
.dd .chev{transition:transform .15s}
.dd.open .chev{transform:rotate(180deg)}
/* The open dropdown's menu (M3 exposed dropdown menu, MenuTokens): as wide as its field,
   under it, surface-container, corner 4, elevation 2 shadow, 8 top and bottom, items 48
   high with 12 at the sides; the picked one on secondary-container. */
.ddw{position:relative;display:flex;flex-direction:column}
.ddscrim{position:fixed;inset:0;z-index:20}
.ddmenu{position:absolute;left:0;right:0;top:100%;z-index:21;margin-top:calc(2px*var(--u));background:var(--m-surface-container);border-radius:calc(4px*var(--u));padding:calc(8px*var(--u)) 0;max-height:calc(320px*var(--u));overflow-y:auto;box-shadow:0 1px 2px rgba(0,0,0,.3),0 2px 6px 2px rgba(0,0,0,.15)}
.screen .ddmenu .item,.seg>.screen .ddmenu .item:not(.btn):not(.exh){margin:0;width:100%;background:transparent;border-radius:0;padding:0 calc(12px*var(--u));min-height:max(var(--tgt,48px),calc(48px*var(--u)));font-size:calc(14px*var(--t));font-weight:500;color:var(--m-on-surface)}
.screen .ddmenu .item.on,.seg>.screen .ddmenu .item.on:not(.btn):not(.exh){background:var(--m-secondary-container);color:var(--m-on-secondary-container)}
.ddmenu .divider,.seg>.screen .ddmenu .divider{margin:calc(8px*var(--u)) 0;border-color:var(--m-outline-variant)}
.divider{border:0;border-top:calc(1px*var(--u)) solid var(--m-outline-variant);margin:calc(8px*var(--u)) 0;width:100%}
.row.card{background:transparent;border-radius:0;padding:0 calc(4px*var(--u)) 0 0}
.screen .row .split,.screen .panel .split{margin-inline:0}
.screen .split .item.btn{margin:max(0px,calc((var(--tgt,48px) - 40px*var(--u))/2)) 0;width:100%;padding-inline:calc(24px*var(--u))}
.screen .row .split .item{padding-inline:calc(16px*var(--u)) 0}
.screen .split{padding-block:calc(4px*var(--u))}
.handle{touch-action:none;cursor:grab;color:var(--m-on-surface-variant);font-size:calc(18px*var(--t));letter-spacing:calc(-3px*var(--t));padding:calc(12px*var(--u)) calc(8px*var(--u));flex:none;user-select:none;-webkit-user-select:none}
/* Hold to drag: a lifted row looks dragged at once (M3 dragged state, elevation); no text
   selection or long-press menu on rows that drag. */
.row.lift{user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
.row.lifted,.row.dragging{position:relative;z-index:2;box-shadow:0 calc(8px*var(--u)) calc(20px*var(--u)) rgba(0,0,0,.3);transition:none}
.selhead{display:flex;justify-content:flex-end;margin-bottom:calc(-6px*var(--u))}
.selhead button,.selbar button{border:0;background:none;color:inherit;font:inherit;font-size:calc(13px*var(--t));min-height:calc(36px*var(--u));padding:0 calc(4px*var(--u))}
.selhead button{color:var(--m-primary)}
/* A row's text keeps at least 160 (scaled); past that its trailing move controls wrap under it,
   end-aligned, instead of squeezing the label (large UI scale, WCAG 1.4.10 Reflow). */
.cell{flex:1 1 calc(160px*var(--u));min-width:0}
.row:has(>.mv){flex-wrap:wrap}
.row>.mv{margin-inline-start:auto}
.ico.sym{background:none;border-radius:0;color:var(--m-on-surface-variant);font-size:calc(24px*var(--u));font-weight:normal}
.ico.img{width:100%;height:calc(80px*var(--u))}
/* Pictures (i@DATA with a picture's address): M3 avatar, round. 40 as a list item's leading
   element (ListTokens LeadingAvatarSize 40), 24 on a caption or an expandable header, 24 in an icon button. The letter sits under it for a failed load.
   An I line with a picture: the style's width, M3 large shape (28). */
.ico.pic{position:relative;width:calc(40px*var(--u));height:calc(40px*var(--u));border-radius:50%;padding:0}
.ico.pic>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:inherit}
.ico.pic>.pl{font-size:calc(14px*var(--t))}
.cap:has(>.ico),.exh .main:has(.ico){display:flex;align-items:center;gap:calc(8px*var(--u))}
.cap>.ico.pic,.exh>.ico.pic{width:calc(24px*var(--u));height:calc(24px*var(--u))}
/* A letter in a caption is the same round avatar as a picture there (its stand-in). */
.cap>.ico:not(.sym):not(.pic){width:calc(24px*var(--u));height:calc(24px*var(--u));border-radius:50%}
.ico.pic.small{width:calc(24px*var(--u));height:calc(24px*var(--u))}
.ico.img.pic{width:calc(100% - 32px*var(--u));margin-inline:calc(16px*var(--u));height:auto;aspect-ratio:1;border-radius:calc(28px*var(--u));background:var(--m-surface-container-high)}
.warn{font-size:calc(12px*var(--t));color:var(--m-error);padding:calc(2px*var(--u))}
/* M3 segmented list (ListTokens: gap 2, outer CornerLarge 16, inner CornerExtraSmall 4; sample fill surfaceContainer). Main screen only. */
.seg>.screen :is(.item:not(.btn):where(:not(.exh)),.row){margin-inline:calc(16px*var(--u));width:auto;background:var(--m-surface-container);border-radius:calc(4px*var(--u))}
.seg>.screen :is(.item:not(.btn):where(:not(.exh)),.row)+:is(.item:not(.btn):where(:not(.exh)),.row){margin-top:calc(2px*var(--u))}
.seg>.screen :is(.item:not(.btn):where(:not(.exh)),.row):not(:is(.item:not(.btn):where(:not(.exh)),.row)+*){border-top-left-radius:calc(16px*var(--u));border-top-right-radius:calc(16px*var(--u))}
.seg>.screen :is(.item:not(.btn):where(:not(.exh)),.row):not(:has(+:is(.item:not(.btn):where(:not(.exh)),.row))){border-bottom-left-radius:calc(16px*var(--u));border-bottom-right-radius:calc(16px*var(--u))}
.seg>.screen :is(.row,.panel,.split) .item{margin:0;background:transparent;border-radius:0}
.seg>.screen .item.hl,.seg>.screen .row.dragging{border-radius:calc(16px*var(--u))}
.seg>.screen .divider{border-color:transparent}
/* An expandable's header is an M3 list subheader in every context, never an item block
   (no container; the 48 target and the chevron stay). The open dropdown menu sits under its field. */
.screen .item.exh:not(.compact),.seg>.screen .item.exh{background:transparent;border-radius:0}
.screen .ddw>.ddlayer>.ddmenu{left:calc(16px*var(--u));right:calc(16px*var(--u))}
.seg>.screen .ddw>.ddlayer>.ddmenu{left:calc(16px*var(--u));right:calc(16px*var(--u))}
/* Icon buttons keep their 48 square on the main screen too (the segmented-list rule above widths items to auto). */
.seg>.screen .item.iconbtn{width:max(var(--tgt,48px),calc(48px*var(--u)));background:transparent;flex:none}
/* Drawer content, M3 NavigationDrawerTokens: items 56 high, full round, 12 from the sides,
   inside 16 start / 24 end, 12 gaps, LabelLarge; active = secondary-container; headline TitleSmall. */
.drawer .screen .item:not(.btn):not(.iconbtn){margin-inline:calc(12px*var(--u));width:auto;border-radius:calc(28px*var(--u));min-height:max(var(--tgt,48px),calc((56px - var(--dn,0px))*var(--u)));padding:calc(8px*var(--u)) calc(24px*var(--u)) calc(8px*var(--u)) calc(16px*var(--u));gap:calc(12px*var(--u));font-size:calc(14px*var(--t));line-height:calc(20px*var(--t));font-weight:500}
.drawer .screen .row{margin-inline:calc(12px*var(--u));border-radius:calc(28px*var(--u));align-items:flex-start}
.drawer .screen .row>.handle{align-self:flex-start;min-height:calc((56px - var(--dn,0px))*var(--u));display:flex;align-items:center}
.drawer .screen .row .item:not(.btn){margin-inline:0}
.drawer .screen .row .row{margin-inline:0}
.drawer .screen .item:not(.exh) .chev{display:none}

.drawer .screen .row:has(>.cell>.item.hl:not(.exh),>.cell>.grp>.item.hl:not(.exh)){background:var(--m-secondary-container);color:var(--m-on-secondary-container)}
.drawer .screen .row .item.hl{background:transparent}
/* A picked folder: its header alone is marked (ht on an e header), not its open rows. */
.drawer .screen .row .exp>.item.exh.hl{background:var(--m-secondary-container);color:var(--m-on-secondary-container);border-radius:calc(28px*var(--u))}
/* A row's trailing control (an "ae" icon button under it): above the row's own target. */
.item .rtool{position:relative;z-index:1;flex:none;margin-inline-end:calc(-12px*var(--u))}
.item .rtool .iconbtn{color:var(--m-on-surface-variant)}
.drawer .screen .item .sub2{font-weight:400}
.drawer .screen .row:has(>.cell .exp){position:relative}
.drawer .screen .row:has(>.cell .exp)>.handle{position:absolute;top:0;right:0}
.drawer .screen .row:has(>.handle):has(>.cell .exp) .exh{padding-right:calc(48px*var(--u))}
.fld.sbar{flex-direction:row;align-items:center;gap:calc(16px*var(--u));min-height:calc((56px - var(--dn,0px))*var(--u));padding:0 calc(16px*var(--u));border-radius:calc(28px*var(--u));background:var(--m-surface-container-high);margin-block:calc(8px*var(--u))}
.fld.sbar .sico{color:var(--m-on-surface)}
.fld.sbar input[type=text]{flex:1;min-width:0;min-height:calc((56px - var(--dn,0px))*var(--u));border:0;padding:0;background:transparent;color:var(--m-on-surface);font-size:calc(16px*var(--t));line-height:calc(24px*var(--t));outline:none}
.fld.sbar input::placeholder{color:var(--m-on-surface-variant)}
.drawer .screen .fld.sbar{margin-inline:calc(12px*var(--u))}
.scrim.side.de{justify-content:flex-end}
.scrim.side.db,.scrim.side.du{flex-direction:column;justify-content:flex-end}
.scrim.side.du{justify-content:flex-start}
.scrim.side.de .drawer{border-radius:calc(16px*var(--u)) 0 0 calc(16px*var(--u))}
.scrim.side.db .drawer,.scrim.side.du .drawer{width:100%;max-height:calc(100% - 56px*var(--u))}
/* A bottom drawer is an M3 bottom sheet: ExtraLargeTop corners (28), at most 640 wide
   (SheetMaxWidth), a 32x4 drag handle in on-surface-variant with 22 above and below
   (SheetBottomTokens, SheetDefaults.DragHandle). */
.scrim.side.db{align-items:center}
.scrim.side.db .drawer{border-radius:calc(28px*var(--u)) calc(28px*var(--u)) 0 0;max-width:calc(640px*var(--u))}
.scrim.side.db .drawer:not(.full)::before{content:"";flex:none;width:calc(32px*var(--u));height:calc(4px*var(--u));border-radius:calc(2px*var(--u));background:var(--m-on-surface-variant);margin:calc(22px*var(--u)) auto}
.scrim.side.du .drawer{border-radius:0 0 calc(16px*var(--u)) calc(16px*var(--u))}
.scrim.side .drawer.full{width:100%;max-height:none;height:100%;border-radius:0}
@keyframes slidein-e{from{transform:translateX(100%)}}
@keyframes slidein-b{from{transform:translateY(100%)}}
@keyframes slidein-u{from{transform:translateY(-100%)}}
/* chat looks (TRY) */
:is(.seg,.phone)>.screen .plain :is(.item:not(.btn),.row){margin-inline:0;background:transparent;border-radius:0}
:is(.seg,.phone)>.screen .plain :is(.item:not(.btn),.row)+:is(.item:not(.btn),.row){margin-top:calc(16px*var(--u))}
/* ...and so do the top-level groups inside one item (a turn drawn as one item: your message, then the reply). */
:is(.seg,.phone)>.screen .plain .row>.cell>.grp+.grp{margin-top:calc(16px*var(--u))}
.plain{padding-inline:calc(16px*var(--u))}
.screen .plain :is(.cap,.txt,.split,.fld,.chips,.item.btn){margin-inline:0}
.plain .cap{padding:0 0 calc(4px*var(--u));font-size:calc(12px*var(--t));line-height:calc(16px*var(--t));color:var(--m-on-surface-variant)}
.plain .grp:has(>.bubble)>.cap:not(:has(>.ico)){display:none}
/* A bubble's caption shows when it has a picture or letter (your persona): at the end,
   over the bubble, as the reply's caption is at the start. */
.plain .grp:is(:has(>.bubble),:has(>.tuckwrap>.bubble))>.cap:has(>.ico){align-self:flex-end;flex-direction:row-reverse}
.plain .txt:not(.bubble){padding:0}
.plain .item:not(.iconbtn){width:auto;min-height:max(var(--tgt,48px),calc(48px*var(--u)));padding:0 calc(12px*var(--u));border-radius:999px;font-size:calc(14px*var(--t));font-weight:500;color:var(--m-primary)}
.plain .item.iconbtn{--iv:calc(32px*var(--u));width:max(var(--tgt,48px),calc(40px*var(--u)));height:max(var(--tgt,48px),calc(40px*var(--u)));font-size:calc(20px*var(--u));color:var(--m-on-surface-variant)}
.plain .split{gap:0}
.plain .item.exh{padding-inline:0;font-size:calc(14px*var(--t));min-height:max(var(--tgt,48px),calc((32px - var(--dn,0px))*var(--u)));color:var(--m-on-surface-variant);font-weight:400}
.plain .exh .chev{font-size:calc(20px*var(--u))}
/* A bubble: one corner all round, no tail (as ChatGPT, Claude, Gemini and Le Chat);
   CornerLargeIncreased 20. */
.bubble{align-self:flex-end;max-width:80%;padding:calc(12px*var(--u)) calc(16px*var(--u));background:var(--m-surface-container-high);border-radius:calc(20px*var(--u))}
.plain .grp:has(>.bubble)>.split{align-self:flex-end}
.grp.fill{margin:calc(8px*var(--u));padding:calc(8px*var(--u)) calc(8px*var(--u)) calc(4px*var(--u)) calc(16px*var(--u));background:var(--m-surface-container-high);border-radius:calc(34px*var(--u));gap:calc(4px*var(--u))}
.grp.fill>.cap{display:none}
.screen .grp.fill :is(.fld,.split){margin-inline:0}
/* A filled bar stuck to the bottom floats, as M3's floating toolbar: 16 from the screen's sides
   and bottom (FloatingToolbarTokens HorizontalContainerExternalSpace, Space200), with the screen's
   colour around it so text scrolling under it doesn't show at its edges. */
.botbar>.grp.fill{margin:calc(8px*var(--u)) calc(16px*var(--u)) calc(16px*var(--u))}
.grp.fill .split>.splitcell:first-child{margin-right:auto}
.grp.fill .fld input[type=text],.grp.fill .fld input[type=date]{background:transparent;border:0;outline:none}
.grp.fill .fld:not(.sbar):has(>input[type=text],>input[type=date]){background:transparent;box-shadow:none;padding:0;border-radius:0}
.txt.tap{cursor:pointer}
.topbar>.split{flex:1 1 auto;min-width:0}
.topbar .splitcell:has(.chips){flex:0 1 auto;min-width:0}
.topbar .chips{flex-wrap:nowrap;min-width:0}
.topbar .splitcell.fill{min-width:calc(48px*var(--u))}
.topbar .chip{min-width:0;max-width:100%}
.topbar .chip .tl{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.topbar .txt{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600}
.topbar .item .lbl{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fld.grow{padding:0}
.fld.grow .boxscroll{overflow-y:auto;overscroll-behavior:contain}
.fld.grow textarea{display:block;width:100%;resize:none;border:0;outline:none;background:transparent;color:var(--m-on-surface);font:inherit;font-size:calc(16px*var(--t));line-height:calc(24px*var(--t));padding:calc(8px*var(--u)) 0;overflow:hidden;field-sizing:content}
.fld.grow textarea::placeholder{color:var(--m-on-surface-variant)}
.exp>.exh~*{margin-left:calc(16px*var(--u))}
.exhtools{display:flex;align-items:center;flex:none;position:relative;z-index:1}
.exhtools:empty{display:none}
.exh{cursor:pointer}
.stick-t{position:sticky;z-index:1;background:var(--m-surface)}
/* A screen with a bottom bar: its lines scroll (flex 1), the bar is a row under them. */
.screen:has(>.scroll){overflow:visible;padding:0}
.screen>.scroll{flex:1;min-height:0;overflow:auto;padding:calc(8px*var(--u)) 0 calc(16px*var(--u));display:flex;flex-direction:column}
.screen>.botbar{flex:none;display:flex;flex-direction:column}
.scroll:has(>.grp:first-child>.tabbar:first-child){padding-top:0}
.stick-t{top:calc(-8px*var(--u))}
.drawer .stick-t{background:var(--m-surface-container-low)}
.ubind,.onhover{display:none}
.item:hover>.onhover{display:inline-flex}
.phone mark{background:none;color:var(--m-primary);font-weight:600}
.txt{display:block}
.scrim.center{align-items:center;justify-content:center}
.floatp{background:var(--m-surface-container-high);color:var(--m-on-surface);border-radius:calc(28px*var(--u));width:min(95%,calc(560px*var(--u)));min-width:min(95%,calc(280px*var(--u)));max-height:calc(100% - 96px*var(--u));display:flex;flex-direction:column;padding:calc(24px*var(--u)) 0;overflow:hidden}
.fhead{font-size:calc(24px*var(--t));line-height:calc(32px*var(--t));padding:0 calc(24px*var(--u)) calc(16px*var(--u))}
.toast{position:absolute;left:calc(12px*var(--u));right:calc(12px*var(--u));bottom:calc(12px*var(--u));z-index:4;max-width:calc(600px*var(--u));margin:0 auto;min-height:calc((48px - var(--dn,0px))*var(--u));display:flex;align-items:center;padding:0 calc(8px*var(--u)) 0 calc(16px*var(--u));background:var(--m-inverse-surface);color:var(--m-inverse-on-surface);border-radius:calc(4px*var(--u));box-shadow:0 2px 6px rgba(0,0,0,.3)}
.note{font-size:calc(14px*var(--t));line-height:calc(20px*var(--t))}
.note .nmsg{flex:1 1 auto;padding:calc(14px*var(--u)) 0}
.note .nacts{display:flex;align-items:center;gap:calc(4px*var(--u))}
.note .nmsg>*{display:block;margin:0;padding:0;font-size:inherit;line-height:inherit;color:inherit;opacity:.85}
.note .nacts>*{white-space:nowrap;background:none!important;width:auto;min-height:calc((40px - var(--dn,0px))*var(--u));margin:0;padding:0 calc(12px*var(--u));border-radius:999px;font-weight:500}
.toast .nacts>*{color:var(--m-inverse-primary)}
.banner{display:flex;flex-wrap:wrap;align-items:center;padding:calc(4px*var(--u)) calc(8px*var(--u)) calc(4px*var(--u)) calc(16px*var(--u));background:var(--m-surface-container-high);color:var(--m-on-surface);border-bottom:1px solid var(--m-outline-variant)}
.banner .nmsg{flex:1 1 100%;padding:calc(12px*var(--u)) calc(8px*var(--u)) calc(4px*var(--u)) 0;font-weight:500}
.banner .nmsg>*{font-weight:400}
.banner .nacts{margin-left:auto}
.banner .nacts>*{color:var(--m-primary)}
.floatp .fbody{padding:0;flex:1 1 auto}
/* M3 dialog actions (DialogTokens): text buttons, end-aligned, 8dp apart, 24dp under the
   content; 40dp high in a 48dp touch target. A row of only buttons wraps instead of overflowing. */
.floatp .screen .split:not(:has(.fld,.txt,.sw)){flex-wrap:wrap;justify-content:flex-end;gap:calc(8px*var(--u));margin-top:calc(24px*var(--u))}
.floatp .screen .split:not(:has(.fld,.txt,.sw))>.splitcell{flex:0 0 auto;margin:0}
.floatp .screen .split:not(:has(.fld,.txt,.sw)) .item:not(.prim){color:var(--m-primary);background:transparent;min-height:max(var(--tgt,48px),calc(48px*var(--u)));padding-inline:calc(12px*var(--u));font-weight:500}

.floatp .screen .item:not(.btn){padding-inline:calc(24px*var(--u))}
.floatp .screen .cap,.floatp .screen .txt,.floatp .screen .item.btn,.floatp .screen .fld{margin-inline:calc(24px*var(--u))}

/* M3 menu (MenuTokens): surface-container, CornerExtraSmall 4, elevation level 2, 112 to 280
   wide, 8 above and below, items 48 high with 12 at the sides, LabelLarge. No dimming. */
.scrim.menu{background:transparent;display:block}
.floatp.menu{position:absolute;background:var(--m-surface-container);border-radius:calc(4px*var(--u));width:auto;min-width:calc(112px*var(--u));max-width:min(calc(100% - 16px*var(--u)),calc(280px*var(--u)));padding:calc(8px*var(--u)) 0;overflow-y:auto;box-shadow:0 1px 2px rgba(0,0,0,.3),0 2px 6px 2px rgba(0,0,0,.15)}
.floatp.menu .screen .item:not(.btn){padding-inline:calc(12px*var(--u));min-height:max(var(--tgt,48px),calc(48px*var(--u)));font-size:calc(14px*var(--t));font-weight:500;border-radius:0}
/* M3 chip trailing icon (dropdown arrow): 18. */
.chip>.chev{font-size:calc(18px*var(--u));margin-inline-start:calc(4px*var(--u))}

/* Subheaders vs items (M3 Lists "subheader"; type scale from Compose TypographyTokens):
   captions and expandable headers (e) are TitleSmall 14/20, weight 500, tracking .1, in primary,
   with 16 above; items are BodyLarge 16/24 on-surface (ListTokens ListItemLabelText), their
   second line BodyMedium 14/20 on-surface-variant (ListItemSupportingText). Drawer items stay
   LabelLarge (NavigationDrawerTokens), so there the colour and the space above set headers apart. */
/* Section headers and captions: TitleSmall in on-surface-variant (NavigationDrawerTokens HeadlineColor;
   primary is kept for high emphasis). */
.cap,.screen .item.exh,.drawer .screen .item.exh{font-size:calc(14px*var(--t));line-height:calc(20px*var(--t));font-weight:500;letter-spacing:calc(.1px*var(--t));color:var(--m-on-surface-variant)}
.screen .item.exh,.drawer .screen .item.exh{min-height:max(var(--tgt,48px),calc(48px*var(--u)));margin-top:calc(8px*var(--u))}
.drawer .screen .row:has(>.cell .exp)>.handle{top:calc(8px*var(--u));min-height:calc(48px*var(--u))}
.drawer .screen .item.exh:not(.btn):not(.iconbtn){min-height:max(var(--tgt,48px),calc(48px*var(--u)));padding-block:0;box-sizing:border-box}
.screen .item.exh .chev{color:var(--m-on-surface-variant)}
/* The chat's reply foot (plain) keeps its own quiet fold row. */
.screen .plain .item.exh{color:var(--m-on-surface-variant);font-weight:400;margin-top:0;padding-top:0;min-height:max(var(--tgt,48px),calc((32px - var(--dn,0px))*var(--u)))}
.screen .plain .item.exh .chev{color:var(--m-on-surface-variant)}

/* "t -- ml fl": a multi-line form field, filled like the one-line "fl" field (corner 16,
   surface-container-high), label above, at least 56 high (M3 text field container height),
   2 primary outline when focused (M3 focus indicator). ml only sets how far it grows. */
.fld.grow.fill textarea,.fld.grow.form textarea{padding:0 0 calc(8px*var(--u))}
/* Trailing supporting text (a chat's time): M3 ListTokens TrailingSupportingTextFont LabelSmall
   11/16, on-surface-variant, one line. */
.item .trail{flex:none;white-space:nowrap;font-size:calc(11px*var(--t));line-height:calc(16px*var(--t));letter-spacing:calc(.5px*var(--t));color:var(--m-on-surface-variant);font-weight:500}
/* A tree item (a folder in a list): a plain row, not a section header: on-surface, the arrow
   first, its rows indented one arrow's width (24) under it. */
.screen .exp.tree>.item.exh,.drawer .screen .exp.tree>.item.exh{color:var(--m-on-surface);margin-top:0;letter-spacing:normal}
.exp.tree>.item.exh .chev{display:inline-flex !important;color:var(--m-on-surface-variant)}
.exp.tree>:not(.item.exh){margin-left:calc(24px*var(--u))}
/* Filled icon button (FilledIconButtonTokens): a 40 round container in primary's place, the 48
   target around it, the icon in the style's colour. */
.phone .item.iconbtn.filled{flex:none;margin:0;width:max(var(--tgt,48px),calc(48px*var(--u)));height:max(var(--tgt,48px),calc(48px*var(--u)));background:transparent}
.item.iconbtn.filled::before{background:var(--fill);opacity:1}
.item.iconbtn.filled:active::before{background:var(--fill);filter:brightness(.9)}
.item.iconbtn.filled .main{position:relative}
/* A compact expandable header: the label (the style's, BodySmall by default) and a small chevron
   inline, then its tools; tap target 48. */
.exhc{display:flex;align-items:center;flex-wrap:wrap;gap:calc(4px*var(--u));margin-inline:calc(16px*var(--u))}
.plain .exhc{margin-inline:0}
.phone .item.exh.compact{width:auto;min-height:calc(32px*var(--u));margin:0;padding:0 calc(4px*var(--u)) 0 0;gap:calc(2px*var(--u));border-radius:calc(8px*var(--u));font-size:calc(12px*var(--t));line-height:calc(16px*var(--t));font-weight:400;letter-spacing:calc(.4px*var(--t));color:var(--m-on-surface-variant);background:transparent;flex:none}
.phone .item.exh.compact .chev{display:inline-flex;font-size:calc(18px*var(--t));color:inherit}
.phone .item.exh.compact .lbl{letter-spacing:inherit}
.exhc>:not(.item.exh){flex:none;width:auto;margin:0}
.exhc>.txt{padding:0}
/* A caption with its own buttons ("Caption @LIST L | Reorder @fn"): M3 list subheader with a
   trailing action, one row. */
.caprow{display:flex;align-items:center;gap:calc(8px*var(--u));margin-inline:calc(16px*var(--u))}
.caprow>.cap{flex:1 1 auto;min-width:0;margin:0}
.caprow>.item{width:auto;flex:none}
/* Text inside a split cell, a header's tools or a caption row is already inset by its line. */
.screen .splitcell>.txt,.screen .exhtools .txt,.screen .caprow .txt{margin-inline:0}
/* 48 targets for the rest (Android accessibility): a tappable text (a title that opens a sheet),
   the switch (52x32 drawn), chips (32 drawn: their rows sit 16 apart and the row keeps 8 above
   and below, so neighbours don't cover the target), the compact header's line. */
.phone .txt.tap,.phone .topbar .splitcell>.txt.tap{padding-block:max(0px,calc((var(--tgt,48px) - 1lh)/2))}
.sw input{top:min(calc(-8px*var(--u)),calc((32px*var(--u) - var(--tgt,48px))/2));bottom:min(calc(-8px*var(--u)),calc((32px*var(--u) - var(--tgt,48px))/2));left:min(0px,calc((52px*var(--u) - var(--tgt,48px))/2));right:min(0px,calc((52px*var(--u) - var(--tgt,48px))/2));width:auto;height:auto}
.chips{row-gap:max(calc(16px*var(--u)),calc(var(--tgt,48px) - 32px*var(--u)));padding-block:max(calc(8px*var(--u)),calc((var(--tgt,48px) - 32px*var(--u))/2))}
.topbar .chips{padding-block:0}
.exhc{min-height:max(var(--tgt,48px),calc(48px*var(--u)))}
/* A box that fills ("ml" with no number): the screen's free height, scrolling inside; the whole
   area takes the tap (M3 full-screen dialog body). The groups around it pass the height down. */
.screen:has(.fillh),.scroll:has(.fillh){min-height:0}
:is(.screen,.scroll,.grp):has(>.fillh),:is(.screen,.scroll)>.grp:has(.fillh){flex:1 1 auto;min-height:0;display:flex;flex-direction:column}
.fld.grow.fillh{flex:1 1 auto;min-height:calc(120px*var(--u))}
.fld.grow.fillh .boxscroll{flex:1 1 0;min-height:0;cursor:text}
.fld.grow.fillh textarea{min-height:100%}

/* Busy ("# Page -- bd@X" while X is busy): M3 linear progress indicator, indeterminate, across
   the page's top (LinearProgressIndicatorTokens: track 4, active indicator %primary, track
   %secondary-container; Compose LinearAnimationDuration 1750 ms). It lies over the content,
   so nothing moves when it shows. */
.lprog{position:sticky;top:0;z-index:4;height:calc(4px*var(--u));margin-bottom:calc(-4px*var(--u));overflow:hidden;background:var(--m-secondary-container);flex:none;width:100%}
.lprog>i{position:absolute;top:0;bottom:0;left:0;width:40%;background:var(--m-primary);animation:lprog 1.75s cubic-bezier(.4,0,.2,1) infinite}
@keyframes lprog{0%{transform:translateX(-100%)}100%{transform:translateX(250%)}}
@media (prefers-reduced-motion:reduce){.lprog>i{animation-duration:3.5s}}

/* A plain t: M3 filled multi-line text field (grows to 8 lines, then scrolls); its \u2922 sits
   at the top end (trailing icon, 48 target), the text keeps clear of it. */
.fld.grow.form{position:relative;padding-right:calc(48px*var(--u))}
.fld.grow.form>.fullbtn{position:absolute;top:0;right:0;color:var(--m-on-surface-variant)}
/* The field full screen: a page over everything (M3 full-screen dialog). */
.fullp{position:absolute;inset:0;z-index:30;display:flex;flex-direction:column;background:var(--m-surface)}
.fullp>.screen{flex:1;min-height:0;display:flex;flex-direction:column}
.fullp .fld.grow.fillh{margin:calc(8px*var(--u)) calc(16px*var(--u)) calc(16px*var(--u))}

/* Lists across ("-- sh", scroll horizontal) and grids ("-- shv" fills across first, "-- svh"
   down first, columns of at least 160 from the width). Rows are M3 filled cards
   (CardTokens FilledContainerColor surface-container-highest, shape 12); 8 between them;
   grid cells at least 160 wide; an across row scrolls sideways and snaps to cards. */
.screen .grid,.screen .across{margin-inline:calc(16px*var(--u));gap:calc(8px*var(--u))}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(calc(160px*var(--u)),1fr))}
.grid.down{display:block;columns:calc(160px*var(--u));column-gap:calc(8px*var(--u))}
.grid.down>.row{break-inside:avoid;margin-bottom:calc(8px*var(--u)) !important}
.across{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:calc(4px*var(--u))}
.across>.row{flex:0 0 auto;width:calc(160px*var(--u));scroll-snap-align:start}
:is(.grid,.across)>.row,.seg>.screen :is(.grid,.across)>.row{margin:0;width:auto;background:var(--m-surface-container-highest);border-radius:calc(12px*var(--u));align-items:stretch}
.across>.row,.seg>.screen .across>.row{width:calc(160px*var(--u))}
:is(.grid,.across)>.row .item{background:transparent;border-radius:inherit;flex-direction:column;align-items:flex-start;gap:calc(8px*var(--u));padding:calc(16px*var(--u))}
:is(.grid,.across)>.row .item>.ico.pic{width:calc(56px*var(--u));height:calc(56px*var(--u))}
.seg>.screen :is(.grid,.across)>:is(.row,.item:not(.btn):not(.exh))+:is(.row,.item:not(.btn):not(.exh)){margin-top:0}
.seg>.screen :is(.grid,.across)>:is(.row,.item:not(.btn):not(.exh)){border-radius:calc(12px*var(--u))}
` };
})();
