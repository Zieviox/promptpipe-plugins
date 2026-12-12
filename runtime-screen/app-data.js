"use strict";
// The rest of screen.layout's data: the banners (safe mode, a plugin that didn't load), the
// newest toast, the dialog, an outside change, and the site view's rows. Typed text the app keeps
// for a field (ui.typed) wins over the record's, so a redraw never undoes what you're typing.
// NOT TESTED, up for refinement (Gtex 2026-11-29: all PP UI on Iske, rushed for the release).

const typed_get = (state, key, fallback) => {
  const typed = state.ui.typed || {};
  return key in typed ? typed[key] : fallback;
};

const app_texts_get = (state) => {
  const failed = state.plugins.filter((p) => p.status === "failed");
  return {
    SAFE_TEXT: `Safe mode: only the app's own plugins.${state.app.failed ? ` ${state.app.failed}` : ""}`,
    FAILED_TEXT: failed.map((p) => `${p.manifest.name} didn't load: ${p.error}`).join("\n"),
    VERSION: state.app.version || "?",
  };
};

const toast_get = (state) => {
  const t = state.ui.toasts[state.ui.toasts.length - 1];
  if (!t) return { TEXT: "", ACTION: "", OPEN: false, ID: "" };
  return { ID: t.id, TEXT: t.text, ACTION: t.action ? t.action.label : "", OPEN: !!t.open };
};

// A dialog: a name to type (VALUE), or choices; OK and Cancel.
const dialog_get = (state) => {
  const d = state.ui.dialog;
  if (!d)
    return {
      TITLE: "",
      HEAD: "",
      BODY: "",
      LABEL: "",
      VALUE: "",
      CHOICES: [],
      OK: "",
      CHOOSE: false,
    };
  return {
    TITLE: d.title,
    HEAD: d.choices ? "" : d.title,
    BODY: d.choices ? d.title : "",
    LABEL: d.label || "Name",
    VALUE: typed_get(state, "dialog", d.value || ""),
    CHOICES: (d.choices || []).map(([value, label]) => ({ NAME: label, VALUE: value })),
    OK: d.ok || "OK",
    CHOOSE: !!d.choices,
  };
};

const change_get = (state) => {
  const change = state.changes[0];
  return { TEXT: change ? `${change.path} changed since the app last wrote it.` : "" };
};

// The site view's pages as tabs: the linked chat's name (numbered when two share one), its dot.
const page_names_get = (state) => {
  const seen = {};
  return state.pages.map((p) => {
    const chat = state.chats.find((c) => c.site_url && p.url.startsWith(c.site_url));
    const name = chat ? chat.name : "Not linked";
    seen[name] = (seen[name] || 0) + 1;
    return seen[name] > 1 ? `${name} · ${seen[name]}` : name;
  });
};

const page_dot_get = (p) => (p.status === "ready" ? "ready" : p.status === "busy" ? "busy" : "off");

const page_shown_get = (state) =>
  state.pages.find((p) => p.id === state.ui.site_view.page) || state.pages[0] || null;

// The pages as the site view's tabs: name, state dot, and whether a chat is linked to it.
const site_pages_get = (state) => {
  const names = page_names_get(state);
  return state.pages.map((p, i) => ({
    ID: p.id,
    NAME: names[i],
    STATE: page_dot_get(p),
    LINKED: state.chats.some((c) => c.site_url && p.url.startsWith(c.site_url)),
  }));
};

// "AI page · DeepSeek" for a provider's page; another plugin's page (a card site, D44) says its
// site: "Character card · chub.ai".
const page_title_get = (plugin, page) => {
  if (!plugin) return "AI page";
  const provider = !!plugin.manifest.provider;
  return provider
    ? `AI page · ${plugin.manifest.name}`
    : `${plugin.manifest.name} · ${PP.site_name_get(page.url)}`;
};

const site_view_get = (state) => {
  const shown = page_shown_get(state);
  const names = page_names_get(state);
  const plugin = shown && state.plugins.find((p) => p.id === shown.provider);
  const linked = shown && state.chats.find((c) => c.site_url && shown.url.startsWith(c.site_url));
  return {
    TITLE: page_title_get(plugin, shown),
    PILL: ["Provider settings"],
    PAGES: state.pages.map((p, i) => ({ ID: p.id, NAME: names[i], STATE: page_dot_get(p) })),
    PAGE: shown ? names[state.pages.indexOf(shown)] : "",
    URL: shown ? typed_get(state, `url:${shown.id}`, shown.url) : "",
    NONE: !shown,
    LINKED: !!linked,
    LINK_TEXT: linked ? `Linked to chat: ${linked.name}` : "",
    HOST: shown ? `${PP.site_name_get(shown.url)}: the site's own page shows below.` : "",
  };
};

const app_data_get = (state) => ({
  APP: app_texts_get(state),
  TOAST: toast_get(state),
  DIALOG: dialog_get(state),
  CHANGE: change_get(state),
  SV: site_view_get(state),
  FIND: PP.find_data_get(state),
});

PP.plugin_set({ functions: { app_data_get, typed_get, page_shown_get, site_pages_get } });
