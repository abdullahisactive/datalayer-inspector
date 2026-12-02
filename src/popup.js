import { audit } from "./audit.js";

const $ = (id) => document.getElementById(id);

// ?tabId=123 lets the popup be opened as a normal tab (used by the tests); otherwise use the active tab.
async function targetTab() {
  const q = new URLSearchParams(location.search).get("tabId");
  if (q) return Number(q);
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab && tab.id;
}

async function load() {
  const tabId = await targetTab();
  try {
    return await chrome.tabs.sendMessage(tabId, { type: "get" });
  } catch {
    return null; // no content script (chrome:// page, or the tab was open before the extension was installed)
  }
}

function text(tag, str, cls) {
  const el = document.createElement(tag);
  el.textContent = str;
  if (cls) el.className = cls;
  return el;
}

function label(data) {
  if (Array.isArray(data)) return `${data[0]} ${data[1] ?? ""}`.trim();
  if (data && typeof data === "object") return data.event || (data.ecommerce ? "ecommerce" : "(push)");
  return String(data);
}

async function render() {
  const res = await load();
  const status = $("status");
  const findings = $("findings");
  const list = $("events");
  findings.replaceChildren();
  list.replaceChildren();

  if (!res) {
    status.className = "status warn";
    status.textContent = "Nothing to show. Reload the page after installing the extension, and note it does not run on browser pages.";
    $("count").textContent = "";
    return null;
  }

  const data = res.events.map((e) => e.data);
  $("count").textContent = `${data.length} event${data.length === 1 ? "" : "s"}`;
  const r = audit(data);
  const errors = r.findings.filter((f) => f.level === "error").length;

  if (r.purchases === 0) {
    status.className = "status";
    status.textContent = data.length ? "No purchase events yet." : "No dataLayer events seen on this page yet.";
  } else if (r.findings.length === 0) {
    status.className = "status ok";
    status.textContent = `${r.purchases} purchase event${r.purchases === 1 ? "" : "s"}: no problems found.`;
  } else {
    status.className = errors ? "status bad" : "status warn";
    status.textContent = `${r.purchases} purchase event${r.purchases === 1 ? "" : "s"}: ${errors} error${errors === 1 ? "" : "s"}, ${r.findings.length - errors} warning${r.findings.length - errors === 1 ? "" : "s"}.`;
  }

  for (const f of r.findings) {
    const li = document.createElement("li");
    li.className = f.level;
    li.append(text("strong", `${f.id} (event #${f.index}${f.transaction_id ? `, order ${f.transaction_id}` : ""})`), text("p", f.message));
    findings.append(li);
  }

  const purchaseIdx = new Set();
  data.forEach((d, i) => { if (audit([d]).purchases) purchaseIdx.add(i); });
  data.forEach((d, i) => {
    const li = document.createElement("li");
    if (purchaseIdx.has(i)) li.className = "purchase";
    li.append(text("strong", label(d)), text("code", JSON.stringify(d, null, 1)));
    list.append(li);
  });
  return data;
}

let current = [];
render().then((d) => { current = d || []; });

$("copy").addEventListener("click", async () => {
  await navigator.clipboard.writeText(JSON.stringify(current, null, 2));
  $("copy").textContent = "Copied";
  setTimeout(() => ($("copy").textContent = "Copy as JSON"), 1200);
});
$("clear").addEventListener("click", async () => {
  await chrome.tabs.sendMessage(await targetTab(), { type: "clear" }).catch(() => {});
  current = (await render()) || [];
});
