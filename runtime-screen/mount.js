"use strict";
/* global Iske, preact */
// Mounts the screen: Iske draws screen.layout and sheets.layout (and the plugins' own .layout
// files: PLUGINS.md "Your own screens") in a shadow root on #iske-host
// (so no page CSS reaches it), from the State's data (screen-data.js, app-data.js, sheets.js).
// Iske runs controlled: the State says where you are (the drawer, the site menu, the top sheet,
// the dialog, the toast, help mode, a guide), and Iske's ‹, ✕ and > come back as the app's own
// changes. Taps run the functions in screen-functions.js and the sheets' function files; what
// Iske's text boxes and toggles write goes back through the app.
// NOT TESTED, up for refinement (Gtex 2026-11-29: all PP UI on Iske, rushed for the release).

const BUILT_IN = ["screen.layout", "settings.layout", "sheets.layout"]
  .map((f) => PP.content_read("runtime-screen", f))
  .join("\n\n");

// Each loaded plugin's own files with one ending (.layout, or .style but not a theme's theme.style),
// as { plugin, text }. Safe mode loads only the built-in plugins, so only theirs come in then.
const plugin_files_get = (state, ext) =>
  state.plugins
    .filter((p) => p.status === "loaded" && p.id !== "runtime-screen")
    .flatMap((p) =>
      (p.manifest.files || [])
        .filter((f) => f.endsWith(ext) && f !== "theme.style")
        .map((f) => ({ plugin: p.id, text: PP.content_read(p.id, f) })),
    );

// The layout: the built-in groups, then the plugins' (a same-name group replaces the built-in
// one, or with "-- ad" adds its lines; the last plugin loaded wins). Without plugins after a
// plugin's layout broke the screen in safe mode.
const screen_text_get = (state) =>
  live.bare
    ? BUILT_IN
    : [BUILT_IN, ...plugin_files_get(state, ".layout").map((f) => f.text)].join("\n\n");

