"use strict";
// The screen's helpers every part uses: the UI part of the State, toasts, calls and record
// changes whose failure becomes a toast, and the app's own dialogs (plain data in the State,
// drawn by Iske, see screen.layout). The Preact helpers (htm, icons, rows, SortableJS) are gone.
// NOT TESTED, up for refinement (Gtex 2026-11-29: all PP UI on Iske, rushed for the release).

const ui_get = () => PP.state_get().ui;
// quiet: a note the screen keeps for itself (what it last told the platform, a draw count), which
// nothing on screen shows, so it doesn't draw again.
const ui_set = (change, quiet = false) =>
  PP.state_set((s) => ({ ...s, ui: { ...s.ui, ...change(s.ui) } }), quiet);

// An error's own words, wherever they are: a string, .message (itself maybe an object, as some
// site answers give), or the object written out, never "[object Object]".
const words_of = (e) => {
  if (e == null) return "";
  if (typeof e !== "object") return String(e);
  if (e.message != null) return words_of(e.message);
  if (e.error != null) return words_of(e.error);
  return JSON.stringify(e);
};

// What went wrong, in plain words: the code names it, and the technical text is kept apart
// (the failed message's Details) for whoever fixes a plugin. `site`: the provider's name.
const error_words = (error, site) => {
  const code = (error && error.code) || "";
  const text = words_of(error);
  const name = site || "the site";
  const Name = site || "The site";
  if (
    /isn't in this page's scripts|not connected|reloaded|did not finish loading|isn't ready again/.test(
      text,
    )
  )
    return `${Name} wasn't ready. Try again in a moment.`;
  if (/not supported on this platform/.test(text)) return "That only works in the phone app.";
  if (code === "unavailable")
    return `Couldn't reach ${name}. Check the connection, then try again.`;
  if (code === "deadline_exceeded") return `${Name} took too long to answer.`;
  if (code === "cancelled") return "Stopped.";
  if (code === "internal" || code === "unknown")
    return "Something went wrong in the app. Try again.";
  return text;
};

// A short notice; errors stay longer and say what to do (an `Error` with a page offers Open the
// site and Copy page report where the screen shows them).
// `open`: a chat a tap on the toast opens ("Reply ready").
// `action`: a button on the toast, { label, command } (Undo, Redo). `type`/`detail`: how it goes
// in the log (by default "error" or "notice", without details).
// `type` false: not logged (its own fuller entry is already in the log).
const toast = (text, error, open, action, type, detail) => {
  if (type !== false) PP.log_add(type || (error ? "error" : "notice"), text, detail);
  const id = PP.id_create();
  ui_set((ui) => ({ toasts: [...ui.toasts, { id, text, error, open, action }] }));
  setTimeout(
    () => ui_set((ui) => ({ toasts: ui.toasts.filter((t) => t.id !== id) })),
    error || action ? 7000 : 3500,
  );
};

// Run a call; a failure becomes an error toast instead of an exception.
const call_try = async (name, data, done) => {
  try {
    const result = await PP.call_send(name, data);
    if (done) toast(done);
    return result;
  } catch (error) {
    toast(error_words(error), true);
    return null;
  }
};

// A record operation applied and saved; a failure becomes an error toast.
// Your actions: each can be undone (its commit message is its label); `undo_toast` also shows
// what was done with an Undo button (deleting, moving).
const apply_try = async (operation, message, undo_toast) => {
  try {
    const result = await PP.record_apply(operation, message, message || undefined);
    if (undo_toast) toast(undo_toast, false, null, { label: "Undo", command: "undo" });
    const failed = result && result.commit_error;
    if (failed && failed.code !== "unimplemented")
      toast(
        "Saved, but not added to the history (Logs has why)",
        true,
        null,
        null,
        "history",
        failed.message,
      );
    return result;
  } catch (error) {
    toast(error.message, true);
    return null;
  }
};

// The app's own confirm and text prompt: what OK runs is a command id and its data, so the
// dialog is plain data in the State.
const dialog_open = (dialog) => ui_set(() => ({ dialog: { value: "", ok: "OK", ...dialog } }));

// "Are you sure?" with one button that runs `command` (a run or command id) with `data`.
const confirm_open = (title, label, command, data = {}) =>
  dialog_open({ title, choices: [["yes", label]], command, data });

PP.plugin_set({
  functions: {
    error_words,
    ui_get,
    ui_set,
    toast,
    call_try,
    apply_try,
    dialog_open,
    confirm_open,
  },
});
