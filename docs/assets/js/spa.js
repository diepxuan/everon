/* everon.site — SPA router (không reload trang).
 *
 * Mục tiêu: chuyển trang nội bộ KHÔNG reload — giữ header/footer/CSS đã tải,
 * giảm nháy trắng, giữ vị trí cuộn khi bấm Back.
 *
 * Nguyên tắc:
 *   1. KHÔNG phá SEO. Mọi URL vẫn là trang HTML thật (460 trang build sẵn).
 *      Router chỉ tăng tốc điều hướng, không thay thế HTML tĩnh.
 *   2. Progressive enhancement: JS lỗi/tắt -> link vẫn là <a href> thật,
 *      hoạt động như MPA bình thường.
 *   3. Chỉ hoán đổi <main>, cập nhật <head> (title/meta/canonical/body[data-page]).
 *
 * Cách hoạt động:
 *   click link nội bộ -> fetch HTML đích (cache) -> parse -> đổi title/meta/
 *   canonical -> thay <main> -> pushState -> chạy lại EveronAPI.bootPage().
 */
(function () {
  "use strict";

  var CACHE = new Map(); /* url -> { mainHTML, head: [{tag,attrs}], bodyPage, title } */
  var PREFETCHED = new Set();
  var currentUrl = location.href;
  var STARTED = false;

  /* Head element nào được router quản lý khi chuyển trang. */
  var MANAGED_SEL = [
    'link[rel="canonical"]',
    'meta[name="description"]',
    'meta[property="og:url"]',
    'meta[property="og:title"]',
    'meta[property="og:description"]',
    'meta[name="robots"]'
  ].join(",");

  function isInternalLink(a) {
    if (!a || !a.getAttribute) return false;
    if (a.target && a.target !== "_self") return false;
    if (a.hasAttribute("download")) return false;
    var href = a.getAttribute("href");
    if (!href) return false;
    if (href.indexOf("mailto:") === 0 || href.indexOf("tel:") === 0) return false;
    if (href.indexOf("#") === 0) return false;
    var u;
    try { u = new URL(a.href, location.href); } catch (e) { return false; }
    if (u.origin !== location.origin) return false;
    /* Chỉ xử lý HTML: bỏ qua file tải, ảnh, xml... */
    if (/\.(pdf|zip|jpg|jpeg|png|webp|svg|ico|xml|txt|json)$/i.test(u.pathname)) return false;
    return true;
  }

  function parsePage(html, url) {
    var doc = new DOMParser().parseFromString(html, "text/html");
    var main = doc.querySelector("main#app") || doc.querySelector("main");
    if (!main) return null;
    var head = [];
    doc.querySelectorAll(MANAGED_SEL).forEach(function (el) {
      var attrs = {};
      for (var i = 0; i < el.attributes.length; i++) {
        attrs[el.attributes[i].name] = el.attributes[i].value;
      }
      head.push({ tag: el.tagName.toLowerCase(), attrs: attrs });
    });
    return {
      url: url,
      mainHTML: main.innerHTML,
      /* __CATEGORY__ / __SKU__ nằm trong <head> (extraHead của template),
         không nằm trong <main> -> phải giữ cả document để đọc. */
      globals: html,
      head: head,
      bodyPage: doc.body ? doc.body.getAttribute("data-page") || "" : "",
      title: doc.title || ""
    };
  }

  function applyHead(page) {
    if (!page) return;
    if (page.title) document.title = page.title;
    /* Gỡ các thẻ cũ thuộc diện quản lý, rồi thêm thẻ của trang mới. */
    Array.prototype.slice.call(document.querySelectorAll(MANAGED_SEL)).forEach(function (el) {
      el.parentNode.removeChild(el);
    });
    page.head.forEach(function (h) {
      var el = document.createElement(h.tag);
      Object.keys(h.attrs).forEach(function (k) { el.setAttribute(k, h.attrs[k]); });
      document.head.appendChild(el);
    });
  }

  function updateBody(page) {
    if (page.bodyPage) document.body.setAttribute("data-page", page.bodyPage);
    /* __CATEGORY__ / __SKU__ do HTML đích khai báo trong <script>; router lấy
       lại từ đó để app.js render đúng trang. */
    var src = page.globals || page.mainHTML || "";
    var m = /window\.__CATEGORY__\s*=\s*("([^"]*)"|'([^']*)')/.exec(src);
    if (m) window.__CATEGORY__ = m[2] || m[3];
    else delete window.__CATEGORY__;
    var k = /window\.__SKU__\s*=\s*("([^"]*)"|'([^']*)')/.exec(src);
    if (k) window.__SKU__ = k[2] || k[3];
    else delete window.__SKU__;
  }

  function swapContent(page) {
    var main = document.querySelector("main#app") || document.querySelector("main");
    if (!main) return false;
    main.innerHTML = page.mainHTML;
    return true;
  }

  function announceFocus() {
    var main = document.querySelector("main#app") || document.querySelector("main");
    if (!main) return;
    if (!main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1");
    try { main.focus({ preventScroll: true }); }
    catch (e) { try { main.focus(); } catch (e2) {} }
  }

  /* Gọi lại app.js sau khi hoán đổi <main>. */
  function reboot() {
    var ui = window.EveronUI;
    if (ui && ui.closeDrawerIfOpen) ui.closeDrawerIfOpen();
    if (ui && ui.reboot) ui.reboot();
  }

  function navigate(url, opts) {
    opts = opts || {};
    var push = opts.push !== false;
    if (url === currentUrl) return Promise.resolve();

    return getPage(url)
      .then(function (page) {
        if (!page) { location.href = url; return; }
        if (push) history.replaceState({ scrollY: window.scrollY }, "", currentUrl);
        applyHead(page);
        updateBody(page);
        if (!swapContent(page)) { location.href = url; return; }
        if (push) history.pushState({ scrollY: 0 }, "", url);
        currentUrl = url;
        if (push) announceFocus();
        if (push) window.scrollTo(0, 0);
        reboot();
        document.dispatchEvent(new CustomEvent("ev:navigate", { detail: { url: url } }));
      })
      .catch(function () {
        /* Lỗi bất kỳ: fallback điều hướng thật, không để user kẹt. */
        location.href = url;
      });
  }

  function getPage(url) {
    if (CACHE.has(url)) return Promise.resolve(CACHE.get(url));
    return fetch(url, { credentials: "same-origin", cache: "no-cache" })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.text();
      })
      .then(function (html) {
        var page = parsePage(html, url);
        if (page) CACHE.set(url, page);
        return page;
      });
  }

  /* Prefetch khi hover (desktop) hoặc khi link vào viewport (mobile). */
  function prefetch(url) {
    if (!url || PREFETCHED.has(url) || CACHE.has(url)) return;
    PREFETCHED.add(url);
    var link = document.createElement("link");
    link.rel = "prefetch";
    link.href = url;
    link.as = "document";
    document.head.appendChild(link);
  }

  function onClick(e) {
    if (e.defaultPrevented || e.button !== 0) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!isInternalLink(a)) return;
    var u = new URL(a.href, location.href);
    /* hash-only: để trình duyệt xử lý */
    if (u.hash && u.pathname === location.pathname && u.search === location.search) return;
    e.preventDefault();
    navigate(u.href);
  }

  function onPopState(e) {
    var url = location.href;
    if (url === currentUrl) return;
    getPage(url)
      .then(function (page) {
        if (!page) { location.reload(); return; }
        applyHead(page);
        updateBody(page);
        swapContent(page);
        currentUrl = url;
        var y = e && e.state && typeof e.state.scrollY === "number" ? e.state.scrollY : 0;
        /* reboot() render lại <main> BẤT ĐỒNG BỘ (loadData().then(...)), nên
           gọi scrollTo() ngay sau đó là cuộn trên layout CŨ -> lệch vài trăm px
           khi trang mới ngắn/dài hơn. Cách đúng: chờ reboot xong (nó trả
           Promise), rồi cuộn trong requestAnimationFrame để layout + ảnh eager
           đã ổn định; cuộn lại lần 2 sau khi ảnh lazy tải xong nếu còn lệch. */
        Promise.resolve(reboot())
          .then(function () {
            return new Promise(function (resolve) {
              requestAnimationFrame(function () {
                requestAnimationFrame(function () {
                  window.scrollTo(0, y);
                  resolve();
                });
              });
            });
          })
          .then(function () {
            /* Ảnh lazy làm chiều cao trang tăng sau khi cuộn -> chỉnh lại 1 lần
               nếu vị trí thực tế lệch quá 8px so với ý định. */
            if (Math.abs(window.scrollY - y) > 8) window.scrollTo(0, y);
          });
      })
      .catch(function () { location.reload(); });
  }

  function onMouseOver(e) {
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!isInternalLink(a)) return;
    prefetch(a.href);
  }

  function start() {
    if (STARTED) return;
    STARTED = true;
    document.addEventListener("click", onClick);
    document.addEventListener("mouseover", onMouseOver);
    window.addEventListener("popstate", onPopState);
  }

  window.EveronRouterSPA = { navigate: navigate, start: start, prefetch: prefetch };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