// The groups that are pop-ups (a drawer "-- d…", or opened with >>); the rest are screens.
const popup_list = (layout) =>
  new Set([
    ...[...layout.matchAll(/^# ([^|\n$]+?)\s*(?:\$\S+\s*)*-- (?:[^|\n]*\s)?d(?:fs|fu)?\b/gm)].map(
      (m) => m[1],
    ),
    ...[...layout.matchAll(/>> ([A-Z][^|"\n]*?)\s*(?=$|[|"]|--)/gm)].map((m) => m[1]),
    "Find",
    "Chat sheet",
    "Folder menu",
    "Full text",
    "Dialog",
    "Changed outside the app",
  ]);
const STYLE = PP.content_read("runtime-screen", "screen.style");
// Appearance's accent (the style's primary colour), UI scale and text size (14 is 100%).
// Each accent is [dark, light]: M3 primary is tone 80 in dark and tone 40 in light,
// same hue and chroma (HCT, Material color utilities); every light one is >= 6.4:1
// against white on-primary (WCAG AA 4.5:1). Iske has no colour library here, so
// the light tone is given, not built.
const ACCENTS = {
  blue: "%primary #8fa8ff #405aab",
  green: "%primary #7fd1a3 #106c46",
  rose: "%primary #f28bab #97415f",
  violet: "%primary #b69cff #674eab",
};
// A theme plugin is an Iske style (its theme.style) laid over screen.style, its own accent
// included (a one-mode theme keeps one look, so a dark/light accent pair can't go on it).
// Without a theme, an accent you picked goes over screen.style's.
const style_get = (state) => {
  const get = (key) => PP.setting_get(state, key);
  const theme = get("appearance.theme");
  const primary = ACCENTS[get("appearance.accent")];
  const over = theme ? PP.content_read(theme, "theme.style") : primary || "";
  const own = live.bare ? [] : plugin_files_get(state, ".style").map((f) => f.text);
  return [STYLE, ...own, over]
    .join("\n\n")
    .replace(/^scale .*$/m, `scale ${Number(get("appearance.scale")) || 100}`)
    .replace(
      /^text-scale .*$/m,
      `text-scale ${Math.round(((Number(get("appearance.text")) || 14) / 14) * 100)}`,
    );
};
const FULL = ".phone.full{width:100%;height:100%;border:0;border-radius:0;margin:0}";
// The mount and what Iske was last told (handles and notes, not data).
// data = what the screen was last given (a write's "before": Iske's store already has the new value).
const live = {
  ui: null,
  host: null,
  dark: null,
  help: false,
  guide: null,
  data: null,
  style: null,
  app: null,
  bars: null,
  floats: new Set(),
  bare: false,
};

const fns_get = () => ({
  ...PP.CHAT_FNS,
  ...PP.DRAWER_FNS,
  ...PP.SITE_FNS,
  ...PP.APP_FNS,
  ...PP.SHEET_FNS_A,
  ...PP.SHEET_FNS_B,
  ...PP.SHEET_FNS_C,
  ...Object.assign({}, ...(PP.plugin_screens || []).map((p) => p.functions || {})),
});

// A plugin's screen data; one that throws is named, so the screen can blame it.
const plugin_data_get = (state, p) => {
  try {
    return p.data ? p.data(state) : {};
  } catch (error) {
    throw Object.assign(error, { plugin: p.plugin });
  }
};

const data_get = (state) => ({
  ...PP.playground_data_get(state),
  ...PP.chat_screen_data_get(state),
  ...PP.app_data_get(state),
  S: PP.sheet_data_get(state),
  ...(live.bare ? [] : PP.plugin_screens || []).reduce(
    (all, p) => ({ ...all, ...plugin_data_get(state, p) }),
    {},
  ),
});

// Where you are, as Iske's screen, the screens under it, the pop-ups over it, banners, toast:
// the sheets are screens or pop-ups by their group; the drawer and the site menu show over the
// chat only.
const nav_get = (state) => {
  const ui = state.ui;
  const groups = ui.sheets.map(PP.group_of);
  const screens = groups.filter((g) => !live.floats.has(g));
  const last = groups.lastIndexOf(screens[screens.length - 1]);
  const base = ui.site_view.open ? "Site view" : "Chat";
  const pops = [
    ...(screens.length ? [] : [ui.drawer ? "Chats" : null, ui.menu ? "Provider menu" : null]),
    ...groups.slice(last + 1),
    state.changes.length ? "Changed outside the app" : null,
    ui.dialog ? "Dialog" : null,
  ].filter(Boolean);
  const banners = [
    state.app.safe_mode ? "Safe mode" : null,
    !ui.failed_seen && state.plugins.some((p) => p.status === "failed") ? "Plugin problem" : null,
    ui.help ? "Help mode" : null,
  ].filter(Boolean);
  const page = screens.length ? screens[screens.length - 1] : base;
  const stack = screens.length ? [base, ...screens.slice(0, -1)] : [];
  return { t: "nav", page, stack, pops, banners, toast: ui.toasts.length ? "Toast" : null };
};

// Iske's > and >> (to a screen or pop-up) and ‹ / Back / Esc, as the app's own changes.
const nav_answer = (e) => {
  const to = (e.nav && e.nav.to) || e.label || "";
  if (!e.nav || e.nav.type === "<") return PP.back_run();
  if (to === "Chats") return PP.ui_set(() => ({ drawer: true }));
  if (to === "Provider menu") return PP.ui_set(() => ({ menu: true }));
  if (to === "Site view") return PP.command_run("site_view");
  if (to === "Chat") return PP.sheets_close();
  if (to === "Find") return PP.command_run("find");
  const sheet = PP.sheet_of_group(PP.state_get(), to);
  PP.ui_set((ui) => ({ sheets: [...ui.sheets, sheet], menu: false }));
};

// A tap's work: when it takes over 0.3 s its name goes on ui.busy, and the page shows the loading
// bar until it ends (Gtex 2026-12-13: "There is no loading indication across various things in
// the Ui"). After 2 minutes the bar goes and a message says the work still runs. A failure is said
// in a message, never only logged.
const BUSY_MS = 300;
const BUSY_LIMIT_MS = 120000;
const busy_set = (name, on) =>
  PP.ui_set((ui) => ({ busy: on ? [...ui.busy, name] : ui.busy.filter((n) => n !== name) }));

const busy_run = (name, work) => {
  const shown = setTimeout(() => busy_set(name, true), BUSY_MS);
  const limit = setTimeout(() => {
    busy_set(name, false);
    PP.toast("This is taking over 2 minutes. It still runs; the logs say more.", true);
  }, BUSY_LIMIT_MS);
  return Promise.resolve(work)
    .catch((err) => {
      PP.log_add("ui", `${name}: ${PP.error_words(err)}`, err && err.message);
      PP.toast(PP.error_words(err), true);
    })
    .finally(() => {
      clearTimeout(shown);
      clearTimeout(limit);
      if (PP.state_get().ui.busy.includes(name)) busy_set(name, false);
    });
};

// A tap on an @function: found by name with the list item (by its data path), else logged.
const effect_run = (e, store) => {
  if (e.type === "nav") return nav_answer(e);
  // A code block's Copy (D56): its code, without the line end Markdown keeps after the last line.
  if (e.type === "copy")
    return PP.call_try("clipboard_write", { text: e.text.replace(/\n$/, "") }, "Copied");
  if (e.type !== "run") return;
  const f = fns_get()[e.fn];
  const item = e.at ? Iske.walk(store.data, e.at) : null;
  if (!f) return void PP.log_add("ui", `Screen: no function ${e.fn}`);
  try {
    return busy_run(e.fn, f(PP.state_get(), item, e));
  } catch (err) {
    return busy_run(e.fn, Promise.reject(err));
  }
};

// The site view's tab picked (by its name): that page shows.
const page_pick = (state, name, data) => {
  const i = (data.PAGES || []).findIndex((p) => p.NAME === name);
  const page = state.pages[i];
  if (page) PP.ui_set(() => ({ site_view: { open: true, page: page.id } }));
};

// A write into the data (a box, a toggle, a pick, a chip), by its path.
const value_write = (store, a) => {
  const state = PP.state_get();
  const [name, sub] = a.path;
  const text = String(a.value ?? "");
  const data = live.data || store.data;
  if (name === "S") return PP.sheet_write(state, a.path.slice(1), a.value, data.S);
  if (name === "DRAFT") return PP.draft_type(text);
  if (name === "QUERY") return PP.ui_set(() => ({ query: text }));
  if (PP.root_write(state, a, data)) return;
  if (name === "FIND" && sub === "QUERY") return PP.find_search(text);
  if (name === "DIALOG" && sub === "VALUE") return PP.typed_set("dialog", text);
  if (name === "SV" && sub === "PAGE") return page_pick(state, a.value, data);
  const page = PP.page_shown_get(state);
  if (name === "SV" && sub === "URL" && page) PP.typed_set(`url:${page.id}`, text);
};

// An item moved in a data list (a profile's blocks): the list found by its key in the last view.
const move_write = (store, a) => {
  const list = live.ui && live.ui.last && live.ui.last.lists[a.k];
  const path = list && list.path;
  if (!path) return;
  const chats = ["PINNED", "LOOSE", "CHATS"].includes(path[path.length - 1]);
  const rows = Iske.walk(store.data, path) || [];
  if (chats) return PP.chat_drop(rows[a.to], path, live.data, (rows[a.to + 1] || {}).ID);
  const S = path[0] === "S";
  PP.sheet_move(PP.state_get(), S ? path.slice(1) : path, a.to, S ? store.data.S : store.data);
};

// A chat dragged into another list of its group (a chat into a folder, Pinned, the top level):
// the lists found by their keys in the last view, the item in the data from before the drop.
const across_write = (a) => {
  const lists = (live.ui && live.ui.last && live.ui.last.lists) || {};
  const from = lists[a.k];
  const to = lists[a.to];
  if (!from || !to || !from.path || !to.path) return;
  const item = (Iske.walk(live.data, from.path) || [])[a.pos];
  const before = ((Iske.walk(live.data, to.path) || [])[a.at] || {}).ID;
  PP.chat_drop(item, to.path, live.data, before);
};

// A guide that ended (done, skipped or Esc) is seen: help.seen keeps its id.
const guide_end_check = (store) => {
  if (!live.guide || store.state.guide) return;
  const id = live.guide;
  live.guide = null;
  PP.apply_try((s) =>
    PP.record_set(s, {
      collection: "settings",
      fields: { "help.seen": [...new Set([...(PP.setting_get(s, "help.seen") || []), id])] },
    }),
  );
};

const store_changed = (store, a) => {
  if (!a) return;
  if (["set", "pick", "chip"].includes(a.t) && a.path) value_write(store, a);
  if (a.t === "move") move_write(store, a);
  if (a.t === "moveAcross") across_write(a);
  guide_end_check(store);
};

const theme_dark_get = (state) => {
  const mode = PP.setting_get(state, "appearance.mode");
  return (
    mode === "dark" || (mode === "system" && matchMedia("(prefers-color-scheme: dark)").matches)
  );
};

// The system bars take the screen's surface colour (Iske's, so themes reach them too).
const bars_send = (app, dark) => {
  const background = app.roles.surface[dark ? 1 : 0];
  if (`${background}${dark}` === live.bars) return;
  live.bars = `${background}${dark}`;
  PP.call_send("bars_set", { background, dark }).catch(PP.error_log("The system bars' colors"));
};

const app_build = (state) => {
  const layout = screen_text_get(state);
  live.floats = popup_list(layout);
  return Iske.createApp({ layout, style: live.style });
};

const screen_open = (host, state) => {
  const root = host.shadowRoot || host.attachShadow({ mode: "open" });
  root.innerHTML = `<style>${Iske.css}\n${FULL}</style><div class="phone full"></div>`;
  live.style = style_get(state);
  const app = app_build(state);
  app.warnings.forEach((w) => PP.log_add("ui", `Screen: ${w}`));
  live.dark = theme_dark_get(state);
  live.data = data_get(state);
  live.app = app;
  return Iske.mount(root.querySelector(".phone"), {
    preact,
    app,
    store: { state: Iske.initState(app), data: live.data },
    env: { dark: live.dark, controlled: true },
    md: PP.iske_md,
    msym: true,
    onEffect: (e) => effect_run(e, live.ui.store),
    onStore: store_changed,
  });
};

// Help mode (a tap explains the line instead of running it) and a guide asked for (ui.tour).
const modes_set = (state) => {
  if (!!state.ui.help !== live.help) {
    live.help = !!state.ui.help;
    live.ui.dispatch({ t: "tipMode", on: live.help });
  }
  const tour = state.ui.tour;
  const guide = tour && PP.GUIDES.find((g) => g.id === tour.id);
  if (!tour) return;
  PP.ui_set(() => ({ tour: null }), true);
  if (!guide) return;
  live.guide = guide.id;
  live.ui.dispatch({ t: "guide", name: guide.title });
};

// After each change: the screen gets the State's data and where you are (mounted the first time).
const screen_render = (state) => {
  const host = document.getElementById("iske-host");
  if (!host) return;
  if (live.host !== host) {
    live.host = host;
    live.ui = screen_open(host, state);
  } else {
    live.data = data_get(state);
    live.ui.dispatch({ t: "data", data: live.data });
  }
  if (style_get(state) !== live.style) {
    live.style = style_get(state);
    live.app = app_build(state);
    live.ui.update({ app: live.app });
  }
  if (theme_dark_get(state) !== live.dark) {
    live.dark = theme_dark_get(state);
    live.ui.update({ env: { dark: live.dark, controlled: true } });
  }
  bars_send(live.app, live.dark);
  live.ui.dispatch(nav_get(state));
  modes_set(state);
  busy_render(state);
};

// The loading bar on the top-most open page while a tap's work runs over 0.3 s (D54).
const busy_render = (state) => {
  const busy = state.ui.busy.length > 0;
  if (busy === !!live.busy) return;
  live.busy = busy;
  live.ui.busy(busy);
};

// Back first closes a text field shown full screen (its ⤢, D55); true when it did.
const field_close = () => {
  if (!live.ui || !live.ui.store.state.full) return false;
  live.ui.dispatch({ t: "full", k: null });
  return true;
};

// The plugin whose screen part breaks the screen: the one whose data threw, else the first whose
// layout, on top of the built-in one, fails to build or to draw.
const plugin_find = (state, error) => {
  if (error.plugin) return error.plugin;
  const data = live.data || {};
  const breaks = (text) => {
    try {
      const app = Iske.createApp({ layout: `${BUILT_IN}\n\n${text}`, style: live.style || "" });
      Iske.view(app, { state: Iske.initState(app), data });
      return false;
    } catch {
      return true;
    }
  };
  const bad = plugin_files_get(state, ".layout").find((f) => breaks(f.text));
  return bad ? bad.plugin : null;
};

// A plugin's layout or screen data broke the screen: the app restarts in safe mode naming it
// (the only safeguard, Gtex 2026-12-07). Already in safe mode (a built-in plugin's), the screen
// goes on without the plugins' layouts and the log says why.
const screen_error_resolve = (state, error) => {
  const plugin = live.bare ? null : plugin_find(state, error);
  if (!plugin) throw error;
  const why = `${plugin}: ${error.message}`;
  if (!state.app.safe_mode) return location.replace(`/?safe=1&failed=${encodeURIComponent(why)}`);
  PP.log_add("ui", `Screen: left out the plugins' screens (${plugin}'s broke it)`, error.message);
  live.bare = true;
  live.host = null;
  screen_render(state);
};

const screen_set = (state) => {
  try {
    screen_render(state);
  } catch (error) {
    screen_error_resolve(state, error);
  }
};

PP.plugin_set({ functions: { screen_set, field_close, busy_run } });
