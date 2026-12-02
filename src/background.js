// Shows a toolbar badge: red count of purchase errors, or a grey dot-free "0" when purchases were seen and are clean.
chrome.runtime.onMessage.addListener((msg, sender) => {
  if (!msg || msg.type !== "badge" || !sender.tab) return;
  const tabId = sender.tab.id;
  if (msg.errors > 0) {
    chrome.action.setBadgeBackgroundColor({ tabId, color: "#d93025" });
    chrome.action.setBadgeText({ tabId, text: String(msg.errors) });
  } else if (msg.purchases > 0) {
    chrome.action.setBadgeBackgroundColor({ tabId, color: "#1e8e3e" });
    chrome.action.setBadgeText({ tabId, text: "OK" });
  } else {
    chrome.action.setBadgeText({ tabId, text: "" });
  }
});
