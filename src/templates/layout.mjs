/* everon.site — layout dùng chung cho mọi trang (build-time).
 * Template trong src/pages/ chỉ chứa phần NỘI DUNG riêng; header, footer,
 * <head>, script tags đều lấy từ đây. Sửa header/footer 1 chỗ → mọi trang
 * đổi theo sau lần build tiếp theo.
 *
 * Nguyên tắc: đây là build-time module chạy bằng Node, KHÔNG phải runtime
 * dependency. Output là HTML tĩnh trong dist/.
 */

export const ORIGIN = "https://everon.site";
/* ĐÃ BỎ hằng CSS_VERSION viết tay (2026-12-01). Lý do: sửa CSS mà quên tăng
   số -> khách vẫn nhận CSS cũ 4 giờ (Cloudflare max-age=14400). Đây là lỗi
   đã xảy ra thật với JS (PR #48). Nay CSS cũng dùng content hash y như JS —
   xem assetVersion() bên dưới; không thể lệch được nữa. */

/* ---------- head ---------- */
export const SITE_NAME = "Everon Điệp Xuân";
export const OG_IMAGE = ORIGIN + "/assets/img/og-everon.png";

/* Open Graph + Twitter Card. Zalo/Facebook đọc og:*, Twitter đọc twitter:*.
   Ảnh chia sẻ phải 1200x630 (đúng kích thước đã khai) — dùng og-everon.png
   chung, KHÔNG dùng ảnh bìa WebP vì Zalo/Facebook đọc WebP rất kém và khai
   width/height sai sự thật. JSON-LD `image` thì dùng ảnh bìa thật (Google
   đọc WebP tốt) — xem productJsonLd(). */
function ogTags({ title, description, canonical, ogType = "website", ogImage = OG_IMAGE }) {
  if (!canonical) return "";
  return `<meta property="og:type" content="${esc(ogType)}">
<meta property="og:site_name" content="${esc(SITE_NAME)}">
<meta property="og:locale" content="vi_VN">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${esc(ogImage)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(SITE_NAME)} — chăn ga gối đệm chính hãng">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(ogImage)}">`;
}

/* JSON-LD: Organization + WebSite (trang chủ), LocalBusiness (mọi trang).
   Tách khối để trang chủ/chi tiết có thể thêm Product/BreadcrumbList. */
export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Công ty TNHH Điệp Xuân",
    alternateName: SITE_NAME,
    url: ORIGIN + "/",
    logo: ORIGIN + "/assets/img/logo-diep-xuan.svg",
    image: OG_IMAGE,
    telephone: "+84363089565",
    address: {
      "@type": "PostalAddress",
      streetAddress: "241 Trần Hưng Đạo",
      addressLocality: "Đồng Hới",
      addressRegion: "Quảng Bình",
      addressCountry: "VN",
    },
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: ORIGIN + "/",
    inLanguage: "vi",
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: ORIGIN + "/bo-chan-ga/?q={search_term_string}",
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function localBusinessJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: SITE_NAME,
    image: OG_IMAGE,
    url: ORIGIN + "/",
    telephone: "+84363089565",
    priceRange: "$$",
    address: {
      "@type": "PostalAddress",
      streetAddress: "241 Trần Hưng Đạo",
      addressLocality: "Đồng Hới",
      addressRegion: "Quảng Bình",
      addressCountry: "VN",
    },
    openingHoursSpecification: [{
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
      opens: "07:30",
      closes: "21:00",
    }],
  };
}

