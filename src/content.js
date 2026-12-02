// Isolated-world content script: collects what inject.js reports, keeps it for the popup and updates
// the toolbar badge. Nothing leaves the browser.
const events = [];
let auditModule;

const loadAudit = () => (auditModule ??= import(chrome.runtime.getURL("src/audit.js")));

let timer;
function scheduleBadge() {
  clearTimeout(timer);
  timer = setTimeout(async () => {
    try {
      const { audit } = await loadAudit();
      const r = audit(events.map((e) => e.data));
      const errors = r.findings.filter((f) => f.level === "error").length;
      chrome.runtime.sendMessage({ type: "badge", purchases: r.purchases, errors });
    } catch {
      /* extension reloaded while the page was open */
    }
  }, 150);
}

window.addEventListener("message", (e) => {
  if (e.source !== window || !e.data || e.data.source !== "dli") return;
  events.push({ t: Date.now(), data: e.data.event });
  if (events.length > 2000) events.shift();
  scheduleBadge();
});

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg && msg.type === "get") reply({ events, url: location.href });
  if (msg && msg.type === "clear") { events.length = 0; scheduleBadge(); reply({ ok: true }); }
});
