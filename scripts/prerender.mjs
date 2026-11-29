#!/usr/bin/env node
/* everon.site — prerender HTML tĩnh (SPA Phase 3).
 *
 * Sinh:
 *   san-pham/<sku>/index.html     437 trang chi tiết
 *   sitemap.xml                   458 URL (1 chủ + 12 danh mục + 437 SP + 8 policy)
 *   robots.txt
 *
 * KHÔNG sinh lại 12 trang danh mục và 8 trang policy: chúng đã là HTML
 * tĩnh đầy đủ ở root (Phase 1-2 giữ nguyên). Chỉ trang chi tiết mất SEO
 * vì trước đây phụ thuộc hoàn toàn vào app.js + JS render.
 *
 * Mục đích: bot không chạy JS (hoặc chạy JS kém) vẫn đọc được nội dung.
 * Khi người dùng mở trang, app.js vẫn render lại (progressive enhancement)
 * và router SPA giữ nguyên hành vi hiện tại — HTML này chỉ là "vỏ có sẵn
 * nội dung", không thay thế app.js. Output ghi vào .prerender/ rồi được
 * workflow copy đè lên root trước bước deploy (xem .github/workflows/sync.yml).
 *
 * Chạy: node scripts/prerender.mjs
 * Không cần dependency ngoài (không cheerio/jsdom) — dùng đúng helpers
 * trong app.js qua DOM shim tối giản, giống scripts/check.mjs.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const root = resolve(join(dirname(fileURLToPath(import.meta.url)), ".."));
const read = (p) => readFileSync(join(root, p), "utf8");
const readJSON = (p) => JSON.parse(read(p));

const products = readJSON("data/products.json");
const site = readJSON("data/site.json");
const categories = readJSON("data/categories.json").categories;

const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ESC[c]);
const vnd = (n) => Number(n || 0).toLocaleString("vi-VN") + "đ";

const ORIGIN = "https://everon.site";

/* ---------- helpers dùng chung với app.js ---------- */
function isOOS(p) {
  const vs = p.variants || [];
  if (!vs.length) return true;
  return vs.every((v) => v.status !== "active" || Number(v.stock || 0) <= 0);
}
function displayPriceOfProduct(p) {
  const vs = (p.variants || []).filter((v) => v && v.price && v.price.amount > 0);
  if (!vs.length) return 0;
  return Math.min(...vs.map((v) => v.price.amount));
}
function coverMedia(p) {
  const media = p.media || [];
  return media.find((m) => m.role === "cover") || media[0] || null;
}
/* data/*.json lưu src dạng tương đối từ root site ("assets/img/..."),
   còn trang prerender nằm ở độ sâu 2 (san-pham/<sku>/) -> phải thêm "/"
   để trình duyệt resolve đúng. */
function absSrc(u) {
  if (!u) return "";
  if (/^(https?:|\/|data:)/.test(u)) return u;
  return "/" + u;
}
function localSrc(m) {
  if (!m) return "";
  return absSrc(m.src || m.source_url || "");
}
function fallbackSrc(m) {
  if (!m) return "";
  if (m.src && m.source_url && m.src !== m.source_url) return absSrc(m.source_url);
  return absSrc(m.source_url || m.src || "");
}
function imgHTML(m, alt, extra) {
  if (!m) {
    return '<div class="card-img card-img-missing" role="img" aria-label="' +
      esc(alt) + '"></div>';
  }
  const primary = localSrc(m);
  const fb = fallbackSrc(m);
  return (
    '<img src="' + esc(primary) + '"' +
    (fb && fb !== primary ? ' data-fallback="' + esc(fb) + '"' : "") +
    ' alt="' + esc(alt) + '"' + (extra || "") +
    ' onerror="this.onerror=null;this.src=this.dataset.fallback||\'assets/img/placeholder.svg\';">'
  );
}
function productUrl(p) {
  return "/san-pham/" + encodeURIComponent(p.sku) + "/";
}
function zaloUrl(phone) {
  return "https://zalo.me/" + String(phone || "").replace(/\s/g, "");
}

