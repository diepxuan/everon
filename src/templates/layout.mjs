/* everon.site — layout dùng chung cho mọi trang (build-time).
 * Template trong src/pages/ chỉ chứa phần NỘI DUNG riêng; header, footer,
 * <head>, script tags đều lấy từ đây. Sửa header/footer 1 chỗ → mọi trang
 * đổi theo sau lần build tiếp theo.
 *
 * Nguyên tắc: đây là build-time module chạy bằng Node, KHÔNG phải runtime
 * dependency. Output là HTML tĩnh trong dist/.
 */

export const ORIGIN = "https://everon.site";
export const CSS_VERSION = "7";

/* ---------- head ---------- */
export function head({ title, description, canonical, extraHead = "", root = "/" }) {
  return `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${canonical ? `<link rel="canonical" href="${esc(canonical)}">` : ""}
${extraHead}<link rel="icon" href="${root}favicon.svg" type="image/svg+xml">
<link rel="icon" href="${root}favicon.ico" sizes="any">
<link rel="apple-touch-icon" href="${root}apple-touch-icon.png">
<link rel="stylesheet" href="${root}assets/css/style.css?v=${CSS_VERSION}">
<script>window.__ROOT__ = ${JSON.stringify(root)}; window.__DATA_BASE__ = ${JSON.stringify(root + "data/")};</script>`;
}

/* ---------- header ---------- */
export function header({ root = "/" }) {
  const r = root;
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
      <a class="drawer-call" data-hotline data-keep-label href="tel:">Gọi showroom</a>
    </nav>
    <a class="header-call" data-hotline href="tel:">Gọi showroom</a>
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
export function page({ title, description, canonical, bodyPage, bodyAttrs = "", content, root = "/", extraHead = "", scripts = SCRIPTS }) {
  const r = root;
  return `<!DOCTYPE html>
<html lang="vi">
<head>
${head({ title, description, canonical, extraHead, root: r })}
</head>
<body data-page="${bodyPage}"${bodyAttrs}>
${header({ root: r })}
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