export function jsonLdScript(obj) {
  /* JSON.stringify + escape `</` để không đóng sớm thẻ <script>. */
  const json = JSON.stringify(obj).replace(/<\//g, "<\\/");
  return `<script type="application/ld+json">${json}</script>`;
}

export function head({ title, description, canonical, extraHead = "", root = "/", ogType = "website", jsonLd = null }) {
  const ld = jsonLd || [organizationJsonLd(), localBusinessJsonLd()];
  return `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${canonical ? `<link rel="canonical" href="${esc(canonical)}">` : ""}
${ogTags({ title, description, canonical, ogType })}
${ld.map(jsonLdScript).join("\n")}
${extraHead}<link rel="icon" href="${root}favicon.svg" type="image/svg+xml">
<link rel="icon" href="${root}favicon.ico" sizes="any">
<link rel="apple-touch-icon" href="${root}apple-touch-icon.png">
<link rel="stylesheet" href="${root}assets/css/style.css?v=${assetVersion("assets/css/style.css")}">
<script>window.__ROOT__ = ${JSON.stringify(root)}; window.__DATA_BASE__ = ${JSON.stringify(root + "data/")};</script>`;
}

/* ---------- header ---------- */
export function header({ root = "/", hotline = "" }) {
  const r = root;
  /* Hotline điền NGAY trong HTML tĩnh, không đợi JS. Trước đây để
     href="tel:" rỗng rồi app.js điền sau -> bot/khách chưa tải JS thấy
     link hỏng (đo trên live: 2 href="tel:" rỗng ở mọi trang). */
  const telHref = hotline ? "tel:" + hotline : "tel:0363089565";
  return `<header class="site-header">
  <div class="wrap">
    <a class="brand" href="${r}"><span class="brand-lockup"><img class="brand-logo" src="${r}assets/img/logo-diep-xuan.svg" alt="Điệp Xuân" width="34" height="35"><span class="brand-text"><strong>EVERON</strong><em>ĐIỆP XUÂN</em></span></span><span>Chăn ga gối đệm chính hãng · Quảng Bình – Quảng Trị</span></a>
    <form class="header-search" action="${r}bo-chan-ga/" method="get" role="search"><input type="search" name="q" placeholder="Tìm tên hoặc mã sản phẩm…" aria-label="Tìm kiếm sản phẩm"><button type="submit">Tìm</button></form>
    <button class="nav-toggle" id="nav-toggle" type="button" aria-label="Mở menu" aria-expanded="false" aria-controls="main-nav">☰</button>
    <nav class="main-nav" id="main-nav" aria-label="Menu chính">
      <div class="drawer-head">
        <span class="drawer-brand"><img class="brand-logo" src="${r}assets/img/logo-diep-xuan.svg" alt="Điệp Xuân" width="30" height="31"><span class="drawer-text"><strong>EVERON</strong><em>ĐIỆP XUÂN</em></span></span>
        <button class="nav-close" id="nav-close" type="button" aria-label="Đóng menu">✕</button>
      </div>
      <div class="nav-item" data-menu>
        <a href="${r}bo-chan-ga/" class="nav-link" id="nav-san-pham" data-menu-toggle aria-haspopup="true" aria-expanded="false">Sản phẩm <span class="caret" aria-hidden="true">▾</span></a>
        <div class="dropdown dropdown-products" id="menu-san-pham" data-menu-panel></div>
      </div>
      <div class="nav-item" data-menu>
        <a href="${r}bo-chan-ga/" class="nav-link" id="nav-bo-suu-tap" data-menu-toggle aria-haspopup="true" aria-expanded="false">Bộ sưu tập <span class="caret" aria-hidden="true">▾</span></a>
        <div class="dropdown dropdown-links" data-menu-panel>
          <a href="${r}bo-chan-ga/?collection=everon-2027">Everon 2027</a>
          <a href="${r}bo-chan-ga/?collection=bst-chan-ga-2022">Bộ chăn ga 2022</a>
          <a href="${r}bo-chan-ga/?collection=bst-cutie-2027">Cutie 2027</a>
        </div>
      </div>
      <a class="drawer-call" data-hotline data-keep-label href="${telHref}">Gọi showroom</a>
    </nav>
    <a class="header-call" data-hotline href="${telHref}">Gọi showroom</a>
  </div>
</header>
<div class="nav-backdrop" id="nav-backdrop" aria-hidden="true"></div>`;
}

/* ---------- footer ---------- */
export const POLICY_LINKS = [
  ["chinh-sach-van-chuyen.html", "Chính sách vận chuyển"],
  ["chinh-sach-doi-tra.html", "Chính sách đổi trả"],
  ["chinh-sach-bao-hanh.html", "Chính sách bảo hành"],
  ["chinh-sach-bao-mat.html", "Chính sách bảo mật"],
  ["dieu-khoan-dich-vu.html", "Điều khoản dịch vụ"],
  ["huong-dan-mua-hang.html", "Hướng dẫn mua hàng"],
  ["cau-hoi-thuong-gap.html", "Câu hỏi thường gặp"],
  ["he-thong-cua-hang.html", "Hệ thống cửa hàng"],
];

export function footer({ root = "/" }) {
  const r = root;
  return `<footer class="site-footer">
  <div class="wrap">
    <div class="footer-grid">
      <div>
        <h2><img class="footer-logo-dx" src="${r}assets/img/logo-diep-xuan.svg" alt="Điệp Xuân" width="360" height="372">Công ty TNHH Điệp Xuân</h2>
        <p>Showroom: 241 Trần Hưng Đạo · MG15 Shophouse Vincom, Lâm Úy — Đồng Hới.</p>
        <p>Nhãn hiệu Everon thuộc Công ty Cổ phần Everpia.</p>
      </div>
      <nav class="footer-policy" aria-label="Chính sách và hỗ trợ">
        <h3>Chính sách &amp; hỗ trợ</h3>
        <ul>
${POLICY_LINKS.map(([h, t]) => `          <li><a href="${r}${h}">${t}</a></li>`).join("\n")}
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

export const SCRIPTS = [
  "assets/js/router.js",
  "assets/js/views.js",
  /* rank.js TRƯỚC app.js: app.js gọi window.EveronRank khi render danh mục. */
  "assets/js/rank.js",
  "assets/js/app.js",
  /* spa.js sau app.js: cần window.EveronUI đã có để gọi reboot(). */
  "assets/js/spa.js",
];

/* Cache-bust JS theo NỘI DUNG (content hash ngắn).
   Lý do: GitHub Pages/Cloudflare giữ JS 4 giờ (max-age=14400). Không có
   cache-bust thì bản mới deploy nhưng khách vẫn chạy bản cũ — đã xảy ra
   30/11 với spa.js (sửa __CATEGORY__ mà live vẫn cũ).
   ?v=<hash> đổi mỗi khi file đổi -> URL mới -> cache không dùng lại.
   Sửa tay không cần bump số: hash tự tính trong build. */
import { createHash } from "node:crypto";
import { readFileSync as readRaw } from "node:fs";
import { join as pathJoin, dirname as pathDirname } from "node:path";
import { fileURLToPath as toPath } from "node:url";

const REPO_ROOT = pathJoin(pathDirname(toPath(import.meta.url)), "..", "..");
const hashCache = new Map();
export function assetVersion(relPath) {
  if (hashCache.has(relPath)) return hashCache.get(relPath);
  let v = "";
  try {
    const buf = readRaw(pathJoin(REPO_ROOT, "src", relPath));
    v = createHash("sha1").update(buf).digest("hex").slice(0, 10);
  } catch {
    v = "0";
  }
  hashCache.set(relPath, v);
  return v;
}

/* ---------- ghép trang hoàn chỉnh ---------- */
export function page({ title, description, canonical, bodyPage, bodyAttrs = "", content, root = "/", extraHead = "", scripts = SCRIPTS, ogType = "website", jsonLd = null, hotline = "" }) {
  const r = root;
  return `<!DOCTYPE html>
<html lang="vi">
<head>
${head({ title, description, canonical, extraHead, root: r, ogType, jsonLd })}
</head>
<body data-page="${bodyPage}"${bodyAttrs}>
<!-- Liên kết bỏ qua điều hướng: phải đứng TRƯỚC khối site-header thì Tab
     lần đầu mới vào đây. Đặt sau thì phải Tab qua toàn bộ menu mới tới — vô
     dụng đúng với người cần nó (dùng bàn phím / trình đọc màn hình).
     Ẩn khỏi mắt thường, chỉ hiện khi được focus. -->
<a class="skip-link" href="#app">Bỏ qua điều hướng, vào nội dung</a>
${header({ root: r, hotline })}
<main id="app">
${content}
</main>
${footer({ root: r })}
${scripts.map((s) => `<script src="${r}${s}?v=${assetVersion(s)}"></script>`).join("\n")}
</body>
</html>
`;
}

/* ---------- tiện ích ---------- */
export const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ESC[c]);
}
