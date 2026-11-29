"use strict";
// The screen's root: draws the State on every change (one frame at most; Iske draws it, see
// mount.js), the theme and scale, the keys and Back (closes what's on top first), what other apps
// share in, the site view's page shown and hidden, and the welcome guide on first launch.
// Help mode and the guides are Iske's (screen.layout). The old Preact screen is gone.
// NOT TESTED, up for refinement (Gtex 2026-11-29: all PP UI on Iske, rushed for the release).

const UI_NEW = {
  sheets: [],
  drawer: false,
  menu: false,
  site_view: { open: false, page: null },
  selection: { on: false, ids: [] },
  query: "",
  find_results: [],
  help: false,
  tour: null,
  typed: {},
  find_query: "",
  composer: { big: false },
  unfolded: [],
  loads: {},
  unseen: {},
  toasts: [],
  dialog: null,
  chat: null,
  folder: "",
  folders_open: [],
};
PP.state_set((s) => ({ ...s, ui: { ...UI_NEW, ...(s.ui || {}) } }));

// A guide (Quick Start): mount.js hands it to Iske, which lights each line it names.
const tour_start = (id) =>
  PP.ui_set(() => ({ tour: { id }, sheets: [], drawer: false, menu: false, help: false }));

// ---------- selecting text ----------
// Selection is Android's own (long press, handles, its menu): the app adds no gestures on text,
// and while text in the chat is selected nothing is redrawn or scrolled under it; the redraw
// waits until the selection goes.

const selecting = () => {
  const sel = getSelection();
  const host = document.getElementById("iske-host");
  return !!(sel && !sel.isCollapsed && sel.anchorNode && host && host.contains(sel.anchorNode));
};
// A draw held back while you select text (ui.held) happens once the selection ends.
document.addEventListener("selectionchange", () => {
  if (PP.ui_get().held && !selecting()) PP.ui_set(() => ({ held: false }));
});

// ---------- keys and Back ----------

const key_name = (e) => {
  const key = e.key.length === 1 ? e.key.toUpperCase() : e.key;
  const shift = e.shiftKey && (/^[A-Z]$/.test(key) || key.length > 1);
  return [e.ctrlKey || e.metaKey ? "Ctrl" : "", e.altKey ? "Alt" : "", shift ? "Shift" : "", key]
    .filter(Boolean)
    .join("+");
};

// Escape and Back close what's on top, in this order; nothing open: not handled (the app goes to
// the background).
const back_run = () => {
  const ui = PP.ui_get();
  const close = (change) => {
    PP.ui_set(() => change);
    return true;
  };
  if (ui.dialog) return close({ dialog: null });
  if (ui.help) return close({ help: false });
  if (ui.sheets.length) {
    PP.sheet_close();
    return true;
  }
  if (ui.menu) return close({ menu: false });
  if (ui.selection.on) return close({ selection: { on: false, ids: [] } });
  if (ui.drawer) return close({ drawer: false });
  // The site view: a panel the site has open over the chat closes first (the provider knows it),
  // then the site view (the site's own history stays on its Back inside the site button: the app
  // moves pages between chats, so it isn't yours). Answered at once (the platform waits only a
  // second); the rest runs after.
  if (ui.site_view.open) {
    const page = ui.site_view.page;
    (async () => {
      const panel =
        page &&
        (await PP.call_send("site_back", { page }).catch(PP.error_log("Back on the site page")));
      if (!(panel && panel.closed)) PP.command_run("site_view");
    })();
    return true;
  }

  if (ui.composer.big) return close({ composer: { big: false } });
  return false;
};

// Escape outside a text box is Iske's (its ‹ comes back to back_run); in one, it's here.
const in_box = (e) => {
  const at = (e.composedPath && e.composedPath()[0]) || e.target;
  return !!(at.closest && at.closest("input, textarea, [contenteditable]"));
};