function cardHTML(p) {
  const coverM = coverMedia(p);
  const oos = isOOS(p) ? '<span class="badge badge-oos">Hết hàng</span>' : "";
  const material = p.attributes && p.attributes.material
    ? "<li><b>Chất liệu:</b> " + esc(p.attributes.material) + "</li>"
    : '<li><b>Chất liệu:</b> <span class="missing">N/A</span></li>';
  const colors = ((p.attributes && p.attributes.colors) || []).join(" / ");
  const setTypes = ((p.attributes && p.attributes.set_types) || []).slice(0, 2).join(" · ");
  const zalo = zaloUrl((site.zalo || [])[0] && site.zalo[0].phone);
  return (
    '<article class="card">' +
    '<a href="' + esc(productUrl(p)) + '" aria-label="' + esc(p.name) + '">' +
    imgHTML(coverM, p.name + " — " + p.sku, ' loading="lazy" width="600" height="600"' + (isOOS(p) ? ' class="oos-img"' : "")) +
    "</a>" + oos +
    '<div class="card-body">' +
    '<h3><a href="' + esc(productUrl(p)) + '">' + esc(p.name) + "</a></h3>" +
    '<p class="sku">Mã: ' + esc(p.sku) + "</p>" +
    '<p class="price">' + vnd(displayPriceOfProduct(p)) + "</p>" +
    '<ul class="attrs">' + material +
    (colors ? "<li><b>Màu:</b> " + esc(colors) + "</li>" : "") +
    (setTypes ? "<li><b>Kiểu bộ:</b> " + esc(setTypes) + "</li>" : "") +
    "</ul>" +
    '<div class="cta">' +
    '<a class="btn btn-zalo" href="' + esc(zalo) + '" target="_blank" rel="noopener">Nhắn Zalo</a>' +
    '<a class="btn btn-ghost" href="' + esc(productUrl(p)) + '">Xem chi tiết</a>' +
    "</div></div></article>"
  );
}

/* ---------- shell dùng chung ---------- */
const CSS_V = "7";
const HEADER = `  <div class="wrap">
    <a class="brand" href="/"><span class="brand-lockup"><img class="brand-logo" src="/assets/img/logo-diep-xuan.svg" alt="Điệp Xuân" width="34" height="35"><span class="brand-text"><strong>EVERON</strong><em>ĐIỆP XUÂN</em></span></span><span>Chăn ga gối đệm chính hãng · Quảng Bình – Quảng Trị</span></a>
    <form class="header-search" action="/bo-chan-ga/" method="get" role="search"><input type="search" name="q" placeholder="Tìm tên hoặc mã sản phẩm…" aria-label="Tìm kiếm sản phẩm"><button type="submit">Tìm</button></form>
    <button class="nav-toggle" id="nav-toggle" type="button" aria-label="Mở menu" aria-expanded="false" aria-controls="main-nav">☰</button>
    <nav class="main-nav" id="main-nav" aria-label="Menu chính">
      <div class="drawer-head">
        <span class="drawer-brand"><img class="brand-logo" src="/assets/img/logo-diep-xuan.svg" alt="Điệp Xuân" width="30" height="31"><span class="drawer-text"><strong>EVERON</strong><em>ĐIỆP XUÂN</em></span></span>
        <button class="nav-close" id="nav-close" type="button" aria-label="Đóng menu">✕</button>
      </div>
      <div class="nav-item" data-menu>
        <a href="/bo-chan-ga/" class="nav-link" id="nav-san-pham" data-menu-toggle aria-haspopup="true" aria-expanded="false">Sản phẩm <span class="caret" aria-hidden="true">▾</span></a>
        <div class="dropdown dropdown-products" id="menu-san-pham" data-menu-panel></div>
      </div>
      <div class="nav-item" data-menu>
        <a href="/bo-chan-ga/" class="nav-link" id="nav-bo-suu-tap" data-menu-toggle aria-haspopup="true" aria-expanded="false">Bộ sưu tập <span class="caret" aria-hidden="true">▾</span></a>
        <div class="dropdown dropdown-links" data-menu-panel>
          <a href="/bo-chan-ga/?collection=everon-2027">Everon 2027</a>
          <a href="/bo-chan-ga/?collection=bst-chan-ga-2022">Bộ chăn ga 2022</a>
          <a href="/bo-chan-ga/?collection=bst-cutie-2027">Cutie 2027</a>
        </div>
      </div>
      <a class="drawer-call" data-hotline data-keep-label href="tel:">Gọi showroom</a>
    </nav>
    <a class="header-call" data-hotline href="tel:">Gọi showroom</a>
  </div>`;

