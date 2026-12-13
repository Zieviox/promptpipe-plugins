"use strict";
// The default routine in a real browser page (Chromium): a stand-in site that answers slowly,
// with a table and thinking, and refuses a message on demand.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const SITE = path.join(__dirname, "..", "runtime-site");
const code = ["vendor/turndown.js", "vendor/turndown-plugin-gfm.js", "routine.js"]
  .map((f) => fs.readFileSync(path.join(SITE, f), "utf8"))
  .join("\n;\n");

const PAGE = `<!doctype html><body>
<div id="chat"></div>
<textarea id="box"></textarea><button id="send">Send</button>
<script>
  const chat = document.getElementById("chat");
  document.getElementById("send").onclick = () => {
    const box = document.getElementById("box");
    const text = box.value; box.value = "";
    chat.insertAdjacentHTML("beforeend", '<div class="you">' + text + '</div>');
    if (text === "refuse") return chat.insertAdjacentHTML("beforeend", '<div class="refusal">Content too long</div>');
    const stop = document.createElement("button"); stop.className = "stop"; stop.textContent = "Stop"; document.body.append(stop);
    const reply = document.createElement("div"); reply.className = "reply"; chat.append(reply);
    const think = document.createElement("div"); think.className = "think"; think.textContent = "Let me think"; reply.before(think);
    let n = 0;
    const timer = setInterval(() => {
      n += 1;
      reply.innerHTML = n < 3 ? "<p>Part " + n + "</p>" : "<p>Done:</p><table><tr><th>a</th><th>b</th></tr><tr><td>1</td><td>2</td></tr></table>";
      if (n === 3) { clearInterval(timer); stop.remove(); }
    }, 300);
  };
</script></body>`;

const provider = {
  id: "fake",
  selectors: {
    input: ["#box"],
    send: ["#send"],
    stop: [".stop"],
    reply: [".reply"],
    user: [".you"],
    thinking: [".think"],
  },
  settle_ms: 400,
};

test("the default routine sends, waits and reads the reply as Markdown (UC1, D5)", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(PAGE);
    const result = await page.evaluate(
      async ({ code, provider }) => {
        const events = [];
        const PP = {
          event_send: (n, d) => events.push(d.progress),
          pause: (ms) => new Promise((r) => setTimeout(r, ms)),
          cancelled: () => false,
          stages: {},
        };
        const own = {
          error_find: () => {
            const r = document.querySelector(".refusal");
            return r ? { text: r.textContent, el: r } : null;
          },
        };
        const stages = new Function("PP", "provider", code)(PP, provider);
        Object.assign(PP.stages, stages, own);
        const answer = await stages.site_send({ text: "hello", limits: {} }, provider);
        let refused = null;
        try {
          await stages.site_send({ text: "refuse", limits: {} }, provider);
        } catch (e) {
          refused = e.message;
        }
        const all = await stages.site_read({ which: "all" }, provider);
        return { answer, events, refused, all, ready: stages.ready_get(provider) };
      },
      { code, provider },
    );
    assert.equal(result.answer.reply, "Done:\n\n| a | b |\n| --- | --- |\n| 1 | 2 |");
    assert.ok(result.events.some((e) => /writing/.test(e)));
    assert.equal(result.refused, "Content too long");
    assert.equal(result.all[0].message, "hello");
    assert.equal(result.ready, true);
  } finally {
    await browser.close();
  }
});

// Gtex 2026-12-13: the AI's plugin or card came back, but nothing could install it. The sites
// draw code blocks without <pre><code>: DeepSeek a <pre> of coloured spans after a banner, Qwen a
// code editor whose lines are placed by their `top` and spaced with no-break spaces.
const CODE_PAGE = `<!doctype html><body>
<div class="reply" id="ds"><p>Here:</p><div class="md-code-block"><div class="banner">json</div>
<pre><span class="t">{</span>"first_mes": <span class="s">"[Hi]"</span>}</pre></div></div>
<div class="reply" id="qw"><div class="monaco-editor"><div class="view-lines">
<div class="view-line" style="top:19px"><span>\u00a0\u00a0"a_b":\u00a01</span></div>
<div class="view-line" style="top:38px"><span>}</span></div>
<div class="view-line" style="top:0px"><span>{</span></div>
</div><textarea>hidden input</textarea></div></div>
<div class="reply" id="md"><pre><code class="language-js">x = 1;</code></pre></div>
</body>`;

test("site code blocks come in as fenced code, as written (D52)", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(CODE_PAGE);
    const read = await page.evaluate(
      ({ code, provider }) => {
        const stages = new Function("PP", "provider", code)({ stages: {} }, provider);
        const md = (id) => stages.reply_format(provider, document.getElementById(id));
        return { ds: md("ds"), qw: md("qw"), md: md("md") };
      },
      { code, provider },
    );
    assert.equal(read.ds, 'Here:\n\njson\n\n```\n{"first_mes": "[Hi]"}\n```');
    assert.equal(read.qw, '```\n{\n  "a_b": 1\n}\n```');
    assert.equal(read.md, "```js\nx = 1;\n```");
  } finally {
    await browser.close();
  }
});

test("a file the site is still uploading after 2 minutes fails the send, nothing typed (N6)", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(
      `${PAGE.replace('<div id="chat">', '<input id="up" type="file"><div class="uploading">Uploading</div><div id="chat">')}`,
    );
    const result = await page.evaluate(
      async ({ code, provider }) => {
        const real = Date.now;
        let skip = 0;
        Date.now = () => real() + (skip += 30000); // the 2 minutes pass in a moment
        const PP = {
          event_send: () => {},
          pause: (ms) => new Promise((r) => setTimeout(r, Math.min(ms, 50))),
          cancelled: () => false,
          stages: {},
        };
        const stages = new Function("PP", "provider", code)(PP, provider);
        Object.assign(PP.stages, stages);
        const file = { name: "notes.txt", mime_type: "text/plain", data: btoa("hi") };
        try {
          await stages.site_send(
            { text: "with a file", limits: {}, attachments: [file] },
            provider,
          );
          return { sent: true };
        } catch (e) {
          const typed = document.getElementById("box").value;
          return {
            code: e.code,
            message: e.message,
            typed,
            mine: document.querySelectorAll(".you").length,
          };
        }
      },
      {
        code,
        provider: {
          ...provider,
          selectors: { ...provider.selectors, upload: ["#up"], uploading: [".uploading"] },
        },
      },
    );
    assert.equal(result.code, "deadline_exceeded");
    assert.match(result.message, /still uploading notes\.txt after 2 minutes/);
    assert.equal(result.typed, "", "nothing was typed");
    assert.equal(result.mine, 0, "nothing was sent");
  } finally {
    await browser.close();
  }
});