addEventListener("keydown", (e) => {
  if (e.key === "Escape") return in_box(e) && back_run() && e.preventDefault();
  if (e.key === "F3") {
    e.preventDefault();
    return PP.command_run("find");
  }
  const name = key_name(e);
  if (["ArrowUp", "Enter"].includes(name)) return; // the message box's own keys
  // In a text box, undo and redo are the text's own.
  if (["Ctrl+Z", "Ctrl+Shift+Z", "Ctrl+Y"].includes(name) && in_box(e)) return;
  const command = [...PP.COMMANDS, ...(PP.plugin_commands || [])].find((c) => c.key === name);
  if (!command) return;
  e.preventDefault();
  PP.command_run(command.id);
});

// ---------- what comes in ----------

// Shared text goes into the open chat's box; shared files are attached (UC14, UC48).
const share_received = (data) => {
  const state = PP.state_get();
  if (data.text)
    PP.draft_set(
      `${PP.draft_get(state).text}${PP.draft_get(state).text ? "\n\n" : ""}${data.text}`,
    );
  if (data.files && data.files.length)
    PP.call_try("attachment_add", { chat: state.ui.chat || "new", files: data.files });
};

// A finished reply in a chat you aren't reading, or while you've scrolled up, is marked new.
const reply_changed = (data) => {
  if (data.status !== "finished") return;
  const send = PP.state_get().sends.find((s) => s.page === data.page && s.chat);
  if (!send) return;
  setTimeout(() => {
    const state = PP.state_get();
    const turns = state.turns.filter((t) => t.chat === send.chat);
    const last = turns[turns.length - 1];
    if (!last || (send.chat === state.ui.chat && !state.ui.scrolled_up)) return;
    PP.ui_set((ui) => ({ unseen: { ...ui.unseen, [send.chat]: last.id } }));
    // A reply in a chat you aren't reading: a tappable toast (it never moves your view).
    const chat = state.chats.find((c) => c.id === send.chat);
    if (send.chat !== state.ui.chat && chat) PP.toast(`Reply ready: ${chat.name}`, false, chat.id);
  }, 300);
};

// A site page's problem (reloaded, crashed, didn't load) into the log.
const page_logged = (event) => {
  if (!event.error) return;
  const state = PP.state_get();
  const page = state.pages.find((p) => p.id === event.page);
  const plugin = page && state.plugins.find((p) => p.id === page.provider);
  PP.log_add(
    "site",
    `${plugin ? plugin.manifest.name : "A site page"}: ${PP.error_words(event.error)}`,
    event.error.message,
  );
};

// A message that didn't send, told once, from the State (its send's failed status, no event): in
// the log, and in a chat you aren't reading a toast whose tap opens it (it's kept there, and the
// chat list marks it "Didn't send"). Messages that failed before the app started aren't told again.
const failure_new_open = (state) => {
  const failed = state.sends.filter((s) => s.status === "failed").map((s) => s.id);
  const noticed = state.ui.noticed;
  if (!noticed) return PP.ui_set(() => ({ noticed: failed }));
  const fresh = state.sends.filter((s) => failed.includes(s.id) && !noticed.includes(s.id));
  if (!fresh.length) return;
  PP.ui_set(() => ({ noticed: [...noticed, ...fresh.map((s) => s.id)] }));
  for (const send of fresh) failure_toast_open(state, send);
};

const failure_toast_open = (state, { chat, message, error }) => {
  const record = chat && state.chats.find((c) => c.id === chat);
  const first = String(message || "")
    .split("\n")[0]
    .slice(0, 60);
  PP.log_add(
    "send",
    `“${first}”${record ? ` in “${record.name}”` : ""} didn't send: ${PP.error_words(error)}`,
    error && error.message,
  );
  if (record && chat !== state.ui.chat)
    PP.toast(`A message in “${record.name}” didn't send. Tap to open it.`, true, chat, null, false);
};

// ---------- drawing ----------

// The theme: light or dark (or the system's), the accent, a theme plugin, the scale and text size;
// the system bars follow.
// What the platform was last told (ui.told: the bars, the selection order, the page the site view
// shows), so it's told only of changes.
const told_set = (change) => PP.ui_set((ui) => ({ told: { ...ui.told, ...change } }), true);
const told_get = () => PP.ui_get().told || {};