const POLICY_LINKS = [
  ["/chinh-sach-van-chuyen.html", "Chính sách vận chuyển"],
  ["/chinh-sach-doi-tra.html", "Chính sách đổi trả"],
  ["/chinh-sach-bao-hanh.html", "Chính sách bảo hành"],
  ["/chinh-sach-bao-mat.html", "Chính sách bảo mật"],
  ["/dieu-khoan-dich-vu.html", "Điều khoản dịch vụ"],
  ["/huong-dan-mua-hang.html", "Hướng dẫn mua hàng"],
  ["/cau-hoi-thuong-gap.html", "Câu hỏi thường gặp"],
  ["/he-thong-cua-hang.html", "Hệ thống cửa hàng"],
];

function footerHTML() {
  return `<footer class="site-footer">
  <div class="wrap">
    <div class="footer-grid">
      <div>
        <h2><img class="footer-logo-dx" src="/assets/img/logo-diep-xuan.svg" alt="Điệp Xuân" width="360" height="372">Công ty TNHH Điệp Xuân</h2>
        <p>Showroom: 241 Trần Hưng Đạo · MG15 Shophouse Vincom, Lâm Úy — Đồng Hới.</p>
        <p>Nhãn hiệu Everon thuộc Công ty Cổ phần Everpia.</p>
      </div>
      <nav class="footer-policy" aria-label="Chính sách và hỗ trợ">
        <h3>Chính sách &amp; hỗ trợ</h3>
        <ul>
${POLICY_LINKS.map(([h, t]) => `          <li><a href="${h}">${t}</a></li>`).join("\n")}
        </ul>
      </nav>
    </div>
    <div class="footer-bottom">
      <p>©2026 Công ty TNHH Điệp Xuân. GPDKKD 3100349022. Địa chỉ: Khu làng nghề Thuận Đức, Đồng Hới, Quảng Trị.</p>
      <p>Liên hệ: 241 Trần Hưng Đạo, Nam Lý 2, Đồng Hới, Quảng Trị.</p>
    </div>
  </div>
</footer>`;
}

function pageHTML({ title, description, canonical, bodyPage, main, extraHead }) {
  return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(canonical)}">
${extraHead || ""}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="stylesheet" href="/assets/css/style.css?v=${CSS_V}">
<script>window.__ROOT__ = "/"; window.__DATA_BASE__ = "/data/";</script>
</head>
<body data-page="${bodyPage}">
<header class="site-header">
${HEADER}
</header>
<div class="nav-backdrop" id="nav-backdrop" aria-hidden="true"></div>
<main id="app">
${main}
</main>
${footerHTML()}
<script src="/assets/js/router.js"></script>
<script src="/assets/js/views.js"></script>
<script src="/assets/js/app.js"></script>
</body>
</html>
`;
}

/* ---------- trang danh mục ---------- */
function categoryPage(cat) {
  const items = products.filter((p) => (p.category_ids || []).includes(cat.id));
  const title = cat.name + " Everon — " + items.length + " mẫu | Everon Điệp Xuân";
  const description = "Đầy đủ " + items.length + " mẫu " + cat.name +
    " Everon chính hãng tại Đồng Hới, Quảng Bình — giá niêm yết theo hãng, nhắn Zalo đặt hàng.";
  const main = `<div class="wrap">
    <p class="breadcrumb"><a href="/">Trang chủ</a> / ${esc(cat.name)} Everon</p>
    <h1 class="page-title">${esc(cat.name)} Everon</h1>
    <p class="lead">Đầy đủ ${items.length} mẫu ${esc(cat.name)} Everon, giá niêm yết theo hãng. Bấm vào ảnh hoặc tên sản phẩm để xem chi tiết và bảng giá theo kích thước. Sản phẩm hết hàng vẫn hiển thị kèm nhãn “Hết hàng”.</p>
    <p id="load-error" class="empty" style="display:none"></p>
    <div class="filters" role="search">
      <div><label for="filter-q">Tìm theo tên hoặc mã sản phẩm</label><input type="search" id="filter-q" placeholder="Ví dụ: EPM22064, Beech, hoa…" autocomplete="off"></div>
      <div><label for="filter-collection">Bộ sưu tập</label><select id="filter-collection"><option value="">Tất cả bộ sưu tập</option></select></div>
      <div id="filter-type-wrap" style="display:none"><label for="filter-type">Loại sản phẩm</label><select id="filter-type"><option value="">Tất cả</option></select></div>
      <div><label for="filter-stock">Tình trạng</label><select id="filter-stock"><option value="">Tất cả</option><option value="in">Còn hàng</option><option value="out">Hết hàng</option></select></div>
      <div><label for="filter-sort">Sắp xếp</label><select id="filter-sort"><option value="default">Mặc định</option><option value="price-asc">Giá tăng dần</option><option value="price-desc">Giá giảm dần</option><option value="name-asc">Tên A–Z</option></select></div>
    </div>
    <p class="result-count" id="result-count">Hiển thị ${items.length} / ${items.length} sản phẩm — sản phẩm hết hàng vẫn hiển thị kèm nhãn “Hết hàng”.</p>
    <div class="grid" id="product-grid">
