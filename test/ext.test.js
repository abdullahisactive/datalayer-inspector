// Loads the unpacked extension in Chromium, serves a fake shop page, and checks what the popup reports.
// Needs: npm i && npx playwright install chromium
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ext = join(fileURLToPath(import.meta.url), "..", "..");
let server, base, ctx, dir, worker;

const pages = {
  "/early": `<!doctype html><title>shop</title><script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){ dataLayer.push(arguments); }
    dataLayer.push({ event: "page_view" });
    const order = { event: "purchase", ecommerce: { transaction_id: "T-1", value: 50, currency: "USD", items: [{ item_id: "a", price: 25, quantity: 2 }] } };
    dataLayer.push(order);
    dataLayer.push(order); // duplicate fire
  </script>`,
  "/gtag": `<!doctype html><title>shop</title><script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){ dataLayer.push(arguments); }
    gtag("event", "purchase", { transaction_id: "G-9", value: 20, currency: "EUR", items: [{ price: 20, quantity: 1 }] });
  </script>`,
  "/clean": `<!doctype html><title>shop</title><script>
    window.dataLayer = [{ event: "page_view" }];
    window.dataLayer.push({ event: "purchase", ecommerce: { transaction_id: "C-1", value: 10, currency: "USD", items: [{ price: 10, quantity: 1 }] } });
  </script>`,
  "/none": `<!doctype html><title>blog</title><p>no tracking here</p>`,
};

before(async () => {
  server = createServer((req, res) => {
    const body = pages[req.url.split("?")[0]];
    res.writeHead(body ? 200 : 404, { "content-type": "text/html" }).end(body || "nope");
  }).listen(0);
  base = `http://localhost:${server.address().port}`;
  dir = await mkdtemp(join(tmpdir(), "dli-"));
  ctx = await chromium.launchPersistentContext(dir, {
    channel: "chromium",
    headless: true,
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  });
  worker = ctx.serviceWorkers()[0] || (await ctx.waitForEvent("serviceworker"));
});
after(async () => {
  await ctx?.close();
  server?.close();
  if (dir) await rm(dir, { recursive: true, force: true });
});

// Opens the shop page, then the popup (as a normal tab, pointed at the shop tab) and returns its text.
async function inspect(path) {
  const shop = await ctx.newPage();
  const errors = [];
  shop.on("pageerror", (e) => errors.push(e.message));
  await shop.goto(base + path);
  await shop.waitForTimeout(400);
  // Without the "tabs" permission tab.url is hidden; the shop tab was just opened, so it has the highest id.
  const tabId = await worker.evaluate(async () => Math.max(...(await chrome.tabs.query({})).map((t) => t.id)));
  const id = new URL(worker.url()).host;
  const popup = await ctx.newPage();
  await popup.goto(`chrome-extension://${id}/src/popup.html?tabId=${tabId}`);
  await popup.waitForTimeout(300);
  return { shop, popup, errors, tabId };
}

test("flags a duplicate purchase fired before the page finished loading", async () => {
  const { popup, errors } = await inspect("/early");
  const status = await popup.locator("#status").innerText();
  assert.match(status, /2 purchase events/);
  assert.match(status, /1 error/);
  assert.match(await popup.locator("#findings").innerText(), /duplicate_purchase/);
  assert.match(await popup.locator("#count").innerText(), /3 events/);
  assert.deepEqual(errors, []);
});

test("reads gtag() calls, which are pushed as arguments objects", async () => {
  const { popup } = await inspect("/gtag");
  assert.match(await popup.locator("#status").innerText(), /1 purchase event: no problems/);
});

test("a clean purchase on a pre-built dataLayer array reports no problems", async () => {
  const { popup } = await inspect("/clean");
  assert.match(await popup.locator("#status").innerText(), /no problems found/);
  assert.equal(await popup.locator("#events li.purchase").count(), 1);
});

test("a page with no dataLayer shows an empty state and the page still works", async () => {
  const { popup, shop, errors } = await inspect("/none");
  assert.match(await popup.locator("#status").innerText(), /No dataLayer events/);
  assert.equal(await shop.locator("p").innerText(), "no tracking here");
  assert.deepEqual(errors, []);
});

test("the toolbar badge shows the error count", async () => {
  const { tabId } = await inspect("/early");
  const text = await worker.evaluate((id) => chrome.action.getBadgeText({ tabId: id }), tabId);
  assert.equal(text, "1");
});

test("Clear empties the list", async () => {
  const { popup } = await inspect("/early");
  await popup.click("#clear");
  await popup.waitForTimeout(300);
  assert.match(await popup.locator("#status").innerText(), /No dataLayer events/);
});

test("the page's own dataLayer behaves normally (push returns length, array intact)", async () => {
  const shop = await ctx.newPage();
  await shop.goto(base + "/clean");
  const r = await shop.evaluate(() => ({ len: window.dataLayer.push({ event: "x" }), n: window.dataLayer.length, arr: Array.isArray(window.dataLayer) }));
  assert.deepEqual(r, { len: 3, n: 3, arr: true });
});
