/*
 * Injected into every page of the bundled app by scripts/prepare-app.mjs.
 * The app runs in an iframe inside a VS Code webview, where the clipboard and new
 * windows are not available; this hands both to the extension through the parent frame.
 * Outside an iframe (the app opened in a plain browser) it does nothing.
 */
(function () {
  if (window.parent === window) return;

  function send(msg) {
    window.parent.postMessage(Object.assign({ source: "m3e-app" }, msg), "*");
  }

  var clip = navigator.clipboard || {};
  try {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: Object.assign(Object.create(Object.getPrototypeOf(clip) || Object.prototype), clip, {
        writeText: function (text) {
          send({ type: "clipboard", text: String(text) });
          return Promise.resolve();
        },
      }),
    });
  } catch (e) {}

  window.open = function (url) {
    if (url) send({ type: "openExternal", url: new URL(String(url), location.href).href });
    return null;
  };

  document.addEventListener(
    "click",
    function (ev) {
      var a = ev.target && ev.target.closest ? ev.target.closest("a[href]") : null;
      if (!a) return;
      var url = new URL(a.getAttribute("href"), location.href);
      if (url.origin === location.origin && a.target !== "_blank") return;
      ev.preventDefault();
      send({ type: "openExternal", url: url.href });
    },
    true
  );
})();