${items.map(cardHTML).join("\n")}
    </div>
    <div class="empty" id="empty-state" style="display:none">
      <p><b>Không tìm thấy sản phẩm nào phù hợp.</b></p>
      <p>Thử bỏ bớt bộ lọc hoặc tìm bằng mã sản phẩm khác. Cần tư vấn thêm, nhắn Zalo cho showroom nhé.</p>
      <p><span data-zalo-buttons></span></p>
    </div>
    ${showroomSection()}
  </div>`;
  return pageHTML({
    title,
    description,
    canonical: ORIGIN + "/" + cat.slug + "/",
    bodyPage: "category",
    main,
    extraHead: `<script>window.__CATEGORY__ = ${JSON.stringify(cat.id)};</script>`,
  });
}

function showroomSection() {
  const locs = site.locations || [];
  const cards = locs.map((l) => `        <article class="loc-card">
          <h3>${esc(l.name)}</h3>
          <p><b>Địa chỉ:</b> ${esc(l.address)}</p>
          <p><b>Giờ mở cửa:</b> ${esc(l.hours)} hằng ngày.</p>
          <p><b>Điện thoại:</b> <a href="tel:${esc(String(l.phone).replace(/\s/g, ""))}">${esc(l.phone)}</a> · <a href="${esc(l.maps_url)}" target="_blank" rel="noopener">Xem bản đồ</a></p>${l.rating ? `
          <p><b>Đánh giá:</b> ${String(l.rating).replace(".", ",")}★ (${l.reviews} đánh giá trên Google)</p>` : ""}
        </article>`).join("\n");
  return `<section class="showroom" id="showroom" aria-labelledby="showroom-title">
      <h2 id="showroom-title">Showroom Điệp Xuân — Đồng Hới</h2>
      <div class="loc-grid" data-locations>
${cards}
      </div>
    </section>`;
}

/* ---------- trang chi tiết ---------- */
function variantTableHTML(p) {
  const vs = p.variants || [];
  if (!vs.length) return "";
  const rows = vs.map((v) => {
    const price = v.price && v.price.amount ? vnd(v.price.amount) : "—";
    const stock = v.status === "active" && Number(v.stock || 0) > 0
      ? String(v.stock) + " còn"
      : '<span class="missing">Hết hàng</span>';
    return `        <tr><td>${esc(v.set_type || "")}</td><td>${esc(v.size || "")}</td><td>${price}</td><td>${stock}</td></tr>`;
  }).join("\n");
  return `<h2>Bảng giá theo kích thước</h2>
    <table class="variant-table">
      <thead><tr><th>Loại bộ</th><th>Kích thước</th><th>Giá</th><th>Tình trạng</th></tr></thead>
      <tbody>
