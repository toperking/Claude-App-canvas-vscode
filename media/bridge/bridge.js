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

  /* the language VS Code shows, unless the author has picked one in the app (lib/lang.ts reads m3e:ui) */
  var wantLang = new URLSearchParams(location.search).get("m3eLang");
  if (wantLang) {
    try {
      var ui = JSON.parse(localStorage.getItem("m3e:ui") || "null") || {};
      if (ui.lang !== "zh" && ui.lang !== "en") localStorage.setItem("m3e:ui", JSON.stringify(Object.assign(ui, { lang: wantLang })));
    } catch (e) {}
  }

  /* ---------- file mode: the design is a .m3e file the extension holds ---------- */

  var pending = {};
  var nextId = 1;
  function request(op, payload) {
    return new Promise(function (resolve, reject) {
      var id = nextId++;
      pending[id] = { resolve: resolve, reject: reject };
      send(Object.assign({ type: "host", op: op, reqId: id }, payload || {}));
    });
  }
  window.addEventListener("message", function (ev) {
    if (ev.source !== window.parent) return;
    var d = ev.data;
    if (!d || d.source !== "m3e-ext") return;
    if (d.type === "reload") {
      location.reload();
      return;
    }
    var p = pending[d.reqId];
    if (!p) return;
    delete pending[d.reqId];
    if (d.ok) p.resolve(d.result);
    else p.reject(new Error(d.error || "the file could not be written"));
  });

  /* the page drops the parameter from the address once it opens; the tab keeps it */
  var hostId = new URLSearchParams(location.search).get("m3eHost");
  try {
    if (hostId) sessionStorage.setItem("m3e:host", hostId);
    else hostId = sessionStorage.getItem("m3e:host");
  } catch (e) {}

  if (hostId) {
    var copy = function (v) {
      return v == null ? null : JSON.parse(JSON.stringify(v));
    };
    /* what lib/projects.ts calls a Backend, holding one project: this file */
    window.__m3eHostBackend = function () {
      return request("load").then(function (loaded) {
        var doc = loaded.doc || null;
        var before = loaded.before || null;
        var meta = {
          id: hostId,
          title: doc && typeof doc.title === "string" ? doc.title.trim() : "",
          createdAt: loaded.createdAt || 0,
          updatedAt: loaded.updatedAt || 0,
          edited: doc !== null,
          screens: doc && Array.isArray(doc.frames) ? doc.frames.length : 0,
        };
        var mine = function (id) {
          return id === hostId;
        };
        var other = function () {
          var zh = (wantLang || (navigator.language || "")).toLowerCase().indexOf("zh") === 0;
          return Promise.reject(
            new Error(zh ? "在 VS Code 裡，一個畫布只編輯一個 .m3e 檔。要新的設計請用「M3E: 新增設計檔」。" : "In VS Code a canvas edits one .m3e file. Create a new design with M3E: New Design File.")
          );
        };
        return {
          kind: "idb",
          metas: function () {
            return Promise.resolve([copy(meta)]);
          },
          meta: function (id) {
            return Promise.resolve(mine(id) ? copy(meta) : null);
          },
          doc: function (id) {
            return Promise.resolve(mine(id) ? copy(doc) : null);
          },
          before: function (id) {
            return Promise.resolve(mine(id) ? copy(before) : null);
          },
          write: function (m, parts) {
            if (!m || !mine(m.id)) return other();
            var nextDoc = parts && "doc" in parts ? parts.doc || null : doc;
            var nextBefore = parts && "before" in parts ? parts.before || null : before;
            return request("write", { doc: nextDoc, before: nextBefore }).then(function () {
              meta = copy(m);
              doc = copy(nextDoc);
              before = copy(nextBefore);
            });
          },
          remove: other,
        };
      });
    };
  }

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