const theme_set = (state) => {
  const root = document.documentElement;
  const mode = PP.setting_get(state, "look.mode");
  const dark =
    mode === "dark" || (mode === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  root.dataset.mode = dark ? "dark" : "light";
  root.dataset.accent = PP.setting_get(state, "look.accent");
  root.dataset.theme = PP.setting_get(state, "look.theme") || "";
  root.style.setProperty("--scale", PP.setting_get(state, "look.scale") / 100);
  root.style.setProperty("--reply-size", `${PP.setting_get(state, "look.text")}px`);
  const background = getComputedStyle(root).getPropertyValue("--bg").trim();
  if (`${background}${dark}` !== told_get().bars) {
    told_set({ bars: `${background}${dark}` });
    PP.call_send("bars_set", { background, dark }).catch(PP.error_log("The system bars' colors"));
  }
  const ordered = PP.setting_get(state, "look.selection_ordered");
  if (ordered !== told_get().keyboard) {
    told_set({ keyboard: ordered });
    PP.call_send("keyboard_set", { ordered }).catch(PP.error_log("The selection order setting"));
  }
};

// After drawing: the site view's page shown and hidden.
const after_draw = (state) => {
  // The page shown changed (opened, closed, another tab): the page that was shown is told it's
  // hidden, and the one to show is told first, so it can close what it opened over the chat
  // (Qwen's thinking drawer) before you see it.
  const want = state.ui.site_view.open ? state.ui.site_view.page || null : null;
  const was = told_get().view_page || null;
  if (want !== was) {
    told_set({ view_page: want });
    if (was)
      PP.call_send("site_shown", { page: was, shown: false }).catch(
        PP.error_log("Telling the site page it's hidden"),
      );
    const show = () =>
      PP.call_send(
        "view_set",
        want ? { page: want, region: PP.region_get() } : { page: null },
      ).catch(PP.error_log("Showing the site view"));
    if (want)
      PP.call_send("site_shown", { page: want, shown: true })
        .catch(PP.error_log("Telling the site page it's shown"))
        .finally(show);
    else show();
  }
};

// Iske's host, put in the page once (Iske draws inside it, in its own shadow root).
const host_put = (root) => {
  if (document.getElementById("iske-host")) return;
  root.textContent = "";
  const host = document.createElement("div");
  host.id = "iske-host";
  host.className = "iske-host";
  root.append(host);
};

// The draw timer (a handle, not data, so not in the State).
let frame = 0;
// Changes that come close together are drawn once, on a short timer, not requestAnimationFrame:
// in the app's browser view a frame only comes when something else asks for one, so a reply's
// progress waited in the State and showed only at the end (measured on the phone, 2026-11-22).

// How many times the screen drew while each reply came in (ui.draws, by turn id, this session
// only), for the reply's Live updates.
const draws_set = (state) => {
  const sending = state.sends.filter((s) => s.status === "sending");
  if (!sending.length) return;
  PP.ui_set((ui) => {
    const draws = { ...ui.draws };
    for (const send of sending) draws[send.turn] = (draws[send.turn] || 0) + 1;
    return { draws };
  }, true);
};

const redraw = () => {
  if (frame) return;
  frame = setTimeout(() => {
    frame = 0;
    if (selecting()) return void PP.ui_set(() => ({ held: true }), true);
    const state = PP.state_get();
    const root = document.getElementById("app");
    // The first draw clears what the page shows while the app starts.
    if (!state.ui.drawn) {
      PP.ui_set(() => ({ drawn: true }), true);
      root.textContent = "";
    }
    if (!state.config) return void (root.textContent = "Starting…");
    theme_set(state);
    host_put(root);
    PP.screen_set(state);
    after_draw(state);
    failure_new_open(state);
    draws_set(state);
    if (
      !(PP.setting_get(state, "help.seen") || []).includes("welcome") &&
      !state.ui.tour &&
      !state.chats.length
    )
      tour_start("welcome");
  }, 16);
};
PP.redraw_set(redraw);

// Alt+S on a hardware keyboard opens the site view (handled, so the app stays).
const site_view_open = () => {
  PP.command_run("site_view");
  return true;
};

PP.plugin_set({
  functions: { tour_start, back_run },
  calls: {
    back_pressed: (data) => ({
      handled: data && data.key === "Alt+S" ? site_view_open() : back_run(),
    }),
  },
  events: { share_received, reply_changed, page_changed: page_logged },
});