${rows}
      </tbody>
    </table>`;
}

function detailPage(p) {
  const cat = categories.find((c) => (p.category_ids || []).includes(c.id));
  const media = (p.media || []).slice();
  const cover = coverMedia(p);
  const price = displayPriceOfProduct(p);
  const oos = isOOS(p);
  const attrs = p.attributes || {};
  const gallery = media.map((m) => imgHTML(m, p.name + " — " + p.sku, ' loading="lazy" width="600" height="600"')).join("\n");
  const desc = p.description ? `<div class="desc">${esc(p.description)}</div>` : "";
  const zalo = zaloUrl((site.zalo || [])[0] && site.zalo[0].phone);
  const title = p.name + " (" + p.sku + ") | Everon Điệp Xuân";
  const description = (p.name + " " + p.sku + " — Everon chính hãng tại Đồng Hới, Quảng Bình. " +
    "Giá " + vnd(price) + ". Nhắn Zalo đặt hàng.").slice(0, 300);

  const main = `<div class="wrap">
    <p class="breadcrumb"><a href="/">Trang chủ</a> / ${cat ? `<a href="/${cat.slug}/">${esc(cat.name)}</a>` : ""} / Chi tiết sản phẩm</p>
    <p id="load-error" class="empty" style="display:none"></p>
    <div id="product-detail" class="detail">
      <div class="detail-media">
        ${cover ? imgHTML(cover, p.name + " — " + p.sku, ' width="600" height="600"') : ""}
        <div class="gallery">${gallery}</div>
      </div>
      <div class="detail-info">
        <h1>${esc(p.name)}</h1>
        <p class="sku">Mã: ${esc(p.sku)}</p>
        <p class="price-big">${vnd(price)}</p>
        ${oos ? '<p class="oos-note">Sản phẩm đang hết hàng. Nhắn Zalo để được báo khi có hàng.</p>' : ""}
        <ul class="attrs">
          <li><b>Chất liệu:</b> ${attrs.material ? esc(attrs.material) : '<span class="missing">N/A</span>'}</li>
          <li><b>Màu sắc:</b> ${(attrs.colors || []).length ? esc((attrs.colors || []).join(" / ")) : '<span class="missing">chưa có trên nguồn</span>'}</li>
          <li><b>Họa tiết:</b> ${attrs.pattern_type ? esc(attrs.pattern_type) : '<span class="missing">chưa có trên nguồn</span>'}</li>
        </ul>
        <p><a class="btn btn-zalo" href="${esc(zalo)}" target="_blank" rel="noopener">Nhắn Zalo đặt hàng</a></p>
        ${desc}
        ${variantTableHTML(p)}
      </div>
    </div>
    <div class="empty" id="not-found" style="display:none">
      <p><b>Không tìm thấy sản phẩm <span data-missing-sku></span>.</b></p>
      <p>Mã sản phẩm có thể đã thay đổi. Quay lại danh mục để chọn mẫu khác, hoặc nhắn Zalo để nhân viên kiểm tra giúp.</p>
      <p><a class="btn btn-ghost" href="/bo-chan-ga/">Quay lại danh mục Bộ chăn ga</a></p>
    </div>
    ${showroomSection()}
  </div>`;

  return pageHTML({
    title,
    description,
    canonical: ORIGIN + "/san-pham/" + encodeURIComponent(p.sku) + "/",
    bodyPage: "detail",
    main,
    extraHead: `<script>window.__SKU__ = ${JSON.stringify(p.sku)};</script>`,
  });
}

/* ---------- ghi ra đĩa ----------
   Ghi thẳng vào repo (san-pham/<sku>/index.html) để GitHub Pages phục vụ
   file tĩnh thật — bot không cần chạy JS. Thư mục san-pham/ được sinh lại
   toàn bộ mỗi lần chạy (xoá trước) để không còn trang của SP đã bị xoá. */
const outRoot = root;
const detailRoot = join(outRoot, "san-pham");
if (existsSync(detailRoot)) rmSync(detailRoot, { recursive: true, force: true });
mkdirSync(detailRoot, { recursive: true });

let nDetail = 0;

for (const p of products) {
  const dir = join(detailRoot, p.sku);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "index.html"), detailPage(p), "utf8");
  nDetail++;
}

/* sitemap.xml — liệt kê mọi route để Google index */
const urls = [
  ORIGIN + "/",
  ...categories.map((c) => ORIGIN + "/" + c.slug + "/"),
  ...products.map((p) => ORIGIN + "/san-pham/" + encodeURIComponent(p.sku) + "/"),
  ...POLICY_LINKS.map(([h]) => ORIGIN + h),
];
const today = new Date().toISOString().slice(0, 10);
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u}</loc><lastmod>${today}</lastmod></url>`).join("\n")}
</urlset>
`;
writeFileSync(join(outRoot, "sitemap.xml"), sitemap, "utf8");

/* robots.txt */
writeFileSync(join(outRoot, "robots.txt"), `User-agent: *
Allow: /
Disallow: /404.html

Sitemap: ${ORIGIN}/sitemap.xml
`, "utf8");

console.log(`Prerender xong: ${nDetail} trang chi tiết, ${urls.length} URL sitemap.`);
