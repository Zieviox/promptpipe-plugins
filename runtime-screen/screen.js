"use strict";
// The screen's root: draws the State on every change (one frame at most), the theme and scale,
// staying at the bottom while a reply comes in and "↓ 1 new" when you've scrolled up, the keys
// and Back (Escape closes what's on top first), what other apps share in, help mode and the
// guides.

const { html } = PP;

const UI_NEW = {
  sheets: [],
  drawer: false,
  menu: false,
  site_view: { open: false, page: null },
  selection: { on: false, ids: [] },
  query: "",
  find_results: [],
  help: false,
  help_card: null,
  hover_help: null,
  tour: null,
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

// ---------- guides (UC40) ----------
// Each stage lights up one part of the screen and says what it does.

const GUIDES = [
  {
    id: "welcome",
    title: "Welcome",
    stages: [
      [
        "[aria-label='Switch provider']",
        "This is the AI you talk to. Tap it to pick a provider, and open its site once to log in.",
      ],
      [
        "#message",
        "Type here and send. Your chats are saved as files in your chats folder, with their history.",
      ],
      [
        "[aria-label='Chats']",
        "Your chats and folders. Press and hold to select; drag the grips to reorder.",
      ],
      ["[aria-label='Find chats and functions']", "Find any chat, message or function by name."],
    ],
  },
  {
    id: "profiles",
    title: "Profiles and blocks",
    stages: [
      [
        "[aria-label='Quick Edit and add']",
        "Quick Edit: turn the profile's blocks on or off for this chat, and add files.",
      ],
      ["[aria-label='Chat title']", "The chat's sheet: tags, folder, export and its history."],
    ],
  },
  {
    id: "site",
    title: "The AI Page",
    stages: [
      [
        "[aria-label='Switch provider']",
        "Open its site to see the page the app writes to; replies come back here.",
      ],
    ],
  },
];

const tour_start = (id) => PP.ui_set(() => ({ tour: { id, at: 0 }, sheets: [], drawer: false }));

const tour_render = (state) => {
  const guide = GUIDES.find((g) => g.id === state.ui.tour.id);
  const [, text] = guide.stages[state.ui.tour.at];
  const last = state.ui.tour.at === guide.stages.length - 1;
  const done = () => {
    PP.ui_set(() => ({ tour: null }));
    PP.apply_try((s) =>
      PP.record_set(s, {
        collection: "settings",
        fields: {
          "help.seen": [...new Set([...(PP.setting_get(s, "help.seen") || []), guide.id])],
        },
      }),
    );
  };
  const next = () => PP.ui_set((ui) => ({ tour: { ...ui.tour, at: ui.tour.at + 1 } }));
  return html`<div
    class="help-bar"
    style="position:fixed;left:10px;right:10px;bottom:90px;z-index:35"
    role="dialog"
    aria-label=${guide.title}
  >
    <span class="grow" style="flex:1">${text}</span
    ><button class="pill" onClick=${done}>${last ? "Done" : "Skip"}</button> ${
      last ? null : html`<button class="pill on" onClick=${next}>Next</button>`
    }
  </div>`;
};

// ---------- help mode (UC39) ----------
// While it's on, a tap anywhere says what that thing does instead of doing it: a card with its
// name, its line (the command's own, or the control's data-help), where it lives and its key, then
// Got it, or Do it (help mode off and the thing done). With a mouse, hovering shows a small "?"
// that explains without entering help mode (off with the ? button, help.button).

const HELP_TARGETS = "button,[role=button],[data-help],[data-command],input,textarea,select";

const commands_all = () => [...PP.COMMANDS, ...(PP.plugin_commands || [])];

// What the card says about an element: its command by data-command, else by its label.
const help_build = (el) => {
  const name =
    el.getAttribute("aria-label") ||
    el.getAttribute("title") ||
    el.dataset.lit ||
    el.textContent.trim().slice(0, 40) ||
    "This";
  const lower = name.toLowerCase();
  const command =
    commands_all().find((c) => c.id === el.dataset.command) ||
    commands_all().find((c) => c.label.toLowerCase() === lower);
  const sub = el.querySelector("small");
  const text =
    el.dataset.help ||
    (command && command.help) ||
    (sub && sub.textContent) ||
    "Tap it normally to use it. Its screen explains the options.";
  return {
    name:
      command && !el.getAttribute("aria-label") ? command.label : name.replace(/^Help: .*/, "Help"),
    text,
    place: command ? command.place : "",
    key: command ? command.key || "" : "",
    target: el.getAttribute("aria-label")
      ? `[aria-label="${CSS.escape(el.getAttribute("aria-label"))}"]`
      : null,
    command: command && command.id,
  };
};

let help_el = null; // the element the open card is about (Do it clicks it); not State, only a pointer

const help_open = (el) => {
  help_el = el;
  PP.ui_set(() => ({ help_card: help_build(el), hover_help: null }));
};

const help_is_own = (el) => el.closest(".help-layer,.hoverq,[aria-label^='Help:']");

addEventListener(
  "pointerdown",
  (e) => {
    const ui = PP.ui_get();
    if (ui && ui.help && !help_is_own(e.target)) e.stopPropagation();
  },
  true,
);

addEventListener(
  "click",
  (e) => {
    const ui = PP.ui_get();
    if (!ui || !ui.help || help_is_own(e.target)) return;
    const el = e.target.closest(HELP_TARGETS);
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    help_open(el);
  },
  true,
);

// Do it: help mode off, then the same control pressed (found again by its label after the redraw).
const help_do = () => {
  const card = PP.ui_get().help_card;
  const el = help_el;
  PP.ui_set(() => ({ help: false, help_card: null }));
  help_el = null;
  setTimeout(() => {
    const again = card.target ? document.querySelector(card.target) : null;
    if (again || (el && el.isConnected)) (again || el).click();
    else if (card.command) PP.command_run(card.command);
  }, 0);
};

const help_render = (state) => {
  const ui = state.ui;
  const card = ui.help_card;
  const off = (change = {}) => PP.ui_set(() => ({ help: false, help_card: null, ...change }));
  return html`<div class="help-layer">
    ${
      ui.help
        ? html`<div class="help-bar" role="status">
            <span>Help Mode. Tap anything to see what it does.</span>
            <span class="row">
              <button class="pill" onClick=${() => {
                off();
                PP.command_run("quick_start");
              }}>Quick Start</button>
              <button class="pill" onClick=${() => off()}>Done</button>
            </span>
          </div>`
        : null
    }
    ${
      card
        ? html`<section class="sheet helpcard" role="dialog" aria-label=${`Help: ${card.name}`}>
            <h3>${card.name}</h3>
            <p>${card.text}</p>
            ${card.place ? html`<small>Where: ${card.place}${card.key ? ` · ${card.key}` : ""}</small>` : null}
            <div class="chips">
              <button class="item prim" onClick=${() => PP.ui_set(() => ({ help_card: null }))}>Got it</button>
              <button class="item" onClick=${help_do}>Do it</button>
            </div>
          </section>`
        : null
    }
  </div>`;
};

// The hover "?" (mouse only): its place is in the State, the element it's about is a pointer.
// Both are handles (an element, a timer), not data, so not in the State.
let hover_el = null;
let hover_timer = 0;
const hover_hide = () => {
  clearTimeout(hover_timer);
  hover_timer = setTimeout(
    () => PP.ui_get().hover_help && PP.ui_set(() => ({ hover_help: null })),
    180,
  );
};
addEventListener("pointerover", (e) => {
  const state = PP.state_get();
  const ui = state && state.ui;
  if (e.pointerType !== "mouse" || !ui || !state.config || ui.help || ui.help_card || ui.tour)
    return;
  if (e.target.closest(".hoverq")) return clearTimeout(hover_timer);
  if (!PP.setting_get(state, "help.button")) return;
  const el = e.target.closest(HELP_TARGETS);
  if (!el || help_is_own(el)) return;
  clearTimeout(hover_timer);
  if (el === hover_el && ui.hover_help) return;
  hover_el = el;
  const box = el.getBoundingClientRect();
  PP.ui_set(() => ({
    hover_help: { x: Math.min(box.right - 12, innerWidth - 24), y: Math.max(box.top - 8, 2) },
  }));
});
addEventListener("pointerout", (e) => e.pointerType === "mouse" && hover_hide());
// Any press hides it at once (what it pointed at may be gone after the redraw).
addEventListener(
  "pointerdown",
  (e) =>
    !e.target.closest(".hoverq") &&
    PP.ui_get() &&
    PP.ui_get().hover_help &&
    PP.ui_set(() => ({ hover_help: null })),
  true,
);

const hover_render = (ui) =>
  ui.hover_help
    ? html`<button
        class="hoverq"
        aria-label="What is this?"
        title="What is this?"
        style=${`left:${ui.hover_help.x}px;top:${ui.hover_help.y}px`}
        onClick=${(e) => {
          e.stopPropagation();
          if (hover_el && hover_el.isConnected) help_open(hover_el);
        }}
      >
        ?
      </button>`
    : null;

// ---------- selecting text ----------
// Selection is Android's own (long press, handles, its menu): the app adds no gestures on text,
// and while text in the chat is selected nothing is redrawn or scrolled under it; the redraw
// waits until the selection goes.

const selecting = () => {
  const sel = getSelection();
  const chat = document.getElementById("chat");
  return !!(sel && !sel.isCollapsed && sel.anchorNode && chat && chat.contains(sel.anchorNode));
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
  if (ui.help_card) return close({ help_card: null });
  if (ui.help) return close({ help: false });
  if (ui.tour) return close({ tour: null });
  if (ui.menu) return close({ menu: false });
  if (ui.sheets.length) {
    PP.sheet_close();
    return true;
  }
  if (PP.iske_layer_close()) return true;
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

addEventListener("keydown", (e) => {
  if (e.key === "Escape") return back_run() && e.preventDefault();
  if (e.key === "F3") {
    e.preventDefault();
    return PP.command_run("find");
  }
  const name = key_name(e);
  if (["ArrowUp", "Enter"].includes(name)) return; // the message box's own keys
  // In a text box, undo and redo are the text's own.
  if (
    ["Ctrl+Z", "Ctrl+Shift+Z", "Ctrl+Y"].includes(name) &&
    e.target.closest("input, textarea, [contenteditable]")
  )
    return;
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

// Whether you've scrolled up from the chat's bottom (ui.scrolled_up; drawn again only when it flips).
addEventListener(
  "scroll",
  (e) => {
    if (e.target.id !== "chat") return;
    const at_bottom = e.target.scrollHeight - e.target.scrollTop - e.target.clientHeight < 40;
    if (!!PP.ui_get().scrolled_up === at_bottom) PP.ui_set(() => ({ scrolled_up: !at_bottom }));
  },
  true,
);

const dialog_render = (state) => {
  const d = state.ui.dialog;
  const run = (choice) => {
    const value = document.getElementById("dialog-value")?.value ?? "";
    PP.ui_set(() => ({ dialog: null }));
    PP.command_run(d.command, { ...(d.data || {}), value, choice });
  };
  return html`<div class="layer dialog">
    <div class="scrim" onClick=${() => PP.ui_set(() => ({ dialog: null }))}></div>
    <section class="sheet" role="dialog" aria-label=${d.title}>
      <h2>${d.title}</h2>
      ${
        d.choices
          ? null
          : html`<input
            class="field"
            id="dialog-value"
            ref=${PP.focus_ref}
            value=${d.value}
            onKeyDown=${(e) => e.key === "Enter" && run()}
          />`
      }
      <div class="chips">
        <button class="pill" onClick=${() => PP.ui_set(() => ({ dialog: null }))}>Cancel</button>
        ${(d.choices || [[undefined, d.ok]]).map(
          ([choice, label]) =>
            html`<button class="pill on" key=${label} onClick=${() => run(choice)}>
              ${label}
            </button>`,
        )}
      </div>
    </section>
  </div>`;
};

const banners_render = (state) => [
  state.app.safe_mode
    ? html`<div class="banner" key="safe">
        Safe mode: only the app's own plugins.${state.app.failed ? ` ${state.app.failed}` : ""}
        <button class="pill" onClick=${() => PP.call_try("app_start", { mode: "normal" })}>
          Leave
        </button>
      </div>`
    : null,
  ...state.plugins
    .filter((p) => p.status === "failed")
    .map(
      (p) => html`<div class="banner" key=${p.id}>${p.manifest.name} didn't load: ${p.error}</div>`,
    ),
];

const screen_render = (state) => {
  const ui = state.ui;
  if (!state.config) return html`<p style="padding:24px">Starting…</p>`;
  // Settings › Look › "Iske screen" (preview, not tested): Iske draws the chat and the drawer.
  const iske = PP.setting_get(state, "look.iske_screen") && !ui.site_view.open;
  const main = iske
    ? html`<div id="iske-host" class="iske-host" key="iske"></div>`
    : ui.site_view.open
      ? PP.site_bar_render(state)
      : html`${PP.header_render(state)}${
          ui.menu ? PP.provider_menu_render(state) : null
        }${PP.chat_render(state)}${PP.new_reply_render(state)}
      ${PP.composer_render(state)}`;
  return html`${banners_render(state)}${main} ${ui.drawer && !iske ? PP.drawer_render(state) : null}
    ${ui.sheets.length ? PP.sheet_render(state) : null}
    ${state.changes.length ? PP.change_render(state) : null}
    ${ui.dialog ? dialog_render(state) : null} ${ui.tour ? tour_render(state) : null}
    ${ui.help || ui.help_card ? help_render(state) : null} ${hover_render(ui)}
    <div class="toasts">
      ${ui.toasts.map((t) => {
        // A tap closes it (a "Reply ready" opens its chat); its button does its action. Only the
        // text is announced, never the buttons.
        const close = () => PP.ui_set((ui) => ({ toasts: ui.toasts.filter((x) => x.id !== t.id) }));
        const tap = () => {
          close();
          if (t.open) PP.chat_open(t.open);
        };
        return html`<div class=${`toast${t.error ? " error" : ""}${t.action ? " act-toast" : ""}`} key=${t.id} onClick=${tap}>
          <span role="status">${t.text}</span>
          ${
            t.action
              ? html`<button class="ta" onClick=${(e) => {
                  e.stopPropagation();
                  close();
                  PP.command_run(t.action.command);
                }}>${t.action.label}</button>`
              : null
          }
        </div>`;
      })}
    </div>`;
};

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

// After drawing: stay at the bottom, light up the guide's part, and keep the site view's place.
const after_draw = (state) => {
  // A change to the draft from elsewhere goes into the box (typing is already there).
  const box = document.getElementById("message");
  if (box) PP.box_sync(box, PP.draft_get(state).text);
  const chat = document.getElementById("chat");
  // A chat just opened shows its newest message; then it follows only when you're at the bottom.
  if (chat && state.ui.bottom) {
    chat.scrollTop = chat.scrollHeight;
    PP.ui_set(() => ({ bottom: false, scrolled_up: false }));
  } else if (chat && !state.ui.scrolled_up && PP.setting_get(state, "look.stay_at_bottom"))
    chat.scrollTop = chat.scrollHeight;
  document.querySelectorAll(".lit").forEach((el) => el.classList.remove("lit"));
  if (state.ui.tour)
    document
      .querySelector(GUIDES.find((g) => g.id === state.ui.tour.id).stages[state.ui.tour.at][0])
      ?.classList.add("lit");
  // A control Find pointed to: lit up and brought into view for a moment.
  if (state.ui.lit) {
    const el = [...document.querySelectorAll(".sheet [data-lit]")].find(
      (x) => x.dataset.lit === state.ui.lit,
    );
    if (el) {
      el.classList.add("hl");
      el.scrollIntoView({ block: "center" });
      setTimeout(() => el.classList.remove("hl"), 2600);
    }
    PP.ui_set(() => ({ lit: null }));
  }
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
    if (!state.config) return preact.render(screen_render(state), root);
    theme_set(state);
    preact.render(screen_render(state), root);
    after_draw(state);
    failure_new_open(state);
    PP.iske_screen_set(state);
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
  functions: { GUIDES, tour_start, screen_render },
  calls: {
    back_pressed: (data) => ({
      handled: data && data.key === "Alt+S" ? site_view_open() : back_run(),
    }),
  },
  events: { share_received, reply_changed, page_changed: page_logged },
});
