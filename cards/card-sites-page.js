"use strict";
// In a card site's page (D44), handed by the app like a provider's scripts (S9): on a card's page,
// an "Import to PP" button at the bottom right. A tap sends the page's address to the app, which
// reads the card and shows its preview. `PP` is the page's helpers, `provider` the page's
// description from the app ({ card_pages: patterns of a card page's address }).
// M3 extended FAB: 56 high, corner 16, label 14/20 medium, primary container colours.
const ID = "pp-card-import";
const pages = (provider.card_pages || []).map((p) => new RegExp(p));

const button_build = () => {
  const b = document.createElement("button");
  b.id = ID;
  b.type = "button";
  b.textContent = "Import to PP";
  const look =
    "position:fixed;right:16px;bottom:16px;z-index:2147483647;height:56px;min-width:80px;";
  const text = "padding:0 20px;border:0;border-radius:16px;font:500 14px/20px sans-serif;";
  const colour = "background:#d0bcff;color:#21005d;box-shadow:0 3px 6px rgba(0,0,0,.3);";
  b.style.cssText = look + text + colour;
  b.addEventListener("click", () => PP.event_send("card_page_import", { url: location.href }));
  return b;
};

// The button shows on a card's page only; single-page sites change the address without a load.
const button_set = () => {
  const on = pages.some((p) => p.test(location.href));
  const shown = document.getElementById(ID);
  if (on && !shown && document.body) document.body.appendChild(button_build());
  if (!on && shown) shown.remove();
};

if (!window.__pp_cards) {
  window.__pp_cards = true;
  setInterval(button_set, 1000);
  button_set();
}
return {};
