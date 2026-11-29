"use strict";
/* global Iske, preact */
// Mounts the screen: Iske draws screen.layout and sheets.layout in a shadow root on #iske-host
// (so no page CSS reaches it), from the State's data (screen-data.js, app-data.js, sheets.js).
// Iske runs controlled: the State says where you are (the drawer, the site menu, the top sheet,
// the dialog, the toast, help mode, a guide), and Iske's ‹, ✕ and > come back as the app's own
// changes. Taps run the functions in screen-functions.js and the sheets' function files; what
// Iske's text boxes and toggles write goes back through the app.
// NOT TESTED, up for refinement (Gtex 2026-11-29: all PP UI on Iske, rushed for the release).

const LAYOUT = [
  PP.content_read("runtime-screen", "screen.layout"),
  PP.content_read("runtime-screen", "sheets.layout"),
].join("\n\n");
const STYLE = PP.content_read("runtime-screen", "screen.style");
const FULL = ".phone.full{width:100%;height:100%;border:0;border-radius:0;margin:0}";
// The mount and what Iske was last told (handles and notes, not data).
const live = { ui: null, host: null, dark: null, help: false, guide: null };

const fns_get = () => ({
  ...PP.CHAT_FNS,
  ...PP.DRAWER_FNS,
  ...PP.SITE_FNS,
  ...PP.APP_FNS,
  ...PP.SHEET_FNS_A,
  ...PP.SHEET_FNS_B,
  ...PP.SHEET_FNS_C,
});

const data_get = (state) => ({
  ...PP.chat_data_get(state),
  ...PP.app_data_get(state),
  S: PP.sheet_data_get(state),
});

// Where you are, as Iske's pop-ups (bottom first), screen, banners and toast.
const nav_get = (state) => {
  const ui = state.ui;
  const pops = [
    ui.drawer ? "Chats" : null,
    ui.menu ? "Site menu" : null,
    PP.sheet_group_get(state),
    state.changes.length ? "Changed outside the app" : null,
    ui.dialog ? "Dialog" : null,
  ].filter(Boolean);
  const banners = [
    state.app.safe_mode ? "Safe mode" : null,
    !ui.failed_seen && state.plugins.some((p) => p.status === "failed") ? "Plugin problem" : null,
    ui.help ? "Help mode" : null,
  ].filter(Boolean);
  const page = ui.site_view.open ? "Site view" : "Chat";
  return { t: "nav", page, stack: [], pops, banners, toast: ui.toasts.length ? "Toast" : null };
};

// Iske's > (to a pop-up) and ‹ / ✕ / Esc (back), as the app's own changes.
const nav_answer = (e) => {
  const to = (e.nav && e.nav.to) || "";
  if (e.nav && e.nav.type === ">") {
    if (to === "Chats") return PP.ui_set(() => ({ drawer: true }));
    if (to === "Site menu") return PP.ui_set(() => ({ menu: true }));
    if (to === "Find") return PP.command_run("find");
    return;
  }
  PP.back_run();
};

// A tap on an @function: found by name with the list item (by its data path), else logged.
const effect_run = (e, store) => {
  if (e.type === "nav") return nav_answer(e);
  if (e.type !== "run") return;
  const f = fns_get()[e.fn];
  const item = e.at ? Iske.walk(store.data, e.at) : null;
  if (!f) return void PP.log_add("ui", `Screen: no function ${e.fn}`);
  Promise.resolve(f(PP.state_get(), item)).catch((err) =>
    PP.log_add("ui", `${e.fn}: ${PP.error_words(err)}`, err.message),
  );
};

// The site view's tab picked (by its name): that page shows.
const page_pick = (state, name, data) => {
  const i = ((data.SV && data.SV.PAGES) || []).findIndex((p) => p.NAME === name);
  const page = state.pages[i];
  if (page) PP.ui_set(() => ({ site_view: { open: true, page: page.id } }));
};

// A write into the data (a box, a switch, a pick, a chip), by its path.
const value_write = (store, a) => {
  const state = PP.state_get();
  const [name, sub] = a.path;
  const text = String(a.value ?? "");
  if (name === "S") return PP.sheet_write(state, a.path.slice(1), a.value, store.data.S);
  if (name === "DRAFT") return PP.draft_type(text);
  if (name === "QUERY") return PP.ui_set(() => ({ query: text }));
  if (name === "FIND" && sub === "QUERY") return PP.find_search(text);
  if (name === "DIALOG" && sub === "VALUE") return PP.typed_set("dialog", text);
  if (name === "SV" && sub === "PAGE") return page_pick(state, a.value, store.data);
  const page = PP.page_shown_get(state);
  if (name === "SV" && sub === "URL" && page) PP.typed_set(`url:${page.id}`, text);
};

// An item moved in a data list (a profile's blocks): the list found by its key in the last view.
const move_write = (store, a) => {
  const list = live.ui && live.ui.last && live.ui.last.lists[a.k];
  const path = list && list.path;
  if (path && path[0] === "S") PP.sheet_move(PP.state_get(), path.slice(1), a.to, store.data.S);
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
  guide_end_check(store);
};

const theme_dark_get = (state) => {
  const mode = PP.setting_get(state, "look.mode");
  return (
    mode === "dark" || (mode === "system" && matchMedia("(prefers-color-scheme: dark)").matches)
  );
};

const screen_open = (host, state) => {
  const root = host.shadowRoot || host.attachShadow({ mode: "open" });
  root.innerHTML = `<style>${Iske.css}\n${FULL}</style><div class="phone full"></div>`;
  const app = Iske.createApp({ layout: LAYOUT, style: STYLE });
  app.warnings.forEach((w) => PP.log_add("ui", `Screen: ${w}`));
  live.dark = theme_dark_get(state);
  return Iske.mount(root.querySelector(".phone"), {
    preact,
    app,
    store: { state: Iske.initState(app), data: data_get(state) },
    env: { dark: live.dark, controlled: true },
    md: PP.iske_md,
    msym: false,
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
const screen_set = (state) => {
  const host = document.getElementById("iske-host");
  if (!host) return;
  if (live.host !== host) {
    live.host = host;
    live.ui = screen_open(host, state);
  } else live.ui.dispatch({ t: "data", data: data_get(state) });
  if (theme_dark_get(state) !== live.dark) {
    live.dark = theme_dark_get(state);
    live.ui.update({ env: { dark: live.dark, controlled: true } });
  }
  live.ui.dispatch(nav_get(state));
  modes_set(state);
};

PP.plugin_set({ functions: { screen_set } });
