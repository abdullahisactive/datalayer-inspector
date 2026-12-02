// Runs in the page's own JavaScript world at document_start.
// Wraps window.dataLayer.push (and anything already in it) and posts a copy of every event to the
// extension's isolated content script. It never changes what the page sends.
(() => {
  if (window.__dliHooked) return;
  window.__dliHooked = true;

  const send = (item) => {
    try {
      // Structured clone cannot carry functions or DOM nodes, so round-trip through JSON.
      const src = Object.prototype.toString.call(item) === "[object Arguments]" ? Array.from(item) : item; // gtag() pushes its arguments object
      const copy = JSON.parse(JSON.stringify(src, (k, v) => (typeof v === "function" ? undefined : v)));
      window.postMessage({ source: "dli", event: copy }, window.location.origin);
    } catch (e) {
      /* unserialisable push: skip it rather than break the page */
    }
  };

  const hook = (layer) => {
    if (!Array.isArray(layer) || layer.__dliWrapped) return layer;
    Object.defineProperty(layer, "__dliWrapped", { value: true, enumerable: false });
    layer.forEach(send);
    const original = layer.push;
    layer.push = function () {
      for (const item of arguments) send(item);
      return original.apply(this, arguments);
    };
    return layer;
  };

  // The page (or GTM) creates the array later; intercept the assignment so we hook it either way.
  let current = hook(window.dataLayer);
  Object.defineProperty(window, "dataLayer", {
    configurable: true,
    get: () => current,
    set: (v) => { current = hook(v); },
  });
  if (current === undefined) current = hook([]);
})();
