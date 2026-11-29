/* everon.site — router SPA (Phase 1).
   Chuyển URL thật (pathname) thành route nội bộ, không dùng framework.
   Alias path ↔ route dùng chung cho app.js và check.mjs.

   Route hiện có (Phase 1 chỉ resolve, chưa render — app.js vẫn render
   theo `data-page` như cũ để không gãy trang đang chạy):
     /                      -> { name: "home" }
     /<slug>/               -> { name: "category", slug }
     /san-pham/<sku>/       -> { name: "detail", sku }
     /san-pham.html?sku=X   -> { name: "detail", sku }   (URL cũ)
     /<trang>.html          -> { name: "page", slug }    (URL cũ)
     khác                   -> { name: "notfound" }

   Quy ước: route slug danh mục lấy từ data/categories.json. Danh sách
   này được sinh vào window.__EVERON_ROUTES__ bởi index.html nếu cần;
   nếu không có thì router nhận mọi slug 1 cấp (an toàn với danh mục mới). */
(function (global) {
  "use strict";

  var HOME = "home";
  var CATEGORY = "category";
  var DETAIL = "detail";
  var PAGE = "page";
  var NOTFOUND = "notfound";

  /* Trang tĩnh dạng .html (giữ URL cũ, Phase 2 chuyển sang /chinh-sach/...). */
  var STATIC_PAGES = [
    "chinh-sach-van-chuyen",
    "chinh-sach-doi-tra",
    "chinh-sach-bao-hanh",
    "chinh-sach-bao-mat",
    "dieu-khoan-dich-vu",
    "huong-dan-mua-hang",
    "cau-hoi-thuong-gap",
    "he-thong-cua-hang"
  ];

  /* Bỏ prefix khi site chạy dưới subpath (GitHub Pages project site). */
  function stripBase(pathname, base) {
    var p = pathname || "/";
    if (!base || base === "/") return p;
    var b = base.replace(/\/+$/, "");
    if (b && p.indexOf(b + "/") === 0) return p.slice(b.length);
    if (p === b) return "/";
    return p;
  }

  function segments(p) {
    return String(p || "/")
      .replace(/^\/+/, "")
      .replace(/\/+$/, "")
      .split("/")
      .filter(Boolean);
  }

  function parseQuery(search) {
    var out = {};
    String(search || "")
      .replace(/^\?/, "")
      .split("&")
      .forEach(function (pair) {
        if (!pair) return;
        var i = pair.indexOf("=");
        var k = i === -1 ? pair : pair.slice(0, i);
        var v = i === -1 ? "" : pair.slice(i + 1);
        try {
          out[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, " "));
        } catch (e) {
          out[k] = v;
        }
      });
    return out;
  }

  function isKnownCategory(slug, knownSlugs) {
    if (!slug) return false;
    if (Array.isArray(knownSlugs) && knownSlugs.length) {
      return knownSlugs.indexOf(slug) !== -1;
    }
    /* Không có danh sách: mọi slug 1 cấp coi là danh mục. */
    return true;
  }

  /* Chuyển pathname + search -> route. Không phụ thuộc DOM. */
  function resolve(pathname, search, base, knownSlugs) {
    var p = stripBase(pathname, base);
    var seg = segments(p);
    var query = parseQuery(search);

    if (seg.length === 0) return { name: HOME, path: p, query: query };

    /* /san-pham/<sku>/ */
    if (seg[0] === "san-pham") {
      if (seg.length >= 2) {
        return { name: DETAIL, sku: decodeURIComponent(seg[1]), path: p, query: query };
      }
      /* /san-pham/ chưa có sku: coi như trang chi tiết rỗng -> notfound */
      return { name: NOTFOUND, path: p, query: query };
    }

    /* /san-pham.html?sku=X (URL cũ, Phase 2 redirect) */
    if (seg.length === 1 && seg[0] === "san-pham.html") {
      var sku = (query.sku || query.slug || "").trim();
      if (sku) return { name: DETAIL, sku: sku, legacy: true, path: p, query: query };
      return { name: NOTFOUND, path: p, query: query };
    }

    /* /<trang>.html (URL cũ) */
    if (seg.length === 1 && /\.html$/.test(seg[0])) {
      var slug = seg[0].replace(/\.html$/, "");
      if (slug === "index") return { name: HOME, path: p, query: query };
      if (STATIC_PAGES.indexOf(slug) !== -1) {
        return { name: PAGE, slug: slug, legacy: true, path: p, query: query };
      }
      return { name: NOTFOUND, path: p, query: query };
    }

    /* /<slug>/ — danh mục */
    if (seg.length === 1 && isKnownCategory(seg[0], knownSlugs)) {
      return { name: CATEGORY, slug: seg[0], path: p, query: query };
    }

    return { name: NOTFOUND, path: p, query: query };
  }

  /* Sinh URL cho route (dùng ở Phase 2 để thay redirect). */
  function toUrl(route, base) {
    var b = (base || "/").replace(/\/+$/, "");
    if (!route) return b + "/";
    if (route.name === HOME) return b + "/";
    if (route.name === CATEGORY) return b + "/" + route.slug + "/";
    if (route.name === DETAIL) return b + "/san-pham/" + encodeURIComponent(route.sku) + "/";
    if (route.name === PAGE) return b + "/" + route.slug + ".html";
    return b + "/";
  }

  /* Suy route từ thuộc tính data-page của body (dùng cho 22 trang cũ). */
  function fromBodyPage(page, categoryId, search) {
    var query = parseQuery(search);
    if (page === "home") return { name: HOME, query: query };
    if (page === "category") return { name: CATEGORY, slug: categoryId || "bo-chan-ga", query: query };
    if (page === "detail") return { name: DETAIL, sku: (query.sku || "").trim(), query: query };
    return { name: NOTFOUND, query: query };
  }

  var api = {
    HOME: HOME,
    CATEGORY: CATEGORY,
    DETAIL: DETAIL,
    PAGE: PAGE,
    NOTFOUND: NOTFOUND,
    STATIC_PAGES: STATIC_PAGES,
    resolve: resolve,
    toUrl: toUrl,
    fromBodyPage: fromBodyPage,
    parseQuery: parseQuery,
    stripBase: stripBase,
    segments: segments
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.EveronRouter = api;
})(typeof window !== "undefined" ? window : this);
