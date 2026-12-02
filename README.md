# dataLayer Inspector

A small Chrome extension (Manifest V3) that records every `dataLayer.push()` and `gtag()` call on the page you are looking at, and tells you if the purchase events are wrong: fired twice, missing an order id, missing a currency, or with a total that does not match the items.

It uses the same audit rules as [purchase-audit](https://github.com/abdullahisactive/purchase-audit).

## What it does

- Hooks `window.dataLayer` before the page's scripts run, so events fired during page load are not missed. It also picks up anything already in the array.
- Lists every event in the popup, with purchase events marked.
- Shows a red badge with the error count on the toolbar icon, or a green `OK` when purchases were seen and look right.
- Copies the captured events as JSON, ready to paste into purchase-audit.

## What it does not do

- It does not send anything anywhere. There is no network code, no analytics, no remote files. Events are kept in the tab's memory and are gone when the tab closes.
- It does not change what the page sends. The page's `dataLayer.push` still runs and returns as normal.
- It cannot tell whether Google Analytics actually received an event, only that the page pushed it. Use GA4 DebugView for that.
- It does not run on `chrome://` pages or the Chrome Web Store.

## Install (unpacked)

1. Clone this repo.
2. Open `chrome://extensions`, switch on **Developer mode**.
3. Click **Load unpacked** and choose this folder.
4. Open a shop, reload the page, click the toolbar icon.

Pages that were already open when you installed it need a reload.

## Permissions

None requested. The extension runs a content script on `http` and `https` pages, which is how it can see the dataLayer, and asks for no API permissions.

## Rules checked

`duplicate_purchase`, `missing_transaction_id`, `missing_value`, `value_not_numeric`, `missing_currency`, `bad_currency`, `non_positive_value`, `value_mismatch`. The details are in the [purchase-audit README](https://github.com/abdullahisactive/purchase-audit#readme).

## Develop

```
npm install
npx playwright install chromium
npm test
```

The tests load the unpacked extension in Chromium, serve a fake shop page, and check the popup and the badge. `npm run sync` copies the latest audit core from `../purchase-audit`. `npm run icons` regenerates the toolbar icons.

## Licence

MIT. By [Abdullah Al Akhzar](https://abdullahisactive.com).
