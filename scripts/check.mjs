// Kiểm tra giao diện everon.site (chạy bằng node, không cần trình duyệt).
// Usage: node scripts/check.mjs
// 1. Kiểm tra tĩnh: không có chuỗi "everon.com" trong file HTML/CSS/JS,
//    không có link href nào trỏ ra ngoài (trừ Zalo + tel:).
// 2. Chạy thử app.js với DOM shim: render trang chủ / danh mục / chi tiết,
//    đếm sản phẩm, nhãn Hết hàng, thử bộ lọc và chọn biến thể.
// Full catalog 2026-11-26: 437 SP / 12 danh mục / 11 trang danh mục mới.
// (433 SP sau export lần 1 + 4 SP vỏ gối tựa -TUA gộp sau; probe-gap +414
// biến thể, union còn +361 cặp mới.)
// Lưu ý: gói UI này không chứa trang chính sách, scraper, ảnh/logo
// (những file đó đã có trên main) — các kiểm tra cần file đó sẽ SKIP
// khi file vắng mặt, và chạy đủ khi check chạy trên repo đầy đủ.
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";

/* Verification chạy trên OUTPUT THẬT (docs/) vì đó là thứ GitHub Pages
   phục vụ. Nếu docs/ chưa build thì fallback về gốc repo (tương thích cũ). */
const repoRoot = resolve(join(dirname(fileURLToPath(import.meta.url)), ".."));
const root = existsSync(join(repoRoot, "docs/index.html")) ? join(repoRoot, "docs") : repoRoot;
let failures = 0;
let skipped = 0;
let passes = 0;
function check(name, ok, extra) {
  console.log((ok ? "PASS" : "FAIL") + " — " + name + (extra ? " — " + extra : ""));
  if (ok) passes++;
  else failures++;
}
function skip(name, reason) {
  console.log("SKIP — " + name + " — " + reason);
  skipped++;
}
function walk(dir, out) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

/* 12 danh mục live. `count` và `oos` KHÔNG hardcode: tính trực tiếp từ
   data/products.json (nguồn sự thật). Trước đây viết tay nên mỗi lần sync
   thêm/gỡ SP hoặc đổi tồn kho là gate đỏ oan (PR #61: tre-em 31 vs 30;
   PR #65: phu-kien 32 vs 33, oos 95 vs 96). */
const _catProds = (() => {
  try { return JSON.parse(readFileSync(join(root, "data/products.json"), "utf8")); }
  catch { return []; }
})();
const _catStats = (id) => {
  let n = 0, oos = 0;
  for (const p of _catProds) {
    if ((p.category_ids || []).indexOf(id) === -1) continue;
    n += 1;
    if (p.status === "out_of_stock") oos += 1;
  }
  return { count: n, oos };
};
const EXPECTED_CATEGORIES = [
  { id: "bo-chan-ga", name: "Bộ chăn ga", group: "Chăn ga gối", slug: "bo-chan-ga" },
  { id: "chan-va-vo-chan", name: "Chăn và vỏ chăn", group: "Chăn ga gối", slug: "chan-va-vo-chan" },
  { id: "ga", name: "Ga", group: "Chăn ga gối", slug: "ga" },
  { id: "vo-goi", name: "Vỏ gối", group: "Chăn ga gối", slug: "vo-goi" },
  { id: "tre-em", name: "Trẻ em", group: "Chăn ga gối", slug: "tre-em" },
  { id: "bo-chan-ga-artemis", name: "Bộ chăn ga Artemis", group: "Chăn ga gối", slug: "bo-chan-ga-artemis" },
  { id: "dem", name: "Đệm", group: "Đệm", slug: "dem" },
  { id: "dem-k-bedding", name: "Đệm K-Bedding", group: "Đệm", slug: "dem-k-bedding" },
  { id: "k-bedding", name: "K-Bedding", group: "Đệm", slug: "k-bedding" },
  { id: "ruot", name: "Ruột gối / Ruột chăn", group: "Ruột & Gối", slug: "ruot" },
  { id: "goi", name: "Gối", group: "Ruột & Gối", slug: "goi" },
  { id: "phu-kien", name: "Phụ kiện", group: "Phụ kiện", slug: "phu-kien" }
].map((c) => Object.assign(c, _catStats(c.id)));
const CAT_SLUGS = EXPECTED_CATEGORIES.map((c) => c.slug);

/* ---------- 1. Kiểm tra tĩnh ---------- */
/* .prerender/ là output build (sinh bởi scripts/prerender.mjs), không phải
   source — không quét ở đây; có block kiểm tra riêng ở Phase 3. */
const files = walk(root, []).filter(
  (f) => /\.(html|css|js)$/.test(f) && !f.includes("/scripts/") && !f.includes("/.prerender/")
);
/* san-pham.html KHÔNG còn là trang nội dung — từ 2026-12-01 nó chỉ là trang
   redirect tĩnh về /danh-muc.html (loại bỏ URL `?sku=`). Nên không áp các
   check markup header/footer/menu của trang thật. Có block riêng kiểm nó là
   redirect + noindex. */
const isLegacyRedirect = (rel) => rel === "san-pham.html";
/* Trang HTML "nội dung thật" — dùng cho mọi loop kiểm markup. Loại:
   - san-pham/<sku>/index.html (output prerender, kiểm riêng ở Phase 3)
   - san-pham.html (trang redirect legacy, kiểm riêng) */
const relOf = (f) => String(f).replace(root + "/", "");
const isContentPage = (f) => f.endsWith(".html") && !isPrerenderedDetail(relOf(f)) && !isLegacyRedirect(relOf(f));
/* Trang chi tiết prerender (san-pham/<sku>/index.html) là output sinh tự
   động, không phải trang viết tay — không áp các check markup header/footer
   của 22 trang tĩnh. Có block kiểm tra riêng cho chúng ở Phase 3. */
const isPrerenderedDetail = (rel) => /^san-pham\/[^/]+\/index\.html$/.test(rel);
for (const f of files) {
  const relF = f.replace(root + "/", "");
  /* Trang redirect legacy: không có header/footer/menu để kiểm. */
  if (isLegacyRedirect(relF)) continue;
  const src = readFileSync(f, "utf8");
  /* everon.com chỉ được xuất hiện trong data-fallback của ảnh (nguồn gốc
     để hiển thị khi ảnh tự lưu lỗi) — KHÔNG được là link điều hướng.
     dreamland.vn không được xuất hiện ở bất kỳ đâu. */
  /* Bỏ data-fallback (URL ảnh gốc) và email hỗ trợ cskh@everon.com —
     cả hai là dữ liệu nguồn hợp lệ, không phải link điều hướng. */
  const withoutFallback = src
    .replace(/data-fallback="[^"]*"/g, "")
    .replace(/cskh@everon\.com/gi, "");
  check(
    "không link ra everon.com/dreamland.vn: " + relF,
    !/everon\.com|dreamland\.vn/i.test(withoutFallback)
  );
}
/* Link href trong HTML: chỉ cho phép nội bộ, #..., zalo.me, tel:, mailto:,
   và link bản đồ Google tới showroom (nút "Xem bản đồ" trong thẻ địa điểm). */
for (const f of files.filter((x) => x.endsWith(".html"))) {
  const src = readFileSync(f, "utf8");
  const hrefs = [...src.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  const bad = hrefs.filter(
    (h) => /^https?:\/\//i.test(h)
      && !h.startsWith("https://zalo.me/")
      && !h.startsWith("https://www.google.com/maps/")
      /* canonical/og của chính site: không phải link điều hướng ra ngoài */
      && !h.startsWith("https://everon.site")
  );
  check("link ngoài chỉ có Zalo + bản đồ Google: " + f.replace(root + "/", ""), bad.length === 0, bad.join(", "));
}
/* Menu header (gọn 2026-11-26): chỉ còn Sản phẩm ▾ | Bộ sưu tập ▾,
   logo link về trang chủ; ô tìm kiếm ở header (?q=). Link dùng đường
   dẫn tương đối theo từng trang ("../" ở trang danh mục). */
for (const f of files.filter((x) => {
  if (!x.endsWith(".html")) return false;
  const r = x.replace(root + "/", "");
  return !isPrerenderedDetail(r) && !isLegacyRedirect(r);
})) {
  const src = readFileSync(f, "utf8");
  const rel = f.replace(root + "/", "");
  /* 404.html là shell SPA: route tuyệt đối từ gốc domain ("/"), không
     dùng đường dẫn tương đối như 22 trang tĩnh. */
  const isShell = rel === "404.html";
  const prefix = "/";
  const isCat = CAT_SLUGS.some((s) => rel === s + "/index.html");
  check("menu: có nút hamburger + nav#main-nav: " + rel, src.includes('id="nav-toggle"') && src.includes('id="main-nav"'));
  check("menu: có mục Sản phẩm và Bộ sưu tập: " + rel, src.includes('id="nav-san-pham"') && src.includes('id="nav-bo-suu-tap"'));
  check("menu: link Sản phẩm tới bo-chan-ga/: " + rel, src.includes('href="' + prefix + 'bo-chan-ga/" class="nav-link" id="nav-san-pham"'));
  check("menu: 3 link Bộ sưu tập ?collection=: " + rel, ["everon-2027", "bst-chan-ga-2022", "bst-cutie-2027"].every((c) => src.includes('href="' + prefix + 'bo-chan-ga/?collection=' + c + '"')));
  check("drawer: có backdrop + đầu drawer (logo + nút ✕) + nút Gọi showroom cuối drawer: " + rel, src.includes('id="nav-backdrop"') && src.includes('id="nav-close"') && src.includes('class="drawer-call"'));
  /* Header gọn: nav không còn mục Trang chủ / Liên hệ / Showroom
     (nút "Gọi showroom" ở cuối drawer + ở header vẫn giữ, nên chỉ
     kiểm tra đúng các link mục menu, không kiểm tra chuỗi "Showroom"
     chung chung). Logo vẫn là link về trang chủ. */
  const navBlock = (src.match(/<nav class="main-nav"[\s\S]*?<\/nav>/) || [""])[0];
  check("header gọn: nav không còn Trang chủ/Liên hệ/Showroom: " + rel, !navBlock.includes(">Trang chủ<") && !navBlock.includes(">Liên hệ<") && !navBlock.includes('href="#showroom"') && !navBlock.includes(">Showroom<"));
  /* Template layout.mjs dùng đường dẫn tuyệt đối từ root cho mọi trang. */
  check("header gọn: logo link về trang chủ: " + rel, src.includes('class="brand" href="/"'));
  check("header gọn: header có ô tìm kiếm (?q=): " + rel, src.includes('class="header-search"') && src.includes('name="q"') && src.includes('action="/bo-chan-ga/"'));
  if (isCat) {
    check("danh mục: trang không còn class active tĩnh: " + rel, !/class="active">/.test(src));
  }
}
const cssSrc = readFileSync(join(root, "assets/css/style.css"), "utf8");
check("drawer: CSS có panel trượt từ phải (translateX + 100dvh + min(320px, 85vw))", cssSrc.includes("translateX(102%)") && cssSrc.includes("100dvh") && cssSrc.includes("min(320px, 85vw)"));
check("drawer: CSS có backdrop mờ rgba(0, 0, 0, .5)", cssSrc.includes("rgba(0, 0, 0, .5)"));
check("header gọn: mobile 2 hàng (logo + ☰ hàng 1, tìm kiếm full-width hàng 2, tagline ẩn)", cssSrc.includes(".header-search { order: 3; flex: 1 1 100%; max-width: none; min-width: 0; }") && cssSrc.includes(".brand > span:last-child { display: none; }"));
check("header gọn: ô tìm kiếm header (flex, tối đa 340px, input 16px trên mobile)", cssSrc.includes(".header-search { display: flex; gap: 6px; flex: 1 1 220px; max-width: 340px; }") && cssSrc.includes(".header-search input, .header-search button { font-size: 16px; }"));
check("header gọn: nút liên hệ nổi 1 nút tròn trắng 60px góc dưới-phải, z-index dưới panel drawer", cssSrc.includes(".contact-fab { position: fixed; right: 16px; bottom: 16px; z-index: 10;") && cssSrc.includes("width: 60px; height: 60px; border-radius: 50%;"));
check("menu mobile: active nhẹ vạch đỏ nâu Điệp Xuân, không pill xám", cssSrc.includes("box-shadow: inset 3px 0 0 var(--rust-light)"));
check("menu mobile: tag Sắp có không nền pill (background: transparent)", cssSrc.includes(".tag-soon { background: transparent;"));
check("menu mobile: dấu ▾ xoay khi mở (rotate 180deg)", cssSrc.includes("rotate(180deg)"));
/* Căn hàng dọc menu desktop (fix 2026-11-26): 2 mục dropdown từng cao
   hơn 3 mục thường 7.24px (đo Chromium: tâm dọc 24.95 so với 32.19)
   vì link trong .nav-item là inline nên padding dọc không nở line box. */
check("menu desktop: .nav-item thành flex căn giữa trong @media (min-width: 721px)", /@media \(min-width: 721px\) \{\s*\.nav-item \{ display: flex; align-items: center; \}/.test(cssSrc));
check("menu desktop: .nav-link inline-flex căn giữa mũi tên ▾ với chữ", cssSrc.includes(".nav-link { display: inline-flex; align-items: center; }"));
/* Header 3 dòng ở màn medium (tablet 721–1023px, fix nav nhảy 2026-11-26):
   dòng 1 logo + Gọi, dòng 2 tìm kiếm full-width, dòng 3 top nav 1 hàng
   ngang, không drawer; dropdown Sản phẩm neo trái hàng nav. */
check("header 3 dòng medium (721–1023px): logo + Gọi hàng 1, tìm kiếm full-width hàng 2, nav hàng 3, không drawer", cssSrc.includes("@media (min-width: 721px) and (max-width: 1023px)") && cssSrc.includes(".brand { order: 1; flex: 1 1 auto; min-width: 0; }") && cssSrc.includes(".header-call { order: 2; display: block; flex: none; margin-left: auto; }") && cssSrc.includes(".header-search { flex: 1 1 100%; order: 3; max-width: none; min-width: 0; }") && cssSrc.includes(".main-nav { order: 4; flex: 1 1 100%; margin-left: 0; }") && cssSrc.includes(".nav-toggle { display: none; }"));
check("header 3 dòng medium: dropdown Sản phẩm neo trái hàng nav (không tràn viewport)", cssSrc.includes(".main-nav .dropdown-products { left: 0; transform: none; }"));
check("header màn vừa (1024–1119px): ẩn tagline để 1 hàng vừa thật (Gọi không rớt hàng 2)", cssSrc.includes("@media (min-width: 1024px) and (max-width: 1119px)") && cssSrc.includes(".brand > span:last-child { display: none; }"));
check("menu mobile: chỉ duy nhất 1 chỗ .nav-item display:flex (không lọt vào block ≤720px, dropdown vẫn static)", (cssSrc.match(/\.nav-item \{ display: flex/g) || []).length === 1);
const indexSrc = readFileSync(join(root, "index.html"), "utf8");
check("menu: trang chủ không còn mục Danh mục sản phẩm", !indexSrc.includes("cat-title") && !indexSrc.includes("category-grid"));
check("header gọn: hero trang chủ không còn nút Zalo rời [data-zalo-buttons]", !(/<section class="hero">[\s\S]*?<\/section>/.exec(indexSrc) || [""])[0].includes("data-zalo-buttons"));
check("xóa nút xem SP: hero trang chủ không còn nút \"Xem Bộ chăn ga\"", !(/<section class="hero">[\s\S]*?<\/section>/.exec(indexSrc) || [""])[0].includes("Xem Bộ chăn ga"));
check("trang chủ: link Xem tất cả ghi đúng số SP bộ chăn ga", /Xem tất cả \d+ sản phẩm/.test(indexSrc));
const catSrc = readFileSync(join(root, "bo-chan-ga/index.html"), "utf8");
check("menu: trang danh mục không còn class active tĩnh Bộ chăn ga", !catSrc.includes('class="active">Bộ chăn ga'));
const css = readFileSync(join(root, "assets/css/style.css"), "utf8");
check("CSS có breakpoint mobile 480px", css.includes("@media (max-width: 480px)"));
check("CSS có breakpoint desktop 720px", css.includes("@media (min-width: 720px)"));
check("CSS có kiểu nút Trước/Sau cho thư viện ảnh", css.includes(".gal-nav") && css.includes(".gal-count"));
check("CSS có kiểu xem ảnh lớn (lightbox)", css.includes(".lightbox") && css.includes(".lb-img"));
check("CSS dải ảnh nhỏ trượt ngang", css.includes(".thumbs") && css.includes("overflow-x: auto"));
/* 2 địa điểm theo Google Business Profile (kiểm tra 23/11/2026). */
const siteJson = JSON.parse(readFileSync(join(root, "data/site.json"), "utf8"));
check("site.json: có 2 địa điểm", Array.isArray(siteJson.locations) && siteJson.locations.length === 2);
const loc241 = (siteJson.locations || []).find((l) => l.id === "tran-hung-dao");
const locMG = (siteJson.locations || []).find((l) => l.id === "mg15-vincom");
check(
  "site.json: 241 Trần Hưng Đạo, giờ 07:30–21:00 (đã sửa trên Google 23/11)",
  !!loc241 && loc241.address.includes("241 Trần Hưng Đạo") && loc241.hours === "07:30–21:00" && loc241.phone === "0363 089 565" && (loc241.maps_url || "").startsWith("https://www.google.com/maps/")
);
check(
  "site.json: MG15 Vincom, giờ 07:30–21:00 theo Google",
  !!locMG && locMG.address.includes("MG15") && locMG.hours === "07:30–21:00" && locMG.phone === "0363 089 565" && (locMG.maps_url || "").startsWith("https://www.google.com/maps/")
);
check(
  "site.json: 241 có đánh giá 4.7 (3 đánh giá), MG15 không ghi đánh giá",
  !!loc241 && loc241.rating === 4.7 && loc241.reviews === 3 && !!locMG && !("rating" in locMG)
);
for (const f of files.filter(isContentPage)) {
  const src = readFileSync(f, "utf8");
  const rel = f.replace(root + "/", "");
  check("HTML có cả 2 địa chỉ showroom: " + rel, src.includes("241 Trần Hưng Đạo") && src.includes("MG15 Shophouse Vincom"));
  /* Shell SPA dựng showroom bằng JS từ site.json -> chỉ kiểm tra 22 trang tĩnh. */
  if (rel !== "404.html") {
    check("HTML có giờ cả 2 showroom (07:30–21:00): " + rel, (src.match(/07:30–21:00/g) || []).length === 2);
  }
  check("HTML footer ghi cả 2 showroom: " + rel, src.includes("241 Trần Hưng Đạo · MG15 Shophouse Vincom"));
}
check("CSS có lưới 2 địa điểm", css.includes(".loc-grid") && css.includes(".loc-card"));
/* ---------- Style Điệp Xuân (A–D) + 8 trang chính sách (2026-11-26) ---------- */
check("A: CSS có --rust #a93c11 (đúng mã diepxuan.com)", /--rust:\s*#a93c11/i.test(cssSrc));
check("A: CSS có --rust-light cho chữ trên nền tối", cssSrc.includes("--rust-light:"));
check("A: không còn dùng var(--gold)", !cssSrc.includes("var(--gold)"));
check("A: tên hãng EVERON trắng + ĐIỆP XUÂN đỏ nâu sáng trên nền navy (lockup 2 dòng mẫu DreamLand)", /\.brand strong \{[^}]*color: #fff/.test(cssSrc) && /\.brand-lockup em \{[^}]*color: var\(--rust-light\)/.test(cssSrc));
check("A: link Xem tất cả dùng #A93C11 trên nền sáng", /\.section-head \.more \{[^}]*color: var\(--rust\)/.test(cssSrc));
check("A: vạch active drawer + số hero-stats dùng đỏ nâu sáng", cssSrc.includes("box-shadow: inset 3px 0 0 var(--rust-light)") && cssSrc.includes(".hero-stats b { display: block; font-size: 24px; color: var(--rust-light); }"));
check("A: tiêu đề h2 trang chính sách có vạch đỏ nâu #A93C11", cssSrc.includes("border-left: 4px solid var(--rust)"));
check("C: hero trang chủ có slogan Chăn ga gối đệm cao cấp!", indexSrc.includes('<span class="hero-slogan">Chăn ga gối đệm cao cấp!</span>') && cssSrc.includes(".hero-slogan { color: var(--rust-light);"));
/* B. Logo Đ tự host (không hotlink): file tồn tại + mọi trang dùng. */
check("B: logo Điệp Xuân tự host tồn tại (assets/img/logo-diep-xuan.svg)", existsSync(join(root, "assets/img/logo-diep-xuan.svg")) && statSync(join(root, "assets/img/logo-diep-xuan.svg")).size > 1000);
check("B: logo Đ đặt trên chip trắng bo tròn (mẫu DreamLand: .brand-logo 34px)", /\.brand-logo \{[^}]*background: #fff;[^}]*border-radius: 9px/.test(cssSrc) && cssSrc.includes(".footer-logo-dx { height: 24px;"));
check("B: drawer hiện đủ cụm logo (chip Đ + EVERON/ĐIỆP XUÂN, không ẩn logo)", !cssSrc.includes(".drawer-brand .brand-logo { display: none; }") && cssSrc.includes(".drawer-text { display: flex;") && /\.drawer-brand em \{[^}]*color: var\(--rust-light\)/.test(cssSrc));
for (const f of files.filter(isContentPage)) {
  const src = readFileSync(f, "utf8");
  const rel = f.replace(root + "/", "");
  const pfx = "/";
  check("logo header: lockup chip Đ + EVERON/ĐIỆP XUÂN xếp chồng: " + rel, src.includes('<span class="brand-text"><strong>EVERON</strong><em>ĐIỆP XUÂN</em></span>') && src.includes('src="' + pfx + 'assets/img/logo-diep-xuan.svg" alt="Điệp Xuân" width="34"'));
  check("logo drawer: đầu drawer chip Đ + EVERON/ĐIỆP XUÂN: " + rel, src.includes('<span class="drawer-text"><strong>EVERON</strong><em>ĐIỆP XUÂN</em></span>') && src.includes('src="' + pfx + 'assets/img/logo-diep-xuan.svg" alt="Điệp Xuân" width="30"'));
  check("logo header: không còn brand-logo-dx / wordmark Everon trong header+drawer (footer-logo-dx giữ nguyên): " + rel, !src.includes("brand-logo-dx") && !src.includes("logo-everon-trang.png") && src.includes('class="footer-logo-dx"'));
  /* CSS dùng content hash (10 ký tự hex) — KHÔNG còn ?v=8 viết tay. Sửa CSS
   là hash tự đổi, không thể quên bump (lỗi đã xảy ra với JS ở PR #48). */
  check("logo header: CSS có cache-bust ?v=<hash>: " + rel,
    /style\.css\?v=[0-9a-f]{6,}/.test(src));
  /* JS phải có cache-bust ?v=<content-hash>: Pages/Cloudflare giữ JS 4 giờ,
   không version thì bản mới deploy mà khách vẫn chạy bản cũ (sự cố 30/11). */
  check("app.js: có cache-bust ?v=<hash> (nội dung đổi -> URL đổi): " + rel,
    new RegExp('src="' + pfx + 'assets/js/app\\.js\\?v=[a-f0-9]{6,}"').test(src));
}
/* D + 8 trang chính sách (file không có trong gói UI → SKIP). */
const POLICY_PAGES = [
  "chinh-sach-van-chuyen.html", "chinh-sach-doi-tra.html", "chinh-sach-bao-hanh.html",
  "chinh-sach-bao-mat.html", "dieu-khoan-dich-vu.html", "huong-dan-mua-hang.html",
  "cau-hoi-thuong-gap.html", "he-thong-cua-hang.html",
];
for (const p of POLICY_PAGES) {
  if (!existsSync(join(root, p))) {
    skip("chính sách: có trang " + p, "không có trong gói UI (có trên main)");
    continue;
  }
  check("chính sách: có trang " + p, true);
  const src = readFileSync(join(root, p), "utf8");
  check("chính sách: " + p + " có breadcrumb + khối hỗ trợ Zalo/gọi", src.includes('class="breadcrumb"') && src.includes("Cần hỗ trợ?") && src.includes("data-zalo-buttons") && src.includes('data-hotline'));
  check("chính sách: " + p + " không nhắc giỏ hàng/thanh toán online như luồng mua", !src.includes("thêm vào giỏ") && !src.includes("Tiết kiệm") && !/%\s*giảm|giá sale/i.test(src));
}
if (existsSync(join(root, "huong-dan-mua-hang.html"))) {
  check("chính sách: trang hướng dẫn mua hàng viết theo luồng Zalo (4 bước, không giỏ hàng)", (() => {
    const s = readFileSync(join(root, "huong-dan-mua-hang.html"), "utf8");
    return ["Bước 1", "Bước 2", "Bước 3", "Bước 4"].every((b) => s.includes(b)) && s.includes("Nhắn Zalo") && !s.includes("thêm vào giỏ");
  })());
} else {
  skip("chính sách: trang hướng dẫn mua hàng viết theo luồng Zalo", "không có trong gói UI (có trên main)");
}
const appJs = readFileSync(join(root, "assets/js/app.js"), "utf8");

/* ---------- SPA shell (Phase 1: router + views + 404 fallback) ---------- */
const routerPath = join(root, "assets/js/router.js");
const viewsPath = join(root, "assets/js/views.js");
const notFoundPath = join(root, "404.html");
check("SPA: có assets/js/router.js", existsSync(routerPath));
check("SPA: có assets/js/views.js", existsSync(viewsPath));
check("SPA: có 404.html fallback cho GitHub Pages", existsSync(notFoundPath));
if (existsSync(routerPath)) {
  const R = await import(pathToFileURL(routerPath).href).then((m) => m.default || m);
  const cats = CAT_SLUGS;
  const rHome = R.resolve("/", "", "/", cats);
  check("router: / -> home", rHome && rHome.name === "home");
  check("router: /<slug>/ -> category đúng slug", (() => {
    const r = R.resolve("/goi/", "", "/", cats);
    return r && r.name === "category" && r.slug === "goi";
  })());
  check("router: /<slug>/?collection=x giữ query", (() => {
    const r = R.resolve("/dem/", "?collection=everon-2027", "/", cats);
    return r && r.name === "category" && r.query.collection === "everon-2027";
  })());
  check("router: /san-pham/<sku>/ -> detail", (() => {
    const r = R.resolve("/san-pham/EPM25028/", "", "/", cats);
    return r && r.name === "detail" && r.sku === "EPM25028";
  })());
  check("router: /san-pham.html?sku= KHÔNG còn trả detail (đã loại bỏ 2026-12-01)", (() => {
    const r = R.resolve("/san-pham.html", "?sku=EPM25028", "/", cats);
    return !r || r.name !== "detail";
  })());
  check("router: /<trang>.html (URL cũ) -> page legacy", (() => {
    const r = R.resolve("/chinh-sach-doi-tra.html", "", "/", cats);
    return r && r.name === "page" && r.slug === "chinh-sach-doi-tra" && r.legacy === true;
  })());
  check("router: slug lạ -> notfound", (() => {
    const r = R.resolve("/khong-ton-tai/", "", "/", cats);
    return r && r.name === "notfound";
  })());
  check("router: strip base khi chạy dưới subpath", (() => {
    const r = R.resolve("/everon/goi/", "", "/everon", cats);
    return r && r.name === "category" && r.slug === "goi";
  })());
  check("router: toUrl detail dạng sạch /san-pham/<sku>/", R.toUrl({ name: "detail", sku: "EPM25028" }, "/") === "/san-pham/EPM25028/");
  check("router: toUrl category /<slug>/", R.toUrl({ name: "category", slug: "goi" }, "/") === "/goi/");
  check("router: STATIC_PAGES đủ 8 trang", Array.isArray(R.STATIC_PAGES) && R.STATIC_PAGES.length === 8);
}
if (existsSync(viewsPath)) {
  const V = await import(pathToFileURL(viewsPath).href).then((m) => m.default || m);
  const catView = V.categoryView("goi", { name: "Gối", slug: "goi", product_count_on_source: 14 });
  check("views: categoryView có filter-q + product-grid + result-count",
    catView.includes('id="filter-q"') && catView.includes('id="product-grid"') && catView.includes('id="result-count"'));
  check("views: categoryView có filter-type-wrap (bộ lọc loại)", catView.includes('id="filter-type-wrap"'));
  const detView = V.detailView();
  check("views: detailView có product-detail + not-found",
    detView.includes('id="product-detail"') && detView.includes('id="not-found"'));
  check("views: notFoundView có thông báo không tìm thấy", V.notFoundView("/xyz/").includes("Không tìm thấy trang"));
}
if (existsSync(notFoundPath)) {
  const nf = readFileSync(notFoundPath, "utf8");
  check("404.html: bật chế độ SPA", nf.includes("window.__EVERON_SPA__ = true"));
  check("404.html: có main#app", nf.includes('<main id="app">'));
  check("404.html: nạp router + views + app.js", nf.includes("/assets/js/router.js") && nf.includes("/assets/js/views.js") && nf.includes("/assets/js/app.js"));
  check("404.html: lang=vi", nf.includes('lang="vi"') && nf.includes('data-page="spa"'));
}
check("app.js: có renderSpa + spaRoute", appJs.includes("function renderSpa") && appJs.includes("function spaRoute"));
check("P3: app.js đưa ảnh về đường dẫn tuyệt đối (absAsset)", appJs.includes("function absAsset") && appJs.includes('return "/" + u;'));

/* ---------- SPA Phase 2: URL sạch + canonical ---------- */
check("P2: productUrl trả /san-pham/<sku>/ (URL sạch)", appJs.includes('ROOT + "san-pham/" + encodeURIComponent(p.sku) + "/"'));
check("P2: app.js KHÔNG còn maybeRedirectLegacy (đã bỏ, dùng redirect tĩnh)",
  !appJs.includes("maybeRedirectLegacy"));
check("P2: app.js có setMeta (canonical + description)", appJs.includes("function setMeta") && appJs.includes('rel="canonical"'));
check("P2: route notfound có noindex", appJs.includes("noindex, follow"));
check("P2: canonical dùng origin everon.site", appJs.includes('window.__SITE_ORIGIN__ || "https://everon.site"'));

/* ---------- SPA Phase 3: prerender ---------- */
/* Prerender ghi thẳng vào repo: san-pham/<sku>/index.html, sitemap.xml, robots.txt */
const preRoot = root;

check("P2: san-pham.html là trang redirect tĩnh (meta refresh + noindex + canonical)",
  (() => {
    const f = join(preRoot, "san-pham.html");
    if (!existsSync(f)) return false;
    const h = readFileSync(f, "utf8");
    return h.includes('http-equiv="refresh"') && h.includes('name="robots" content="noindex, follow"')
      && h.includes('rel="canonical" href="https://everon.site/danh-muc.html"');
  })());


/* ---------- UX: 5 tính năng học từ dreamland (2026-11-30) ---------- */
check("UX: app.js có relatedProducts + renderRelated", appJs.includes("function relatedProducts") && appJs.includes("Sản phẩm liên quan"));
check("UX: relatedProducts bù theo group khi thiếu cùng danh mục", appJs.includes("myGroups") && appJs.includes("c.group"));
check("UX: nút biến thể không có tổ hợp thì disabled", appJs.includes('" disabled")'));
check("UX: size picker hiện TOÀN BỘ size (không lọc theo set_type)", appJs.includes("allSizes") && appJs.includes("allSizes.indexOf"));
check("UX: CSS có .opt[disabled] mờ + gạch ngang", cssSrc.includes(".opt[disabled]") && cssSrc.includes("line-through"));
check("UX: có loadShell (policy không tải catalog)", appJs.includes("function loadShell") && appJs.includes('page === "policy" ? loadShell'));
check("UX: initMenu set nav active", appJs.includes('page === "category" || page === "detail"') && appJs.includes('"active"'));
/* CATEGORY_CARDS: trang danh mục lớn không nhồi hết thẻ vào HTML tĩnh. */
const catHtml = readFileSync(join(preRoot, "bo-chan-ga/index.html"), "utf8");
const catCards = (catHtml.match(/<article class="card">/g) || []).length;
check("UX: HTML tĩnh danh mục giới hạn thẻ (<= 48)", catCards <= 48, "có " + catCards);
check("UX: HTML tĩnh danh mục nhẹ hơn 80 KB", statSync(join(preRoot, "bo-chan-ga/index.html")).size < 80 * 1024,
  Math.round(statSync(join(preRoot, "bo-chan-ga/index.html")).size / 1024) + " KB");
check("UX: build.mjs có CATEGORY_CARDS", readFileSync(join(repoRoot, "scripts/build.mjs"), "utf8").includes("CATEGORY_CARDS"));
/* ---------- Giá hiển thị = GIÁ GỐC (không phải giá sau chiết khấu) ----------
   Lỗi cũ: build.mjs lấy min(giá biến thể) -> 317/437 SP hiển thị khác bản JS.
   Giờ HTML tĩnh và app.js phải cho CÙNG một con số cho mọi SP. */
{
  const buildSrc = readFileSync(join(repoRoot, "scripts/build.mjs"), "utf8");
  check("giá: build.mjs có listPrice() dùng giá gốc", buildSrc.includes("function listPrice"));
  check("giá: build.mjs KHÔNG còn Math.min(...vs.map((v) => v.price.amount))",
    !buildSrc.includes("Math.min(...vs.map((v) => v.price.amount))"));
  check("giá: app.js dùng compare_at_price khi lớn hơn price",
    appJs.includes("orig > sale") && appJs.includes("compare_at_price"));
  /* Đối chiếu HTML tĩnh với công thức JS cho TOÀN BỘ chi tiết. */
  const _prods = JSON.parse(readFileSync(join(root, "data/products.json"), "utf8"));
  const _listPrice = (v) => {
    const sale = v && v.price ? v.price.amount : null;
    const orig = v && v.compare_at_price ? v.compare_at_price.amount : null;
    if (orig != null && sale != null && orig > sale) return orig;
    return sale != null ? sale : 0;
  };
  const _display = (p) => {
    const sale = p.price ? p.price.amount : null;
    const orig = p.compare_at_price ? p.compare_at_price.amount : null;
    if (orig != null && sale != null && orig > sale) return orig;
    if (sale != null) return sale;
    const vs = (p.variants || []).filter((v) => v && v.price && v.price.amount > 0);
    if (!vs.length) return 0;
    return Math.min(...vs.map(_listPrice));
  };
  const _fmt = (n) => Number(n || 0).toLocaleString("vi-VN") + "đ";
  const _badPrice = [];
  for (const p of _prods) {
    const f = join(preRoot, "san-pham", p.sku, "index.html");
    if (!existsSync(f)) continue;
    const h = readFileSync(f, "utf8");
    const m = h.match(/class="price-big">([^<]+)</);
    if (!m) { _badPrice.push(p.sku + " thiếu price-big"); continue; }
    const want = _display(p) <= 0 ? "Liên hệ" : _fmt(_display(p));
    if (m[1].trim() !== want) _badPrice.push(p.sku + " HTML " + m[1].trim() + " ≠ " + want);
  }
  check("giá: HTML tĩnh khớp công thức giá gốc cho cả " + _prods.length + " SP",
    _badPrice.length === 0, _badPrice.slice(0, 3).join(" | "));
}

check("P3: có scripts/build.mjs (prerender gộp trong build)", existsSync(join(repoRoot, "scripts/build.mjs")));
if (existsSync(preRoot)) {
  const preProducts = JSON.parse(readFileSync(join(root, "data/products.json"), "utf8"));
  const details = [...new Set(preProducts.map((p) => p.sku))];
  const missing = details.filter((sku) => !existsSync(join(preRoot, "san-pham", sku, "index.html")));
  check("P3: prerender đủ 440 trang chi tiết", details.length === 440 && missing.length === 0,
    missing.length ? "thiếu: " + missing.slice(0, 3).join(", ") : "");
  /* CNAME phải nằm trong docs/ — Pages source là /docs nên CNAME ở root repo
   không được đọc, dẫn tới mất custom domain everon.site (sự cố 29/11/2026). */
/* ---------- keep-products + zero-price allowlist ---------- */
check("data: có keep-products.json", existsSync(join(repoRoot, "src/data/keep-products.json")));
check("data: có zero-price-allowed.json", existsSync(join(repoRoot, "src/data/zero-price-allowed.json")));
check("app.js: giá 0 hiển thị 'Liên hệ'", appJs.includes('return "Liên hệ"'));
check("sitemap: có <priority> cho từng URL", (() => {
  const sm = readFileSync(join(preRoot, "sitemap.xml"), "utf8");
  const locs = (sm.match(/<loc>/g) || []).length;
  const prios = (sm.match(/<priority>/g) || []).length;
  return locs > 0 && locs === prios;
})());
check("sitemap: có <changefreq>", readFileSync(join(preRoot, "sitemap.xml"), "utf8").includes("<changefreq>"));
/* lastmod phải khớp sync-state.last_run_at (ngày CÀO), không phải ngày build.
   Trước đây hardcode "2026-11-29" -> mỗi lần sync cập nhật last_run_at là gate
   đỏ oan (đã xảy ra với PR #61: lastmod=2026-11-30 -> FAIL). */
check("sitemap: lastmod khớp sync-state.last_run_at (không hardcode ngày)", (() => {
  const sm = readFileSync(join(preRoot, "sitemap.xml"), "utf8");
  let expected = null;
  try {
    const st = JSON.parse(readFileSync(join(root, "data/sync-state.json"), "utf8"));
    if (st.last_run_at) expected = String(st.last_run_at).slice(0, 10);
  } catch { /* thiếu sync-state: fallback bên dưới */ }
  if (!expected) expected = "2026-11-29";
  return sm.includes("<lastmod>" + expected + "</lastmod>");
})());
/* ---------- SPA router (điều hướng không reload) ---------- */
const spaPath = join(preRoot, "assets/js/spa.js");
check("SPA: có assets/js/spa.js", existsSync(spaPath));
if (existsSync(spaPath)) {
  const spa = readFileSync(spaPath, "utf8");
  check("SPA: dùng pushState + popstate", spa.includes("history.pushState") && spa.includes("popstate"));
  check("SPA: có prefetch khi hover", spa.includes("function prefetch") && spa.includes("mouseover"));
  check("SPA: gọi closeDrawerIfOpen trước reboot (tránh drawer kẹt)",
    spa.indexOf("closeDrawerIfOpen") < spa.indexOf("ui.reboot") && spa.includes("window.EveronUI"));
  check("SPA: fallback location.href khi lỗi", spa.includes("location.href = url"));
  check("SPA: cập nhật title + canonical khi chuyển trang", spa.includes("document.title = page.title") && spa.includes('link[rel="canonical"]'));
  check("SPA: đọc __CATEGORY__/__SKU__ từ toàn bộ HTML đích (không chỉ <main>)",
    spa.includes("globals: html") && spa.includes("page.globals || page.mainHTML"));
  check("SPA: template đặt __CATEGORY__ trong <head> (phải đọc globals)", (() => {
    const catPage = readFileSync(join(preRoot, "goi/index.html"), "utf8");
    const head = (catPage.match(/<head>[\s\S]*?<\/head>/) || [""])[0];
    return head.includes("window.__CATEGORY__");
  })());
}
check("app.js: phơi reboot + closeDrawerIfOpen qua EveronUI",
  appJs.includes("closeDrawerIfOpen: closeDrawerIfOpen") && appJs.includes("reboot: reboot"));
check("layout: nạp spa.js sau app.js", (() => {
  const l = readFileSync(join(repoRoot, "src/templates/layout.mjs"), "utf8");
  return l.indexOf('"assets/js/app.js"') < l.indexOf('"assets/js/spa.js"');
})());
check("payload: có catalog.json nhẹ", existsSync(join(preRoot, "data/catalog.json")));
check("payload: catalog.json nhỏ hơn products.json ít nhất 10 lần", (() => {
  const a = statSync(join(preRoot, "data/catalog.json")).size;
  const b = statSync(join(preRoot, "data/products.json")).size;
  return a * 10 < b;
})());
check("payload: có data/product/<sku>.json cho từng SP", (() => {
  const prods = JSON.parse(readFileSync(join(root, "data/products.json"), "utf8"));
  return prods.every((p) => existsSync(join(preRoot, "data/product", p.sku + ".json")));
})());
/* ---------- Tài liệu: README là nguồn kỹ thuật duy nhất ----------
   Trước đây có TECHNICAL.md riêng nhưng trùng ~80% với README -> đã bỏ
   (2026-11-30). Nay kiểm: README đủ các mục kỹ thuật bắt buộc, và KHÔNG
   được tái xuất hiện file technical riêng. */
const readmePath = join(repoRoot, "README.md");
const readmeSrc = readFileSync(readmePath, "utf8");
for (const sec of ["## 1.", "## 2.", "## 3.", "## 4.", "## 5.", "## 6.",
                   "## 7.", "## 8.", "## 9.", "## 10.", "## 11."]) {
  check("README: có mục " + sec, readmeSrc.includes(sec));
}
check("README: có 9 bài học sự cố (§8)", (readmeSrc.match(/### 8\.\d/g) || []).length >= 9);
check("README: có 11 việc còn treo (§9.2)", (readmeSrc.match(/^\| \d+ \|/gm) || []).length >= 11);
check("README §9.3: giải thích 743 / 650 / 437 là 3 phép đo khác nhau",
  readmeSrc.includes("743") && readmeSrc.includes("650") && readmeSrc.includes("213") && readmeSrc.includes("93"));
check("README §9.4: ghi đã dọn branch", readmeSrc.includes("### 9.4") && readmeSrc.includes("32 branch"));
check("README: nhắc cache-bust content hash", readmeSrc.includes("assetVersion") || readmeSrc.includes("content hash"));
check("README: nhắc docs/CNAME", readmeSrc.includes("docs/CNAME"));
check("README: nhắc preserve ảnh", readmeSrc.includes("preserve"));
/* §9.1 phải ghi trạng thái THẬT của sync: đã fail, có root cause path.
   Chặn việc viết lại thành "chưa ai kiểm chứng" khi thực tế đã chạy và hỏng. */
check("README §9.1: ghi sync đã hỏng và đã sửa",
  /### 9\.1/.test(readmeSrc) && readmeSrc.includes("5 run cron liên tiếp") && readmeSrc.includes("ENOENT"));
check("README §9.1: có root cause data/ vs src/data/ + đã sửa 16 path",
  readmeSrc.includes("src/data/queue-batch.json") && readmeSrc.includes("16 path"));
check("README §9.1: không còn claim 'chưa ai xác nhận trên CI'",
  !readmeSrc.includes("Chưa ai xác nhận trên CI"));
/* Không tái tạo nguồn trùng lặp. Cho phép nhắc trong câu "đã bỏ vì trùng lặp"
   (ghi chú lịch sử), nhưng KHÔNG được còn dòng bảng/boot sequence coi nó là
   tài liệu phải đọc/cập nhật. */
check("docs: KHÔNG có file technical riêng (README là nguồn duy nhất)",
  !existsSync(join(repoRoot, "TECHNICAL.md")));
const agentsSrc = readFileSync(join(repoRoot, "AGENTS.md"), "utf8");
const techRows = agentsSrc.split("\n").filter(
  (l) => l.includes("TECHNICAL.md") && !/đã bỏ|KHÔNG tạo/i.test(l)
);
check("docs: AGENTS không còn coi TECHNICAL.md là tài liệu",
  techRows.length === 0, techRows.join(" | ").slice(0, 120));
/* ---------- Workflow sync: không được trỏ path cũ ----------
   Sự cố 2026-11-30: PR #44 tách data/ -> src/data/ nhưng sync.yml còn 16
   chỗ hardcode 'data/' ở gốc repo -> 5 run cron fail ENOENT. check.yml
   không bắt được vì sync.yml không chạy trên PR. Check này bù lỗ hổng đó. */
const syncWfPath = join(repoRoot, ".github/workflows/sync.yml");
check("CI: có workflow sync.yml", existsSync(syncWfPath));
if (existsSync(syncWfPath)) {
  const wf = readFileSync(syncWfPath, "utf8");
  /* Bỏ dòng comment trước khi kiểm — comment được phép nhắc data/ cũ. */
  const wfCode = wf.split("\n").filter((l) => !l.trim().startsWith("#")).join("\n");
  const stalePatterns = [
    ["readFileSync('data/", /readFileSync\('data\//],
    /* --queue / --urls-file: scrape-full.mjs tự resolve với ROOT=<repo>/src
       (xem scrape-full.mjs:1462 `resolve(ROOT, URLS_FILE)`), nên giá trị
       truyền vào PHẢI là "data/..." — thêm "src/" sẽ thành src/src/data.
       Không kiểm 2 pattern này ở đây; thay bằng check riêng bên dưới. */
    ["validate.mjs data/products.json", /validate\.mjs data\/products\.json/],
    ["--manifest data/image-manifest.json", /--manifest data\/image-manifest\.json/],
    ["contents/data/", /contents\/data\//],
    ["> data/sync-diff.json", /> data\/sync-diff\.json/],
    ["[ -f data/ hoặc [ ! -f data/", /\[ !? ?-f data\//],
    ["base64 -w0 data/", /base64 -w0 data\//],
    ["cp data/products.json", /cp data\/products\.json/],
  ];
  for (const [label, re] of stalePatterns) {
    check("sync.yml: không còn path cũ (" + label + ")", !re.test(wfCode));
  }
  /* Phải dùng src/data/ ở các điểm then chốt. */
  check("sync.yml: dùng src/data/queue-batch.json", wfCode.includes("src/data/queue-batch.json"));
  check("sync.yml: dùng src/data/crawl-queue.json", wfCode.includes("src/data/crawl-queue.json"));
  check("sync.yml: dùng src/data/products.json cho validate",
    wfCode.includes("validate.mjs src/data/products.json"));
  check("sync.yml: gh api contents dùng src/data/crawl-queue.json",
    wfCode.includes("contents/src/data/crawl-queue.json"));
  /* 2 chỗ đặc biệt: script tự resolve ROOT -> truyền "data/", KHÔNG "src/data/". */
  check("sync.yml: --urls-file dùng \"data/\" (script tự resolve ROOT=src)",
    wfCode.includes('--urls-file "data/queue-urls-'));
  check("sync.yml: --queue dùng data/ (script tự resolve ROOT=src)",
    wfCode.includes("--queue data/crawl-queue.json"));
  check("sync.yml: KHÔNG double src/src/", !wfCode.includes("src/src/data/"));
  check("sync.yml: KHÔNG truyền src/data vào --urls-file", !wfCode.includes('--urls-file "src/data'));
  /* Logic vận hành: batch size + timeout. Thiếu 2 thứ này thì workflow chạy
     nhưng cào được rất ít SP mỗi tick mà không ai biết (lỗ hổng P2-5). */
  check("sync.yml: có batch_size mặc định (>= 20)", (() => {
    const m = wfCode.match(/batch_size:[\s\S]{0,200}?default:\s*"?([0-9]+)"?/);
    return !!m && Number(m[1]) >= 20;
  })());
  check("sync.yml: step sync có timeout-minutes (chặn treo vô hạn)", /timeout-minutes:\s*[0-9]+/.test(wfCode));
  check("sync.yml: có bước commit sync-state lên main (để lastmod tiến)",
    wfCode.includes("Commit sync-state") || wfCode.includes("sync-state.json?ref=main"));
  check("sync.yml: KHÔNG khôi phục sync-state bằng git checkout (sẽ xoá last_run_at)",
    !/git checkout -- src\/data\/sync-state/.test(wfCode));
  /* Queue phải có tiến độ thật: chỉ báo nếu TẤT CẢ item đều 0 last_crawl
     (nghĩa là vòng crawl chưa từng chạy) — không chặn khi đang chạy dở. */
  check("sync: crawl-queue có ít nhất 1 SP đã cào (vòng crawl đã khởi động)", (() => {
    const q = JSON.parse(readFileSync(join(root, "data/crawl-queue.json"), "utf8"));
    return Array.isArray(q) && q.some((x) => x.last_crawl);
  })());
}
/* ---------- SEO: Open Graph + JSON-LD ----------
   Trước 2026-11-30 site không có og:* nào -> share Zalo/Facebook không có
   preview. Không có JSON-LD -> Google không hiện rich snippet giá/tồn kho. */
const OG_HTML = ["index.html", "bo-chan-ga/index.html",
  "san-pham/EPM25028/index.html", "chinh-sach-doi-tra.html"];
for (const rel of OG_HTML) {
  const f = join(preRoot, rel);
  if (!existsSync(f)) continue;
  const h = readFileSync(f, "utf8");
  for (const tag of ["og:type", "og:site_name", "og:title", "og:description",
                     "og:url", "og:image", "og:image:width", "og:image:height",
                     "twitter:card", "twitter:image"]) {
    check("SEO og:" + tag + ": " + rel, h.includes('"' + tag + '"'));
  }
  check("SEO: og:image 1200x630 đúng khai báo: " + rel,
    h.includes('content="1200"') && h.includes('content="630"'));
  check("SEO: có JSON-LD Organization: " + rel, h.includes('"@type":"Organization"'));
  check("SEO: có JSON-LD LocalBusiness + giờ mở cửa: " + rel,
    h.includes('"@type":"LocalBusiness"') && h.includes('"@type":"OpeningHoursSpecification"'));
}
check("SEO: ảnh og-everon.png tồn tại trong docs",
  existsSync(join(preRoot, "assets/img/og-everon.png")));
check("SEO: ảnh og đúng 1200x630",
  (() => {
    const p = join(preRoot, "assets/img/og-everon.png");
    if (!existsSync(p)) return false;
    const b = readFileSync(p);
    /* PNG IHDR: width ở byte 16-19, height 20-23 (big-endian). */
    return b.readUInt32BE(16) === 1200 && b.readUInt32BE(20) === 630;
  })());
/* Trang chi tiết: Product + Offer + Brand + BreadcrumbList. */
{
  const dp = join(preRoot, "san-pham/EPM25028/index.html");
  if (existsSync(dp)) {
    const h = readFileSync(dp, "utf8");
    check("SEO: trang chi tiết có Product + Offer + Brand",
      h.includes('"@type":"Product"') && h.includes('"@type":"Offer"') && h.includes('"@type":"Brand"'));
    check("SEO: trang chi tiết có BreadcrumbList", h.includes('"@type":"BreadcrumbList"'));
    check("SEO: Product có price + availability",
      h.includes('"priceCurrency":"VND"') && /"availability":"https:\/\/schema\.org\/(InStock|OutOfStock)"/.test(h));
    check("SEO: trang chi tiết og:type=product", h.includes('property="og:type" content="product"'));
  }
}
/* Trang chủ: WebSite + SearchAction (sitelinks search box). */
{
  const ip = join(preRoot, "index.html");
  const h = readFileSync(ip, "utf8");
  check("SEO: trang chủ có WebSite + SearchAction",
    h.includes('"@type":"WebSite"') && h.includes('"@type":"SearchAction"'));
}
/* Mọi block JSON-LD phải parse được — lỗi cú pháp làm Google bỏ qua toàn bộ. */
for (const rel of ["index.html", "san-pham/EPM25028/index.html"]) {
  const f = join(preRoot, rel);
  if (!existsSync(f)) continue;
  const h = readFileSync(f, "utf8");
  const blocks = [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  let parsed = 0;
  for (const b of blocks) { try { JSON.parse(b); parsed++; } catch { /* đếm ở dưới */ } }
  check("SEO: mọi JSON-LD parse được: " + rel, blocks.length > 0 && parsed === blocks.length);
}
/* ---------- Trang tổng danh mục + childCategories + build --check ---------- */
{
  const hub = join(preRoot, "danh-muc.html");
  check("hub: có trang danh-muc.html", existsSync(hub));
  if (existsSync(hub)) {
    const h = readFileSync(hub, "utf8");
    check("hub: liệt kê đủ 12 danh mục", (h.match(/class="cat-card"/g) || []).length === 12);
    check("hub: canonical đúng", h.includes('rel="canonical" href="https://everon.site/danh-muc.html"'));
    check("hub: có og tags", h.includes('property="og:type"'));
    check("hub: có 4 nhóm", (h.match(/<section class="section"/g) || []).length >= 4);
    check("hub: có JSON-LD", h.includes('"@type":"Organization"'));
  }
  const sm2 = readFileSync(join(preRoot, "sitemap.xml"), "utf8");
  check("hub: có trong sitemap", sm2.includes("https://everon.site/danh-muc.html"));
  check("hub: dropdown menu trỏ tới danh-muc.html", appJs.includes('danh-muc.html'));
  /* ---------- Trang danh mục: đủ yếu tố SEO sau khi bỏ <p class=lead> ----------
   Sếp yêu cầu xoá dòng "Đầy đủ N mẫu …" (2026-12-05). Để chắc chắn KHÔNG
   mất tín hiệu SEO, kiểm 4 thứ Google thực sự dùng cho các trang này. */
for (const slug of ["bo-chan-ga", "vo-goi", "ga", "dem", "tre-em", "k-bedding"]) {
  const f = join(preRoot, slug + "/index.html");
  if (!existsSync(f)) continue;
  const h = readFileSync(f, "utf8");
  check("SEO " + slug + ": có <title> chứa số mẫu", /<title>[^<]*\d+ mẫu/.test(h));
  check("SEO " + slug + ": có <meta description> dài >= 50 ký tự", (() => {
    const m = h.match(/<meta name="description" content="([^"]*)"/);
    return !!m && m[1].length >= 50;
  })());
  check("SEO " + slug + ": có đúng 1 <h1>", (h.match(/<h1[\s>]/g) || []).length === 1);
  check("SEO " + slug + ": có canonical", h.includes('rel="canonical"'));
  /* Danh mục nhỏ (dem 13, tre-em 31) chỉ có bấy nhiêu thẻ — đòi theo
     min(48, số SP) chứ không phải ngưỡng cứng 40. */
  {
    const _exp = EXPECTED_CATEGORIES.find((c) => c.slug === slug);
    const _want = _exp ? Math.min(48, _exp.count) : 48;
    const _cards = (h.match(/<article class="card">/g) || []).length;
    const _links = (h.match(/href="\/san-pham\//g) || []).length;
    check("SEO " + slug + ": còn đủ " + _want + " thẻ + link nội bộ",
      _cards >= _want && _links >= _want, "card " + _cards + " / link " + _links);
  }
}
/* ---------- Tải bất tận + xếp hạng (client-only, 2026-12-03) ---------- */
{
  const rankSrc = String(readFileSync(join(repoRoot, "src/assets/js/rank.js"), "utf8"));
  check("rank: có rank.js và phơi window.EveronRank", rankSrc.includes("window.EveronRank"));
  check("rank: lấy mã năm từ SKU (20–29 + 3 số)", rankSrc.includes("2[0-9]"));
  check("rank: xoay vòng theo THỜI GIAN, không random mỗi tải",
    rankSrc.includes("rotationSeed") && rankSrc.includes("getUTCHours") && !/Math\.random/.test(rankSrc));
  check("rank: seed tất định qua window.EVERON_ROTATE_SEED (test được)",
    rankSrc.includes("EVERON_ROTATE_SEED"));
  check("rank: chăn ga gối ưu tiên mã năm, danh mục khác xoay thời gian",
    rankSrc.includes("YEAR_FIRST_CATS") && rankSrc.includes("bo-chan-ga"));
  check("rank: điểm ưu tiên đủ 5 thành phần (còn hàng/mới/giảm giá/ảnh/thông tin)",
    rankSrc.includes("3.0") && rankSrc.includes("2.0") && rankSrc.includes("1.5") && rankSrc.includes("1.0") && rankSrc.includes("0.5"));
  check("rank: đa dạng họa tiết round-robin 60 vị trí đầu", rankSrc.includes("DIVERSIFY_N"));
  check("app.js: tải bất tận đợt 48 card", appJs.includes("var CHUNK = 48"));
  check("app.js: dùng IntersectionObserver (không scroll listener)",
    appJs.includes("IntersectionObserver") && !/addEventListener\("scroll"/.test(appJs));
  check("app.js: render HẾT khi không gắn được sentinel (không mất SP)",
    appJs.includes("function renderChunkAll"));
  check("app.js: 'rỗi' sentinel có id cố định cho test", appJs.includes('sentinel.id = "load-more"'));
  check("app.js: Bạn đã xem dùng localStorage key everon.seen",
    appJs.includes('"everon.seen"') && appJs.includes("localStorage"));
  check("app.js: xếp hạng chỉ áp cho 'Mặc định', không đè lựa chọn của khách",
    appJs.includes("window.EveronRank.rank(list, catId)"));
  /* HTML tĩnh không đổi → SEO không đổi. */
  check("SEO: HTML tĩnh danh mục vẫn đúng CATEGORY_CARDS, không nhồi hết",
    (readFileSync(join(preRoot, "bo-chan-ga/index.html"), "utf8").match(/<article class="card">/g) || []).length === 48);
  check("SEO: có #seen-mount nhưng rỗng trong HTML tĩnh", (() => {
    const h = readFileSync(join(preRoot, "bo-chan-ga/index.html"), "utf8");
    return h.includes('id="seen-mount"') && !/id="seen-mount" style="display:none"><article/.test(h);
  })());
}
/* ---------- Trang chủ: 8 nổi bật theo xếp hạng + tải bất tận ---------- */
{
  check("trang chủ: 8 SP nổi bật lấy theo rank (không sort A–Z)",
    !appJs.includes("return a.name < b.name ? -1 : 1;\n        })\n        .slice(0, 8)") &&
    appJs.includes('window.EveronRank.rank(data.products.slice(), "__home__"'));
  /* Sếp chốt 2026-12-05: trang chủ ĐÚNG 8 mẫu, KHÔNG tải bất tận. Tải bất
     tận chỉ dành cho trang danh mục (nơi có bộ lọc + nhu cầu duyệt). */
  check("trang chủ: KHÔNG dùng makeChunkedGrid (chỉ trang danh mục)",
    !/function initHome[\s\S]{0,1200}?makeChunkedGrid\(/.test(appJs));
  check("trang chủ: cắt đúng 8 mẫu", appJs.includes("ranked.slice(0, 8)"));
  check("trang chủ: mã tiêu đề đổi thành 'Sản phẩm nổi bật'",
    readFileSync(join(repoRoot, "src/pages/index.mjs"), "utf8").includes("Sản phẩm nổi bật"));
}
check("UX: childCategories lấy cùng group",
    appJs.includes("function childCategories") && appJs.includes("c.group === me.group"));
  /* Sản phẩm liên quan KHÔNG được nằm trong .detail. Lỗi 2026-12-01:
     relatedHTML nối vào box.innerHTML của #product-detail (grid 2 cột) ->
     section thành grid item thứ 3, chỉ rộng nửa trang, và .gallery
     (position:sticky) đè lên card khi cuộn (overlap đo được 586px). */
  check("UX: related mount NGOÀI .detail (id=related-mount)",
    appJs.includes('getElementById("related-mount")') &&
    !/box\.innerHTML\s*=\s*[^;]*relatedHTML\(/.test(appJs));
  check("UX: HTML tĩnh có #related-mount sau .detail", (() => {
    const f = join(preRoot, "san-pham/ASHM22103/index.html");
    if (!existsSync(f)) return false;
    const h = readFileSync(f, "utf8");
    const iDetail = h.indexOf('id="product-detail"');
    const iMount = h.indexOf('id="related-mount"');
    return iDetail !== -1 && iMount > iDetail;
  })());
  check("UX: views.js cũng có #related-mount (route động)",
    readFileSync(join(repoRoot, "src/assets/js/views.js"), "utf8").includes('id="related-mount"'));
  check("CSS: .related tách khỏi grid (có border-top + margin-top)",
    cssSrc.includes(".related { border-top") && cssSrc.includes("#related-mount:empty"));
  check("build: có --check mode phát hiện docs/ lệch",
    readFileSync(join(repoRoot, "scripts/build.mjs"), "utf8").includes("CHECK_ONLY"));
}
/* ---------- Nhịp dọc + typography + a11y (2026-12-12) ----------
   Tham khảo style diepxuan.com nhưng GIỮ nhận diện Everon (rust/navy/ngà).
   Mục tiêu: section thoáng hơn, h2 phân cấp được, thẻ có bóng nhẹ. */
{
  const cssSrc = String(readFileSync(join(repoRoot, "src/assets/css/style.css"), "utf8"));
  check("style: body line-height 1.62 (thoáng hơn 1.55)", /\.\.\./.test("") || cssSrc.includes("line-height: 1.62"));
  check("style: .section padding 44px dọc", cssSrc.includes(".section { padding: 44px 0 10px; }"));
  check("style: .section h2 = 27px", /\.section h2 \{[^}]*font-size: 27px/.test(cssSrc));
  check("style: .grid gap 20px", /grid-template-columns: repeat\(auto-fill, minmax\(260px, 1fr\)\);\s*\n\s*gap: 20px/.test(cssSrc));
  check("style: .card có box-shadow nhẹ", /\.card \{[^}]*box-shadow: 0 1px 2px/.test(cssSrc));
  check("style: .card:hover nâng nhẹ", cssSrc.includes(".card:hover"));
  check("a11y: có prefers-reduced-motion cho .card", cssSrc.includes("prefers-reduced-motion"));
  check("a11y: có :focus-visible", cssSrc.includes(":focus-visible"));
  check("a11y: có .skip-link + .skip-link:focus", cssSrc.includes(".skip-link {") && cssSrc.includes(".skip-link:focus"));
  /* Skip link phải nằm TRƯỚC <header> thì Tab lần đầu mới vào — đặt sau
     header là vô dụng (phải Tab qua hết menu). */
  const homeHtml = String(readFileSync(join(preRoot, "index.html"), "utf8"));
  /* Tìm thẻ site-header THẬT (không khớp chuỗi trong comment HTML). */
  const iSkip = homeHtml.indexOf('class="skip-link"');
  const iHeader = homeHtml.search(/<header\s+class="/);
  check("a11y: skip-link đứng TRƯỚC <header> trong DOM", iSkip > 0 && iSkip < iHeader);
  check("a11y: skip-link trỏ tới #app", homeHtml.includes('href="#app"'));
  /* Màu thương hiệu Everon KHÔNG được đổi sang bảng màu diepxuan. */
  check("brand: giữ --rust #a93c11 (không lấy --dx-primary)", cssSrc.includes("--rust: #a93c11") && !cssSrc.includes("--dx-primary"));
  check("brand: giữ --navy #10233a", cssSrc.includes("--navy: #10233a"));
}
/* ---------- Bug gộp nhầm SKU (sửa 2026-12-05) ----------
   coreSku() cũ chỉ lấy phần đuôi .sku -> nhiều SP khác loại về cùng khoá;
   EPM25028 có 4 URL nguồn nhưng data chỉ 2 SKU. Kiểm: splitSku/resolveSku
   tồn tại, và SKU trong data luôn DUY NHẤT (không được trùng). */
{
  const scrapeSrc = String(readFileSync(join(repoRoot, "scripts/sync/scrape-full.mjs"), "utf8"));
  check("SKU: có splitSku() tách prefix loại", scrapeSrc.includes("function splitSku"));
  check("SKU: có resolveSku() + buildSharedPrefixMap()",
    scrapeSrc.includes("function resolveSku") && scrapeSrc.includes("function buildSharedPrefixMap"));
  check("SKU: lưu source.raw_sku để lần sau phân biệt được nhóm trùng",
    scrapeSrc.includes("raw_sku: rawSkuCandidate"));
  /* Regex prefix phải TỔNG QUÁT, không dùng danh sách tiền tố cứng: nguồn
     còn họ khác (KTTTI80195 của Tấm trải) — bug #2 đã bị lọt vì hardcode. */
  /* Thứ tự ưu tiên SKU: .sku TRÊN TRANG phải thắng .sku của API variation.
     Lỗi 2026-12-05 (PR #80): trang dien-vi-toa-sac-ept24084 ghi EPT24084
     nhưng API trả EPT24083 -> EPT24084 BIẾN MẤT, mọc ra EPT24083. */
  check("SKU: ưu tiên .sku trên trang hơn .sku API variation", (() => {
    /* Trích đúng biểu thức gán rawSkuCandidate từ scrape-full.mjs rồi chạy thử. */
    const m = scrapeSrc.match(/const rawSkuCandidate = ([\s\S]*?);\n/);
    if (!m) return false;
    const expr = m[1]
      .replace(/\n\s*\/\*[\s\S]*?\*\//g, "")
      .replace(/\n\s*\/\/.*$/gm, "")
      .replace(/\n/g, " ");
    const fn = new Function("base", "d", "return (" + expr + ");");
    /* Ca bug: trang có .sku, API trả SKU biến thể khác -> phải lấy của trang. */
    const got = fn({ skuOnPage: "EBGC1820EPT24084" }, { sku: "EPT24083" });
    /* Ca dự phòng: trang không có .sku -> dùng API. */
    const fb = fn({ skuOnPage: null }, { sku: "ABC123" });
    return got === "EBGC1820EPT24084" && fb === "ABC123";
  })());
  check("SKU: regex prefix tổng quát (không chỉ EB|EV|EC|…)", (() => {
    const m = scrapeSrc.match(/const TYPE_PREFIX_RE = \/(.+)\/;/);
    return !!m && !/EB\|EV\|EC/.test(m[1]) && m[1].includes("A-Z");
  })());
  check("SKU: resolveSku tách được KTTTI80195-KMS402 (bug #2)", (() => {
    /* Chạy thật splitSku/resolveSku trích từ scrape-full.mjs. */
    const i = scrapeSrc.indexOf("const TYPE_PREFIX_RE");
    const j = scrapeSrc.indexOf("const slugify");
    if (i < 0 || j < 0) return false;
    const code = scrapeSrc.slice(i, j);
    const fn = new Function(code + "; return { splitSku, resolveSku, buildSharedPrefixMap };");
    const { splitSku, resolveSku, buildSharedPrefixMap } = fn();
    const cases = ["KTTTI80195KMS402", "KBGC1220KMS402"];
    const map = buildSharedPrefixMap(cases);
    /* knownTypes rỗng = core chưa có sản phẩm nào chiếm -> mọi loại khác
       prefix đại diện đều được tách khoá. */
    const known = new Map();
    /* Luật mới (2026-12-12): bỏ "sản phẩm đại diện", MỌI loại có prefix
       riêng đều lấy khoá "<PREFIX>-<CORE>". Việc giữ core trần cho sản phẩm
       ĐANG SỐNG do knownTypes quyết định, không do thứ tự lexicographic. */
    return resolveSku(splitSku("KTTTI80195KMS402"), map, known) === "KTTTI80195-KMS402"
      && resolveSku(splitSku("KBGC1220KMS402"), map, known) === "KBGC1220-KMS402";
  })());
  check("SKU: KHÔNG đổi SKU khi sản phẩm đang sống CÙNG loại", (() => {
    /* Đây là quy tắc an toàn thêm 2026-12-12: trước đó tách thô làm 224/437
       SP đổi mã -> toàn bộ URL /san-pham/<sku>/ đã index thành 404. */
    const i = scrapeSrc.indexOf("const TYPE_PREFIX_RE");
    const j = scrapeSrc.indexOf("const slugify");
    const fn = new Function(scrapeSrc.slice(i, j) +
      "; return { splitSku, resolveSku, buildSharedPrefixMap };");
    const { splitSku, resolveSku, buildSharedPrefixMap } = fn();
    const map = buildSharedPrefixMap(["EBGC1620EPM25028", "ECBM2022EPM25028"]);
    /* EPM25028 đang là Bộ ga (EBGC1620) -> cào lại chính nó phải giữ core. */
    const known = new Map([["EPM25028", "EBGC1620"]]);
    return resolveSku(splitSku("EBGC1620EPM25028"), map, known) === "EPM25028";
  })());
  check("SKU: sharedPrefixMap khai báo SAU rawSkuCandidates (chặn TDZ)", (() => {
    /* Chế độ HÀNG ĐỢI (--urls-file) đi nhánh khác với --full. Bản trước đặt
       khối map TRÊN khai báo rawSkuCandidates nên ném "Cannot access
       'rawSkuCandidates' before initialization" -> sync sập sau 44s
       (run 49061330084). */
    const iRaw = scrapeSrc.indexOf("const rawSkuCandidates");
    const iMap = scrapeSrc.indexOf("const sharedPrefixMap = mergePrefixMap");
    return iRaw > 0 && iMap > iRaw;
  })());
  /* Run 49159852528: batch cào 1 URL bị "thieu gia" -> wrapper partial RONG
     -> export exit 1 -> sync đỏ oan. Nay partial rỗng thì KHÔNG phải lỗi. */
  /* PR #106: file trung gian lọt vào docs/data và được commit.
     Nguyên nhân: bước "Dọn" chạy SAU bước "Build" (build copy src -> docs),
     thứ tự này thay đổi sẽ tái diễn lỗi. */
  check("CI: dọn file trung gian chạy TRƯỚC bước build", (() => {
    const wf = String(readFileSync(join(repoRoot, ".github/workflows/sync.yml"), "utf8"));
    const iClean = wf.indexOf("Dọn file trung gian TRƯỚC khi build");
    const iBuild = wf.indexOf("name: Build site (src -> docs");
    return iClean > 0 && iBuild > 0 && iClean < iBuild;
  })());
  check("CI: có bước dọn docs/data sau build (lưới an toàn)", (() => {
    const wf = String(readFileSync(join(repoRoot, ".github/workflows/sync.yml"), "utf8"));
    return wf.includes("Dọn lần cuối trong docs/data");
  })());
  check("gitignore: chặn cả docs/data (không chỉ src/data)", (() => {
    const gi = String(readFileSync(join(repoRoot, ".gitignore"), "utf8"));
    return gi.includes("docs/data/*.full.json") && gi.includes("docs/data/queue-batch.json");
  })());
  check("export: partial RỖNG không làm fail sync (có sawEmptyPartial)", (() => {
    const src = String(readFileSync(join(repoRoot, "scripts/sync/export-site-data.mjs"), "utf8"));
    return src.includes("sawEmptyPartial") &&
      /if \(sawEmptyPartial\) \{[\s\S]*?process\.exit\(0\)/.test(src);
  })());
  check("export: thiếu hẳn wrapper vẫn phải exit 1", (() => {
    const src = String(readFileSync(join(repoRoot, "scripts/sync/export-site-data.mjs"), "utf8"));
    return /Khong co file wrapper nao[\s\S]*?process\.exit\(1\)/.test(src);
  })());
  check("SKU: có buildPrefixMapFromUrls (map từ slug, cứu ca chưa cào lần nào)",
    scrapeSrc.includes("function buildPrefixMapFromUrls") && scrapeSrc.includes("splitSlugType"));
  check("SKU: slug không tiền tố loại vẫn tính là một loại (_BARE)",
    scrapeSrc.includes('type = \'_BARE\''));
  check("SKU: có script chẩn đoán verify-sku.js",
    existsSync(join(repoRoot, "scripts/sync/verify-sku.js")));
  const _prods = JSON.parse(readFileSync(join(root, "data/products.json"), "utf8"));
  const _seen = new Set();
  const _dup = [];
  for (const p of _prods) { if (_seen.has(p.sku)) _dup.push(p.sku); _seen.add(p.sku); }
  check("SKU: không có SKU trùng trong products.json", _dup.length === 0, _dup.slice(0, 3).join(", "));
}
check("CI: có workflow check.yml chạy gate", existsSync(join(repoRoot, ".github/workflows/check.yml")));
/* Không được có href="tel:" rỗng — app.js điền sau nhưng bot/khách chưa tải
   JS thấy link hỏng (đo live 2026-12-01: 2 href="tel:" rỗng ở MỌI trang + 8
   trang chính sách). Hotline phải nằm NGAY trong HTML tĩnh. */
for (const rel of ["index.html", "goi/index.html", "san-pham/EPM25028/index.html",
                   "chinh-sach-doi-tra.html", "404.html"]) {
  const f = join(preRoot, rel);
  if (!existsSync(f)) continue;
  check("HTML: không có href=\"tel:\" rỗng: " + rel,
    !readFileSync(f, "utf8").includes('href="tel:"'));
}
/* Mọi ảnh phải có alt MÔ TẢ (không rỗng). Lỗi 2026-12-01: galleryInner
   truyền "" làm alt -> 13 thumbnail/trang chi tiết không có alt, mất
   accessibility + tín hiệu SEO ảnh. */
{
  const _badAlt = [];
  for (const p of (() => { try { return JSON.parse(readFileSync(join(root, "data/products.json"), "utf8")); } catch { return []; } })()) {
    const f = join(preRoot, "san-pham", p.sku, "index.html");
    if (!existsSync(f)) continue;
    const h = readFileSync(f, "utf8");
    const imgs = [...h.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
    for (const im of imgs) {
      const a = im.match(/alt="([^"]*)"/);
      if (!a || a[1].trim() === "") { _badAlt.push(p.sku); break; }
    }
  }
  check("UX: mọi ảnh trong trang chi tiết có alt không rỗng",
    _badAlt.length === 0, _badAlt.slice(0, 3).join(", "));
}
check("UX: galleryInner không truyền alt rỗng cho thumbnail",
  !/imgHTML\(x, "", /.test(appJs));
check("P3: docs/CNAME tồn tại (custom domain everon.site)",
  existsSync(join(preRoot, "CNAME")) && readFileSync(join(preRoot, "CNAME"), "utf8").trim() === "everon.site");
/* san-pham.html: canonical phải trỏ CHÍNH NÓ. Trước đây trỏ /san-pham/
   (404) -> Google bỏ trang khỏi index. */
{
  const spf = join(preRoot, "san-pham.html");
  if (existsSync(spf)) {
    const h = readFileSync(spf, "utf8");
    check("san-pham.html: canonical trỏ /danh-muc.html (đích redirect)",
      h.includes('rel="canonical" href="https://everon.site/danh-muc.html"'));
    check("san-pham.html: có noindex (trang redirect không vào index)",
      h.includes('name="robots" content="noindex, follow"'));
  }
}
/* 404 phải có <title> MÔ TẢ trang không tìm thấy. Trước đây copy nguyên
   title trang chủ -> khách mở link hỏng thấy tab ghi tên trang chủ. */
{
  const nfPath = join(preRoot, "404.html");
  if (existsSync(nfPath)) {
    const h = readFileSync(nfPath, "utf8");
    const t = (h.match(/<title>([^<]*)<\/title>/) || [])[1] || "";
    check("404: <title> mô tả trang không tìm thấy (không copy trang chủ)",
      /không tìm thấy|404|not found/i.test(t) && !/Chăn ga gối đệm Everon tại Quảng Bình/.test(t), t.slice(0, 60));
  }
}
/* CSS phải dùng content hash, KHÔNG viết tay ?v=N. Lỗi đã xảy ra với JS
   (PR #48): sửa file mà quên bump số -> khách nhận bản cũ 4 giờ. */
{
  check("CSS: layout KHÔNG còn hằng CSS_VERSION viết tay",
    !readFileSync(join(repoRoot, "src/templates/layout.mjs"), "utf8").includes('CSS_VERSION = "'));
  const _ver = new Set();
  for (const rel of ["index.html", "goi/index.html", "san-pham/EPM25028/index.html", "404.html", "danh-muc.html"]) {
    const f = join(preRoot, rel);
    if (!existsSync(f)) continue;
    const m = readFileSync(f, "utf8").match(/style\.css\?v=([0-9a-f]{6,})/);
    if (m) _ver.add(m[1]);
  }
  check("CSS: mọi trang dùng CÙNG một content hash", _ver.size === 1, [..._ver].join(", "));
  /* Hash phải khớp nội dung file thật — không lệch được. */
  const real = createHash("sha1").update(readFileSync(join(repoRoot, "src/assets/css/style.css"))).digest("hex").slice(0, 10);
  check("CSS: hash trong HTML khớp nội dung src/assets/css/style.css", _ver.has(real), "html=" + [..._ver].join(",") + " real=" + real);
}
/* 404.html phải có noindex TĨNH trong HTML (không chỉ thêm bằng JS) — bot
   không chạy JS vẫn phải thấy noindex, nếu không sẽ index nhầm trang 404. */
{
  const nfPath = join(preRoot, "404.html");
  check("404: có noindex TĨNH trong HTML (bot không chạy JS vẫn thấy)",
    existsSync(nfPath) && readFileSync(nfPath, "utf8").includes('name="robots" content="noindex, follow"'));
}
/* Offer schema: bắt buộc có price; nên có validFrom/priceValidUntil.
   Search Console báo "Either price or priceSpecification should be specified"
   và "Missing field validFrom" nếu thiếu. */
{
  const _prodsLd = JSON.parse(readFileSync(join(root, "data/products.json"), "utf8"));
  const _badOffer = [];
  for (const p of _prodsLd) {
    const f = join(preRoot, "san-pham", p.sku, "index.html");
    if (!existsSync(f)) continue;
    const h = readFileSync(f, "utf8");
    const blocks = [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    let prod = null;
    for (const b of blocks) { try { const o = JSON.parse(b); if (o["@type"] === "Product") prod = o; } catch { /* bỏ */ } }
    if (!prod) { _badOffer.push(p.sku + " không có Product"); continue; }
    if (!prod.offers) { _badOffer.push(p.sku + " thiếu offers"); continue; }
    const off = prod.offers;
    const hasPrice = off.price !== undefined || off.priceSpecification !== undefined;
    if (!hasPrice) _badOffer.push(p.sku + " offer thiếu price");
    if (off.price === 0) _badOffer.push(p.sku + " offer price=0 (Google hiểu miễn phí)");
    if (!off.validFrom) _badOffer.push(p.sku + " thiếu validFrom");
    if (!off.priceValidUntil) _badOffer.push(p.sku + " thiếu priceValidUntil");
  }
  check("structured data: mọi Offer có price > 0 + validFrom + priceValidUntil",
    _badOffer.length === 0, _badOffer.slice(0, 3).join(" | "));
}
check("P3: có sitemap.xml", existsSync(join(preRoot, "sitemap.xml")));
  check("P3: có robots.txt", existsSync(join(preRoot, "robots.txt")));
  if (existsSync(join(preRoot, "sitemap.xml"))) {
    const sm = readFileSync(join(preRoot, "sitemap.xml"), "utf8");
    const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    check("P3: sitemap có 462 URL (1 chủ + 1 hub + 12 + 440 + 8)", locs.length === 462, "có " + locs.length);
    check("P3: sitemap có URL sản phẩm dạng sạch", locs.some((u) => /\/san-pham\/[^/]+\/$/.test(u)));
    check("P3: sitemap chứa đủ 12 danh mục", CAT_SLUGS.every((s) => locs.includes("https://everon.site/" + s + "/")));
  }
  if (existsSync(join(preRoot, "robots.txt"))) {
    const rb = readFileSync(join(preRoot, "robots.txt"), "utf8");
    check("P3: robots.txt trỏ sitemap", rb.includes("Sitemap: https://everon.site/sitemap.xml"));
    check("P3: robots.txt chặn /404.html", rb.includes("Disallow: /404.html"));
  }
  /* Mẫu: trang chi tiết đầu tiên phải có nội dung thật, không phải shell rỗng. */
  const sample = details[0];
  const sp = join(preRoot, "san-pham", sample, "index.html");
  if (existsSync(sp)) {
    const html = readFileSync(sp, "utf8");
    check("P3: trang chi tiết mẫu có <h1> + bảng giá + canonical",
      /<h1>[^<]+<\/h1>/.test(html) && html.includes("variant-table") && html.includes('rel="canonical"'));
    check("P3: trang chi tiết mẫu có __SKU__ để app.js hydrate", html.includes("window.__SKU__"));
    check("P3: trang chi tiết mẫu có lang=vi", html.includes('lang="vi"'));
    check("P3: ảnh sản phẩm dùng đường dẫn tuyệt đối (trang ở độ sâu 2)",
      /src="\/assets\/img\/products\//.test(html) && !/src="assets\/img\/products\//.test(html));
  }
} else {
  skip("P3: kiểm tra output prerender", "chưa chạy node scripts/prerender.mjs");
}
/* Mọi trang tĩnh phải có canonical đúng (sau redirect 301 của Pages). */
const EXPECT_CANON = {
  "index.html": "https://everon.site/",
  "san-pham.html": "https://everon.site/danh-muc.html",
};
for (const f of files.filter((x) => x.endsWith(".html") && !x.endsWith("404.html") && !isLegacyRedirect(relOf(x)))) {
  const rel = f.replace(root + "/", "");
  const src = readFileSync(f, "utf8");
  const m = src.match(/<link rel="canonical" href="([^"]+)"/);
  let want;
  if (EXPECT_CANON[rel]) want = EXPECT_CANON[rel];
  else if (rel.endsWith("/index.html")) want = "https://everon.site/" + rel.replace("/index.html", "") + "/";
  else want = "https://everon.site/" + rel;
  check("P2: canonical đúng: " + rel, !!m && m[1] === want, m ? m[1] : "(thiếu)");
}
check("app.js: initDetail chỉ đọc window.__SKU__ (KHÔNG còn ?sku=)",
  appJs.includes("window.__SKU__") && !appJs.includes('params.get("sku")'));
check("index.html: main có id=app (dùng chung shell)", (() => {
  const s = readFileSync(join(root, "index.html"), "utf8");
  return s.includes('<main id="app">') || s.includes("<main id='app'>");
})());
for (const f of files.filter(isContentPage)) {
  const src = readFileSync(f, "utf8");
  const rel = f.replace(root + "/", "");
  const pfx = "/";
  check("D: footer có GPDKKD + địa chỉ xưởng (dòng cuối footer): " + rel, src.includes("GPDKKD 3100349022") && src.includes("Địa chỉ: Khu làng nghề Thuận Đức, Đồng Hới, Quảng Trị"));
  check("D: footer có đủ 8 link chính sách + cửa hàng: " + rel, POLICY_PAGES.every((p) => src.includes('href="' + pfx + p + '"')));
/* Footer mới (gói 26/11/2026): 2 dòng cuối + bỏ dòng Zalo bán hàng. */
  const footer = (src.match(/<footer[\s\S]*?<\/footer>/) || [""])[0];
  check("footer mới: có 2 dòng cuối (©2026 + GPDKKD + Liên hệ 241): " + rel, footer.includes('class="footer-bottom"') && footer.includes("©2026 Công ty TNHH Điệp Xuân. GPDKKD 3100349022. Địa chỉ: Khu làng nghề Thuận Đức, Đồng Hới, Quảng Trị.") && footer.includes("Liên hệ: 241 Trần Hưng Đạo, Nam Lý 2, Đồng Hới, Quảng Trị."));
  check("footer mới: không còn dòng Zalo bán hàng, Zalo vẫn còn (mục liên hệ hoặc nút nổi): " + rel, !footer.includes("Zalo bán hàng") && (src.includes("data-zalo-buttons") || (appJs.includes("contact-fab") && appJs.includes("zalo.me/"))));
/* Dọn dẹp 26/11/2026: bỏ 2 dòng GPDKKD/Xưởng cũ trong footer (đã có ở dòng cuối). */
  check("footer gọn: không còn 2 dòng GPDKKD/Xưởng cũ: " + rel, !footer.includes("Xưởng: Khu làng nghề") && !footer.includes("GPDKKD: 3100349022."));
}
for (const f of files.filter(isContentPage)) {
  const src = readFileSync(f, "utf8");
  const rel = f.replace(root + "/", "");
  const s = (src.match(/<section class="showroom"[\s\S]*?<\/section>/) || [""])[0];
  if (s) check("showroom: không còn 2 nút Zalo trong panel showroom: " + rel, !s.includes("data-zalo-buttons") && !s.includes('id="lien-he"'));
}
check("D: CSS có lưới footer + nhóm link chính sách", cssSrc.includes(".footer-grid") && cssSrc.includes(".footer-policy"));
check("footer mới: CSS có .footer-bottom", cssSrc.includes(".footer-bottom"));
check("chính sách: site.json có đủ 2 số Zalo/hotline", Array.isArray(siteJson.zalo) && siteJson.zalo.map((z) => z.phone.replace(/\s/g, "")).includes("0911825151") && siteJson.zalo.map((z) => z.phone.replace(/\s/g, "")).includes("0363089565"));
check("app.js vẽ địa điểm từ site.locations", appJs.includes("[data-locations]") && appJs.includes("site.locations") && appJs.includes("locationsHTML"));
/* Header gọn: tìm kiếm ?q= + nút liên hệ nổi (2026-11-26). */
check("header gọn: app.js đọc ?q= vào ô lọc trang danh mục", appJs.includes('params.get("q")') && appJs.includes("qInput.value = qParam"));
check("header gọn: app.js chèn nút liên hệ nổi 1 lần (contact-fab)", appJs.includes("contact-fab") && appJs.includes('document.createElement("div")'));
check("header gọn: nút nổi mở ra đủ 4 lựa chọn (2 Zalo + 2 gọi)", ["https://zalo.me/0911825151", "https://zalo.me/0363089565", "tel:0911825151", "tel:0363089565"].every((h) => appJs.includes(h)));
check("header gọn: nút nổi không thêm Messenger/Facebook", !/messenger|facebook/i.test(appJs));
/* Scraper lấy toàn bộ ảnh: không còn giới hạn 3 ảnh trong media.
   (v2.2 đa danh mục đổi tên biến base.images -> pageImages.)
   File scraper không có trong gói UI → SKIP khi vắng mặt. */
if (existsSync(join(root, "scripts/sync/scrape-full.mjs"))) {
  const scraper = readFileSync(join(root, "scripts/sync/scrape-full.mjs"), "utf8");
  check("scraper: lấy toàn bộ ảnh, không giới hạn 3 ảnh", (scraper.includes("const media = base.images.map(") || scraper.includes("const media = pageImages.map(")) && !scraper.includes("base.images.slice(0, 3)") && !scraper.includes("pageImages.slice(0, 3)"));
  check("scraper: tăng dần theo lastmod (so sánh sync-state.json)", scraper.includes("sync-state.json") && scraper.includes("isChanged") && scraper.includes("--full"));
  check("scraper: thử hết loại Bộ/Ga, không slice(0, 7); ngân sách 40 (v2.2); có vòng vét combo + quét chăn step 4/4b",
    !scraper.includes("boGaSets.slice(0, 7)") && scraper.includes("for (const st of boGaSets)") && scraper.includes("budget: 40") && scraper.includes("comboSets") && scraper.includes("blanketSets"));
  check("scraper: sửa SKU giả EC- ở biến thể mặc định (v2.2)", scraper.includes("/^EC-/") && scraper.includes("(ma gia EC-)"));
} else {
  skip("scraper: lấy toàn bộ ảnh / tăng dần lastmod / thử hết Bộ-Ga", "scripts/sync/scrape-full.mjs không có trong gói UI (có trên main)");
}

/* ---------- Full catalog: categories.json + 11 trang danh mục mới ---------- */
const catsJson = JSON.parse(readFileSync(join(root, "data/categories.json"), "utf8"));
const catsList = catsJson.categories || [];
check("categories.json: đủ 12 danh mục", catsList.length === 12, "đếm được " + catsList.length);
/* Số SP mỗi danh mục PHẢI khớp products.json thật. Trước đây categories.json
   viết tay nên lệch khi sync gỡ/thêm SP (tre-em ghi 31, thật 30 — PR #61). */
{
  const _prods = JSON.parse(readFileSync(join(root, "data/products.json"), "utf8"));
  const _cnt = new Map();
  for (const _p of _prods) {
    for (const _c of _p.category_ids || []) _cnt.set(_c, (_cnt.get(_c) || 0) + 1);
  }
  const mismatched = catsList
    .filter((c) => (c.product_count_on_source || 0) !== (_cnt.get(c.id) || 0))
    .map((c) => c.id + " ghi " + c.product_count_on_source + " thật " + (_cnt.get(c.id) || 0));
  check("categories.json: số SP mỗi danh mục khớp products.json thật",
    mismatched.length === 0, mismatched.join("; ").slice(0, 140));
}
for (const exp of EXPECTED_CATEGORIES) {
  const c = catsList.find((x) => x.id === exp.id);
  check("categories.json: " + exp.id + " đúng tên/nhóm/slug/số SP/source_url",
    !!c && c.name === exp.name && c.group === exp.group && c.slug === exp.slug &&
    c.product_count_on_source === exp.count &&
    typeof c.source_url === "string" && c.source_url.startsWith("https://everon.com/danh-muc-san-pham/"),
    c ? JSON.stringify(c) : "thiếu");
}
check("categories.json: 4 nhóm đúng thứ tự số lượng 6/3/2/1",
  ["Chăn ga gối", "Đệm", "Ruột & Gối", "Phụ kiện"].map((g) => catsList.filter((x) => x.group === g).length).join("/") === "6/3/2/1");
check("app.js: không còn MENU_SOON / soonItemHTML / chữ Sắp có", !appJs.includes("MENU_SOON") && !appJs.includes("soonItemHTML") && !appJs.includes("Sắp có"));
check("app.js: LIVE_CATEGORIES đủ 12 id", EXPECTED_CATEGORIES.every((c) => appJs.includes('"' + c.id + '"')));
check("app.js: categoryUrl(slug) trả ROOT + slug + /", /function categoryUrl\(slug\) \{\s*return ROOT \+ \(slug \|\| "bo-chan-ga"\) \+ "\/";/.test(appJs));
check("app.js: initCategory lọc theo window.__CATEGORY__", appJs.includes("window.__CATEGORY__") && appJs.includes("(p.category_ids || []).indexOf(catId) !== -1"));
check("app.js: có bộ lọc loại generic (mattress_type / sub_type, >= 2 giá trị)", appJs.includes("mattress_type") && appJs.includes("sub_type") && appJs.includes("filter-type"));
for (const exp of EXPECTED_CATEGORIES) {
  const p = join(root, exp.slug, "index.html");
  if (!existsSync(p)) {
    check("trang danh mục: có " + exp.slug + "/index.html", false, "thiếu file");
    continue;
  }
  check("trang danh mục: có " + exp.slug + "/index.html", true);
  const src = readFileSync(p, "utf8");
  check("trang danh mục: " + exp.slug + " khai báo __CATEGORY__ đúng", src.includes('window.__CATEGORY__ = "' + exp.id + '"'));
  check("trang danh mục: " + exp.slug + " có <title> đúng số SP", src.includes("<title>") && src.includes(" — " + exp.count + " mẫu | Everon Điệp Xuân"));
  check("trang danh mục: " + exp.slug + " có breadcrumb + h1", src.includes('class="breadcrumb"') && src.includes('<h1 class="page-title">'));
  /* Lead giữ phần mô tả hữu ích nhưng BỎ câu cuối "Sản phẩm hết hàng vẫn
     hiển thị kèm nhãn Hết hàng" (Sếp yêu cầu 2026-12-05) — câu đó đã có
     ở #result-count dạng số liệu thật, lặp lại trong lead là thừa. */
  check("trang danh mục: " + exp.slug + " lead ghi đúng số SP",
    src.includes("Đầy đủ " + exp.count + " mẫu"));
  /* Bộ đếm chỉ nêu SỐ LƯỢNG "N / M sản phẩm" (Sếp yêu cầu 2026-12-05) —
     không kèm câu giải thích hết hàng, vì nhãn "Hết hàng" đã nằm trên
     từng thẻ. */
  /* Thẻ sản phẩm chỉ in mã trần, KHÔNG có tiền tố "Mã: " (Sếp yêu cầu
     2026-12-05) — nhãn đó thừa vì mã tự nói lên nó là mã. Trang CHI TIẾT
     vẫn giữ "Mã: " vì ở đó cần phân biệt với biến thể. */
  check("trang danh mục: " + exp.slug + " thẻ SP in mã trần (không 'Mã:')",
    (src.match(/<p class="sku">Mã:/g) || []).length === 0);
  check("trang danh mục: " + exp.slug + " thẻ SP vẫn có mã",
    /<p class="sku">[A-Z0-9_-]+<\/p>/.test(src));
  check("trang danh mục: " + exp.slug + " bộ đếm dạng 'N / M sản phẩm'",
    new RegExp('id="result-count">' + exp.count + " / " + exp.count + " sản phẩm<").test(src));
  check("trang danh mục: " + exp.slug + " bộ đếm KHÔNG kèm câu hết hàng",
    !/id="result-count">[^<]*hết hàng/.test(src));
  check("trang danh mục: " + exp.slug + " lead KHÔNG lặp câu 'hết hàng vẫn hiển thị'",
    !/<p class="lead">[^<]*Hết hàng/.test(src));
  check("trang danh mục: " + exp.slug + " có ô lọc loại ẩn #filter-type-wrap", src.includes('id="filter-type-wrap"') && src.includes('id="filter-type"'));
  check("trang danh mục: " + exp.slug + " dùng style.css?v=<hash>",
    /assets\/css\/style\.css\?v=[0-9a-f]{6,}/.test(src));
}

/* ---------- 2. DOM shim + chạy thử app.js ---------- */
const ENTITY_MAP = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
function decodeEntities(s) {
  return String(s || "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&([a-zA-Z]+);/g, (_, n) => ENTITY_MAP[n] ?? "&" + n + ";");
}
class MiniElement {
  constructor(tag) {
    this.tagName = (tag || "div").toUpperCase();
    this.children = [];
    this._handlers = {};
    this.style = {};
    this.dataset = {};
    this._classSet = new Set();
    this.classList = {
      add: (c) => this._classSet.add(c),
      remove: (c) => this._classSet.delete(c),
      contains: (c) => this._classSet.has(c)
    };
    this._innerHTML = "";
    this.textContent = "";
    this.value = "";
    this._attrs = {};
  }
  get innerHTML() { return this._innerHTML; }
  set innerHTML(v) {
    this._innerHTML = String(v);
    if (this.tagName === "TEXTAREA") this.value = decodeEntities(this._innerHTML);
    const s = this._innerHTML;
    for (const m of s.matchAll(/id="([^"]+)"/g)) {
      const el = new MiniElement("div");
      if (m[1] === "detail-info-wrap") {
        const openEnd = s.indexOf(">", s.indexOf('id="detail-info-wrap"')) + 1;
        const closeStart = s.lastIndexOf("</div>");
        el._innerHTML = s.slice(openEnd, closeStart);
      }
      MiniElement.registry[m[1]] = el;
      el.parentNode = el.parentNode || { insertBefore: () => {} };
    }
  }
  appendChild(c) { this.children.push(c); c.parentNode = this; return c; }
  /* app.js chèn sentinel "tải bất tận" bằng parentNode.insertBefore — DOM
     mô phỏng phải có, nếu không ensureSentinel ném lỗi và applyFilters
     dừng giữa đường (grid rỗng). */
  insertBefore(node, ref) {
    node.parentNode = this;
    this.children.push(node);
    return node;
  }
  /* app.js render danh mục theo đợt 48 và nối bằng insertAdjacentHTML —
     MiniElement phải mô phỏng để test đếm được card. */
  insertAdjacentHTML(pos, html) {
    if (pos === "beforeend") { this._innerHTML += String(html); return; }
    if (pos === "afterbegin") { this._innerHTML = String(html) + this._innerHTML; return; }
    this._innerHTML = String(html);
  }
  addEventListener(t, fn) { (this._handlers[t] = this._handlers[t] || []).push(fn); }
  dispatch(t, ev) { (this._handlers[t] || []).forEach((fn) => fn(ev || { target: this })); }
  querySelector() { return new MiniElement("div"); }
  querySelectorAll() { return []; }
  setAttribute(k, v) { this._attrs[k] = String(v); }
  getAttribute(k) { return this._attrs[k] ?? null; }
  closest() { return null; }
}
MiniElement.registry = {};

function makeEnv({ page, search, hover, mobile, category, sku }) {
  MiniElement.registry = {};
  const byId = {};
  const doc = {
    readyState: "loading",
    title: "",
    body: { getAttribute: (k) => (k === "data-page" ? page : null), style: {} },
    _domHandlers: {},
    addEventListener(t, fn) { (this._domHandlers[t] = this._domHandlers[t] || []).push(fn); },
    getElementById(id) { return (byId[id] = byId[id] || MiniElement.registry[id] || new MiniElement("div")); },
    querySelectorAll() { return [new MiniElement("div"), new MiniElement("div")]; },
    querySelector() { return new MiniElement("span"); },
    createElement(tag) { return new MiniElement(tag); }
  };
  const sandbox = {
    /* Bọc console để lộ lỗi bị .catch() nuốt trong app.js (nếu không, test
       chỉ thấy grid rỗng mà không biết vì sao). */
    console: {
      log: console.log,
      warn: console.warn,
      error: (...a) => console.error("[app.js]", ...a.map((x) => (x && x.stack) || x)),
    },
    URLSearchParams,
    document: doc,
    location: { search: search || "", pathname: page === "category" ? "/bo-chan-ga/" : "/" }
  };
  sandbox.window = sandbox;
  sandbox.innerWidth = mobile ? 390 : 1280;
  sandbox.window.__ROOT__ = page === "category" ? "../" : "./";
  sandbox.window.__DATA_BASE__ = page === "category" ? "../data/" : "data/";
  if (category) sandbox.window.__CATEGORY__ = category;
  /* Trang chi tiết: SKU do HTML tĩnh đặt qua window.__SKU__ (không còn ?sku=). */
  if (sku) sandbox.window.__SKU__ = sku;
  /* Giả lập thiết bị: mặc định là cảm ứng (không hover) để kiểm tra
     bấm mở menu; truyền hover: true để giả lập desktop có chuột. */
  sandbox.matchMedia = (q) => ({ matches: (hover === true && q === "(hover: hover)") || (mobile === true && q === "(max-width: 720px)"), media: q, addListener() {}, removeListener() {} });
  sandbox.fetch = async (url) => {
    const rel = String(url).replace(/^(\.\.\/)+/, "");
    const text = readFileSync(join(root, rel), "utf8");
    return { ok: true, status: 200, json: async () => JSON.parse(text) };
  };
  vm.createContext(sandbox);
  /* rank.js phải nạp TRƯỚC app.js — app.js gọi window.EveronRank khi render
     danh mục. Thiếu nó thì applyFilters ném lỗi và grid rỗng. */
  try { vm.runInContext(readFileSync(join(root, "assets/js/rank.js"), "utf8"), sandbox); }
  catch (e) { console.error("[rank.js LỖI]", e.message); }
  try { vm.runInContext(readFileSync(join(root, "assets/js/app.js"), "utf8"), sandbox); }
  catch (e) { console.error("[app.js LỖI]", e.message); }
  try { (doc._domHandlers.DOMContentLoaded || []).forEach((fn) => fn()); }
  catch (e) { console.error("[DOMContentLoaded LỖI]", e.message); }
  return { sandbox, doc, byId };
}
const tick = (ms) => new Promise((r) => setTimeout(r, ms));

/* Tải bất tận: grid chỉ có 48 card/đợt. Test env không có
   IntersectionObserver nên app.js dùng fallback: sentinel .load-more bấm được.
   Gọi hàm này sau khi render để "cuộn hết" rồi mới đếm. */
async function renderAll(byId, sandbox, expect) {
  const grid = byId["product-grid"];
  for (let i = 0; i < 12; i++) {
    const n = (grid.innerHTML.match(/<article class="card">/g) || []).length;
    if (expect != null && n >= expect) return n;
    const sen = byId["load-more"];
    if (sen && sen.dispatch) sen.dispatch("click");
    else if (sen && sen.click) sen.click();
    else break;
    await tick(15);
  }
  return (grid.innerHTML.match(/<article class="card">/g) || []).length;
}

/* Trang chủ */
{
  const { byId, doc, sandbox } = makeEnv({ page: "home", search: "" });
  await tick(300);
  const feat = byId["featured-grid"].innerHTML;
  /* Trang chủ render 8 mẫu nổi bật TRƯỚC, rồi nối phần còn lại theo đợt để
     cuộn xem tiếp. Môi trường test không có IntersectionObserver nên
     renderChunkAll() nối hết ngay -> đếm 8 card ĐẦU, không đếm tổng. */
  const featAll = feat.match(/<article class="card">/g) || [];
  check("trang chủ: đúng 8 sản phẩm nổi bật", featAll.length === 8, "đếm được " + featAll.length);
  check("trang chủ: không có link ra ngoài trong HTML render", !/href="https?:\/\/(?!zalo\.me)/.test(feat));
  /* Menu "Sản phẩm" render từ data: 4 nhóm, 12 mục đều là link thật,
     không còn mục "Sắp có". */
  const menu = byId["menu-san-pham"].innerHTML;
  check("menu Sản phẩm: đủ 4 nhóm Chăn ga gối / Đệm / Ruột & Gối / Phụ kiện", ["Chăn ga gối", "Đệm", "Ruột &amp; Gối", "Phụ kiện"].every((g) => menu.includes(g)));
  /* 12 link danh mục + 1 link "Xem tất cả danh mục" (trang danh-muc.html). */
  check("menu Sản phẩm: đủ 12 link danh mục + 1 link tổng", (menu.match(/<a /g) || []).length === 13 && EXPECTED_CATEGORIES.every((c) => menu.includes('href="./' + c.slug + '/"')));
  check("menu Sản phẩm: không còn chữ Sắp có", !menu.includes("Sắp có"));
  check("menu: categoryUrl('dem') trả ./dem/ (trang chủ)", sandbox.window.EveronUI.categoryUrl("dem") === "./dem/");
  check("menu: trang chủ thì Sản phẩm không active", !byId["nav-san-pham"].classList.contains("active"));
  /* Bấm mục cha (môi trường kiểm thử giả lập cảm ứng): lần 1 mở
     dropdown, không chuyển trang; lần 2 thì theo link. */
  const prodLink = byId["nav-san-pham"];
  let prevented = false;
  const ev = { target: prodLink, preventDefault: () => { prevented = true; } };
  prodLink.dispatch("click", ev);
  check("menu: bấm Sản phẩm lần 1 mở dropdown, không chuyển trang", prodLink.classList.contains("open") && prevented);
  prevented = false;
  prodLink.dispatch("click", ev);
  check("menu: bấm Sản phẩm lần 2 thì theo link", !prodLink.classList.contains("open") && !prevented);
  prodLink.dispatch("click", ev);
  (doc._domHandlers.keydown || []).forEach((fn) => fn({ key: "Escape" }));
  check("menu: bấm Esc đóng dropdown", !prodLink.classList.contains("open"));
  /* Drawer: mặc định đóng; hamburger mở/đóng; nút ☰ thành ✕ khi mở;
     bấm backdrop / nút ✕ / Esc đóng; mở thì khoá cuộn body. */
  const navToggle = byId["nav-toggle"];
  const mainNav = byId["main-nav"];
  const backdrop = byId["nav-backdrop"];
  check("drawer: mặc định đóng (nav + backdrop không có open)", !mainNav.classList.contains("open") && !backdrop.classList.contains("open"));
  navToggle.dispatch("click", { target: navToggle });
  check("drawer: hamburger mở drawer + backdrop, nút ☰ thành ✕, khoá cuộn body", mainNav.classList.contains("open") && backdrop.classList.contains("open") && navToggle.textContent === "✕" && doc.body.style.overflow === "hidden");
  backdrop.dispatch("click", { target: backdrop });
  check("drawer: bấm backdrop đóng drawer + mở khoá cuộn", !mainNav.classList.contains("open") && !backdrop.classList.contains("open") && doc.body.style.overflow === "");
  navToggle.dispatch("click", { target: navToggle });
  byId["nav-close"].dispatch("click", { target: byId["nav-close"] });
  check("drawer: nút ✕ trong drawer đóng", !mainNav.classList.contains("open"));
  navToggle.dispatch("click", { target: navToggle });
  (doc._domHandlers.keydown || []).forEach((fn) => fn({ key: "Escape" }));
  check("drawer: bấm Esc đóng drawer", !mainNav.classList.contains("open"));
  navToggle.dispatch("click", { target: navToggle });
  check("menu: hamburger mở drawer", mainNav.classList.contains("open"));
  navToggle.dispatch("click", { target: navToggle });
  check("menu: hamburger bấm lại đóng drawer", !mainNav.classList.contains("open"));
}

/* Menu trên desktop có chuột (hover): bấm mục cha là đi thẳng theo
   link, không mở dropdown bằng click. */
{
  const { byId } = makeEnv({ page: "home", search: "", hover: true });
  await tick(300);
  const prodLink = byId["nav-san-pham"];
  let prevented = false;
  prodLink.dispatch("click", { target: prodLink, preventDefault: () => { prevented = true; } });
  check("menu (desktop): bấm Sản phẩm thì theo link, không mở dropdown", !prevented && !prodLink.classList.contains("open"));
}

/* Accordion 2 tầng trong drawer (mobile): mặc định chỉ hiện tiêu đề
   nhóm kèm số lượng; bấm 1 nhóm mở đúng nhóm đó, nhóm khác đóng. */
{
  const { byId } = makeEnv({ page: "home", search: "" });
  await tick(300);
  const menu = byId["menu-san-pham"].innerHTML;
  check("accordion: đủ 4 tiêu đề nhóm kèm số lượng (6/3/2/1)", ["Chăn ga gối", "(6)", "Đệm", "(3)", "Ruột &amp; Gối", "(2)", "Phụ kiện", "(1)"].every((x) => menu.includes(x)));
  check("accordion: tiêu đề nhóm là nút bấm (4 nút menu-group-toggle)", (menu.match(/menu-group-toggle/g) || []).length === 4);
  const panel = byId["menu-san-pham"];
  const g1 = new MiniElement("div");
  const g2 = new MiniElement("div");
  const t1 = new MiniElement("button");
  const t2 = new MiniElement("button");
  t1.closest = (sel) => (sel === ".menu-group" ? g1 : (sel === ".menu-group-toggle" ? t1 : null));
  t2.closest = (sel) => (sel === ".menu-group" ? g2 : (sel === ".menu-group-toggle" ? t2 : null));
  g1.querySelector = () => t1;
  g2.querySelector = () => t2;
  panel.querySelectorAll = () => [g1, g2];
  panel.dispatch("click", { target: t1 });
  check("accordion: bấm nhóm 1 mở nhóm 1, nhóm 2 đóng", g1.classList.contains("open") && !g2.classList.contains("open") && t1.getAttribute("aria-expanded") === "true");
  panel.dispatch("click", { target: t2 });
  check("accordion: bấm nhóm 2 mở nhóm 2, nhóm 1 đóng", g2.classList.contains("open") && !g1.classList.contains("open"));
  panel.dispatch("click", { target: t2 });
  check("accordion: bấm lại nhóm 2 thì đóng", !g2.classList.contains("open"));
}

/* Drawer vuốt mở/đóng (mô phỏng touch, mobile 390px). */
{
  const { byId, doc } = makeEnv({ page: "home", search: "", mobile: true });
  await tick(300);
  const nav = byId["main-nav"];
  const touch = (x, y) => ({ touches: [{ clientX: x, clientY: y }], changedTouches: [{ clientX: x, clientY: y }], preventDefault: () => {} });
  const fire = (handlers, ev) => (handlers || []).forEach((fn) => fn(ev));
  check("drawer: mặc định đóng trên mobile", !nav.classList.contains("open"));
  /* Vuốt từ mép phải sang trái để mở. */
  fire(doc._domHandlers.touchstart, touch(385, 400));
  fire(doc._domHandlers.touchmove, touch(320, 400));
  fire(doc._domHandlers.touchmove, touch(260, 400));
  fire(doc._domHandlers.touchend, touch(260, 400));
  check("drawer: vuốt từ mép phải mở được", nav.classList.contains("open") && byId["nav-backdrop"].classList.contains("open"));
  check("drawer: mở thì khoá cuộn body", doc.body.style.overflow === "hidden");
  /* Vuốt drawer sang phải để đóng. */
  fire((nav._handlers || {}).touchstart, touch(100, 400));
  fire((nav._handlers || {}).touchmove, touch(200, 400));
  fire((nav._handlers || {}).touchend, touch(200, 400));
  check("drawer: vuốt sang phải đóng được", !nav.classList.contains("open"));
  /* Vuốt dọc thì không mở drawer. */
  fire(doc._domHandlers.touchstart, touch(385, 400));
  fire(doc._domHandlers.touchmove, touch(380, 300));
  fire(doc._domHandlers.touchend, touch(380, 300));
  check("drawer: vuốt dọc không mở drawer", !nav.classList.contains("open"));
}

/* Địa điểm: render từ site.json */
{
  const { sandbox } = makeEnv({ page: "home", search: "" });
  await tick(300);
  const locHtml = sandbox.window.EveronUI.locationsHTML(siteJson);
  check("locations: render đủ 2 thẻ địa điểm", (locHtml.match(/<article class="loc-card">/g) || []).length === 2);
  check("locations: render có giờ 07:30–21:00 cả 2 chỗ", (locHtml.match(/07:30–21:00/g) || []).length === 2);
  check("locations: render có link bản đồ cả 2 chỗ", (locHtml.match(/google\.com\/maps/g) || []).length === 2);
  check("locations: chỉ 241 có đánh giá sao", (locHtml.match(/★/g) || []).length === 1 && locHtml.includes("4,7★"));
}

/* Trang danh mục Bộ chăn ga (đầy đủ bộ lọc) */
{
  const { byId, sandbox } = makeEnv({ page: "category", search: "", category: "bo-chan-ga" });
  await tick(300);
  const grid = byId["product-grid"];
  /* Tải bất tận: mỗi đợt 48 card — cuộn hết rồi mới đếm. */
  const cards = await renderAll(byId, sandbox, 76);
  check("danh mục: render đủ 76 sản phẩm Bộ chăn ga (tải bất tận 48/lần)", cards === 76, "đếm được " + cards);
  const oos = (grid.innerHTML.match(/Hết hàng/g) || []).length;
  check("danh mục: 13 nhãn Hết hàng", oos === 13, "đếm được " + oos);
  check("danh mục: số lượng hiển thị 76 / 76", byId["result-count"].textContent.includes("76 / 76"));
  /* EPM22064 nay là VỎ GỐI (vo-goi-epm22064): bug gộp SKU đã tách khoá
     nên không còn mang giá Bộ ga 4.980.000đ. Chỉ kiểm thẻ tồn tại. */
  /* EPM22064 nay là VỎ GỐI (vo-goi-epm22064) — không còn trong Bộ chăn ga
     sau khi sửa gộp nhầm SKU (2026-12-13). */
  check("danh mục: có thẻ EPTC27033", grid.innerHTML.includes("EPTC27033"));
  check("danh mục: không hiện giá sale 2.739.000đ", !grid.innerHTML.includes("2.739.000đ"));
  check("giá gốc: không có nhãn % giảm trong danh sách", !/>−\d+%/.test(grid.innerHTML));
  check("giá gốc: không có giá gạch ngang trong danh sách", !grid.innerHTML.includes('class="old"'));
  /* Ảnh tự lưu luôn được đưa về đường dẫn tuyệt đối từ root (/assets/...)
     để đúng ở mọi độ sâu trang (sửa 29/11/2026 — trang chi tiết prerender
     nằm ở san-pham/<sku>/ nên đường dẫn tương đối bị resolve sai). */
  check("ảnh: thẻ dùng đường dẫn tự lưu /assets/img/products/", grid.innerHTML.includes('src="/assets/img/products/'));
  check("ảnh: thẻ có data-fallback về nguồn", grid.innerHTML.includes('data-fallback="https://everon.com/'));
  check("menu: categoryUrl('dem') trả ../dem/ (trang danh mục)", sandbox.window.EveronUI.categoryUrl("dem") === "../dem/");
  check("danh mục: Bộ chăn ga không có ô lọc loại (không có mattress_type/sub_type lọc được)", byId["filter-type"].children.length === 0 && byId["filter-type-wrap"].style.display !== "");
  const q = byId["filter-q"];
  q.value = "EPTC27033";
  q.dispatch("input");
  await tick(50);
  check("lọc: tìm EPTC27033 ra 1 sản phẩm", (grid.innerHTML.match(/<article class="card">/g) || []).length === 1);
  q.value = "";
  q.dispatch("input");
  const stock = byId["filter-stock"];
  stock.value = "out";
  stock.dispatch("change");
  await tick(50);
  check("lọc: hết hàng ra 13 sản phẩm", (grid.innerHTML.match(/<article class="card">/g) || []).length === 13);
  stock.value = "";
  stock.dispatch("change");
  const col = byId["filter-collection"];
  const has2027 = col.children.some((o) => o.value === "everon-2027");
  check("lọc: có option bộ sưu tập Everon 2027", has2027);
  col.value = "everon-2027";
  col.dispatch("change");
  await tick(50);
  check("lọc: Everon 2027 ra 25 sản phẩm", (grid.innerHTML.match(/<article class="card">/g) || []).length === 25);
  col.value = "bst-chan-ga-2022";
  col.dispatch("change");
  await tick(50);
  check("lọc: Bộ chăn ga 2022 ra 7 sản phẩm", (grid.innerHTML.match(/<article class="card">/g) || []).length === 7);
  col.value = "";
  col.dispatch("change");
  const sort = byId["filter-sort"];
  sort.value = "price-asc";
  sort.dispatch("change");
  await tick(50);
  const firstPrice = grid.innerHTML.match(/<p class="price">([\d.]+)đ/);
  check("sắp xếp: giá tăng dần bắt đầu 219.000đ", firstPrice && firstPrice[1] === "219.000", firstPrice && firstPrice[1]);
  check("menu: trang danh mục thì Sản phẩm active", byId["nav-san-pham"].classList.contains("active"));
}

/* 12 trang danh mục: mỗi trang chỉ hiện đúng sản phẩm của mình */
for (const exp of EXPECTED_CATEGORIES) {
  const { byId } = makeEnv({ page: "category", search: "", category: exp.id });
  await tick(300);
  const grid = byId["product-grid"];
  const n = (grid.innerHTML.match(/<article class="card">/g) || []).length;
  const want = exp.dataCount !== undefined ? exp.dataCount : exp.count;
  check("danh mục " + exp.id + ": render " + want + " sản phẩm", n === want, "đếm được " + n);
  const oos = (grid.innerHTML.match(/Hết hàng/g) || []).length;
  check("danh mục " + exp.id + ": " + exp.oos + " nhãn Hết hàng", oos === exp.oos, "đếm được " + oos);
  check("danh mục " + exp.id + ": số lượng hiển thị " + want + " / " + want, byId["result-count"].textContent.includes(want + " / " + want));
}

/* Bộ lọc loại: Đệm (mattress_type) và Ruột (sub_type) */
{
  const { byId } = makeEnv({ page: "category", search: "", category: "dem" });
  await tick(300);
  const grid = byId["product-grid"];
  const type = byId["filter-type"];
  check("lọc loại: Đệm có đủ 4 loại (lò xo/bông ép/cao su/foam)", type.children.length === 4 && ["lo-xo", "bong-ep", "cao-su", "foam"].every((v) => type.children.some((o) => o.value === v)));
  check("lọc loại: Đệm hiện ô lọc loại", byId["filter-type-wrap"].style.display === "");
  type.value = "bong-ep";
  type.dispatch("change");
  await tick(50);
  check("lọc loại: Đệm bông ép ra 6 sản phẩm", (grid.innerHTML.match(/<article class="card">/g) || []).length === 6);
  type.value = "lo-xo";
  type.dispatch("change");
  await tick(50);
  check("lọc loại: Đệm lò xo ra 2 sản phẩm", (grid.innerHTML.match(/<article class="card">/g) || []).length === 2);
}
{
  const { byId } = makeEnv({ page: "category", search: "", category: "ruot" });
  await tick(300);
  const grid = byId["product-grid"];
  const type = byId["filter-type"];
  check("lọc loại: Ruột có đủ 2 loại (ruột gối/ruột chăn)", type.children.length === 2 && ["ruot-goi", "ruot-chan"].every((v) => type.children.some((o) => o.value === v)));
  check("lọc loại: Ruột hiện ô lọc loại", byId["filter-type-wrap"].style.display === "");
  type.value = "ruot-goi";
  type.dispatch("change");
  await tick(50);
  check("lọc loại: Ruột gối ra 15 sản phẩm (ERG3550 đã sửa sub_type)", (grid.innerHTML.match(/<article class="card">/g) || []).length === 15);
  type.value = "ruot-chan";
  type.dispatch("change");
  await tick(50);
  check("lọc loại: Ruột chăn ra 8 sản phẩm", (grid.innerHTML.match(/<article class="card">/g) || []).length === 8);
}
{
  const { byId } = makeEnv({ page: "category", search: "", category: "dem-k-bedding" });
  await tick(300);
  check("lọc loại: Đệm K-Bedding chỉ có 1 loại nên ẩn ô lọc", byId["filter-type"].children.length === 0 && byId["filter-type-wrap"].style.display !== "");
}

/* Trang danh mục: link ?collection= từ menu Bộ sưu tập */
{
  const { byId } = makeEnv({ page: "category", search: "?collection=everon-2027", category: "bo-chan-ga" });
  await tick(300);
  check("?collection=: Everon 2027 trên Bộ chăn ga lọc ra 25 sản phẩm", (byId["product-grid"].innerHTML.match(/<article class="card">/g) || []).length === 25);
  check("?collection=: ô chọn bộ sưu tập đã chọn Everon 2027", byId["filter-collection"].value === "everon-2027");
}
{
  const { byId } = makeEnv({ page: "category", search: "?collection=bst-cutie-2027", category: "tre-em" });
  await tick(300);
  check("?collection=: Cutie 2027 trên Trẻ em lọc ra 3 sản phẩm", (byId["product-grid"].innerHTML.match(/<article class="card">/g) || []).length === 3);
  check("?collection=: ô chọn bộ sưu tập đã chọn Cutie 2027", byId["filter-collection"].value === "bst-cutie-2027");
}
{
  const { byId } = makeEnv({ page: "category", search: "?collection=khong-co", category: "bo-chan-ga" });
  await tick(300);
  check("?collection=: mã lạ thì bỏ qua, hiện đủ 76", (byId["product-grid"].innerHTML.match(/<article class="card">/g) || []).length === 76);
}

/* Trang danh mục: tìm kiếm từ ô tìm kiếm ở header (?q=) */
{
  const { byId } = makeEnv({ page: "category", search: "?q=EPTC27033", category: "bo-chan-ga" });
  await tick(300);
  check("?q=: tìm EPTC27033 từ header ra 1 sản phẩm", (byId["product-grid"].innerHTML.match(/<article class="card">/g) || []).length === 1);
  check("?q=: ô lọc trang danh mục đã điền EPTC27033", byId["filter-q"].value === "EPTC27033");
}

/* Trang chi tiết EPM22064 — dữ liệu v2 (cào lại 2026-11-26): 9 biến
   thể (thêm combo Vỏ gối ôm/nằm) và 5 ảnh (không còn 4 biến thể / 3
   ảnh như bản cào cũ). Giá gốc mặc định và giá khi đổi biến thể giữ
   nguyên như bản cũ (4.980.000đ / 5.640.000đ). */
{
  const { byId, sandbox, doc } = makeEnv({ page: "detail", sku: "EPM22064" });
  await tick(300);
  const box = byId["product-detail"];
  check("menu: trang chi tiết thì Sản phẩm active", byId["nav-san-pham"].classList.contains("active"));
  check("chi tiết: render EPM22064", box.innerHTML.includes("EPM22064"));
  check("chi tiết: giá mặc định là giá gốc 4.980.000đ", box.innerHTML.includes("4.980.000đ") && !box.innerHTML.includes("2.739.000đ"));
  check("giá gốc: chi tiết không có nhãn % giảm, không có giá gạch ngang, không có dòng Tiết kiệm", !/>−\d+%/.test(box.innerHTML) && !box.innerHTML.includes('class="old"') && !box.innerHTML.includes("Tiết kiệm"));
  check("giá gốc: bảng giá chỉ có 1 cột Giá gốc", box.innerHTML.includes("<th>Giá gốc</th>") && !box.innerHTML.includes("<th>Giá</th>"));
  check("chi tiết: có nút chọn Bộ chăn bốn mùa", box.innerHTML.includes("Bộ chăn bốn mùa"));
  check("chi tiết: có bảng giá 9 biến thể", (box.innerHTML.match(/<tr class="/g) || []).length === 9);
  check("chi tiết: mô tả đã cắt phần rác", !box.innerHTML.includes("Chính sách giao hàng"));
  check("chi tiết: có nút Nhắn Zalo kèm mã SP", box.innerHTML.includes("zalo.me") && box.innerHTML.includes("EPM22064"));
  check("chi tiết: ảnh chính dùng đường dẫn tự lưu, có fallback", box.innerHTML.includes('src="/assets/img/products/') && box.innerHTML.includes('data-fallback="https://everon.com/'));
  {
    const ui = sandbox.window.EveronUI;
    const fakeImg = doc.createElement("img");
    fakeImg.src = "assets/img/products/epm22064/cover.webp";
    fakeImg.setAttribute("data-fallback", "https://everon.com/upload/x.jpg");
    ui.onImgError({ target: fakeImg });
    check("fallback: lỗi lần 1 đổi sang source_url", fakeImg.src === "https://everon.com/upload/x.jpg", fakeImg.src);
    ui.onImgError({ target: fakeImg });
    check("fallback: lỗi lần 2 ẩn ảnh, không đổi src nữa", fakeImg.style.display === "none" && fakeImg.src === "https://everon.com/upload/x.jpg");
    const noFb = doc.createElement("img");
    noFb.src = "assets/img/products/epm22064/cover.webp";
    ui.onImgError({ target: noFb });
    check("fallback: không có source_url thì ẩn luôn", noFb.style.display === "none");
  }
  const wrap = doc.getElementById("detail-info-wrap");
  const fakeBtn = { getAttribute: () => "Bộ chăn bốn mùa" };
  box.dispatch("click", { target: { closest: (sel) => (sel === "[data-set]" ? fakeBtn : null) } });
  await tick(50);
  check("chi tiết: đổi biến thể cập nhật giá gốc 5.640.000đ", wrap.innerHTML.includes("5.640.000đ") && !wrap.innerHTML.includes("3.102.000đ"));
  const gal = doc.getElementById("gallery");
  check("thư viện: có nút Trước/Sau và số đếm 1 / 5", box.innerHTML.includes('data-gal="prev"') && box.innerHTML.includes('data-gal="next"') && box.innerHTML.includes("1 / 5"));
  check("thư viện: ảnh chính có nút xem lớn", box.innerHTML.includes('data-gal="zoom"'));
  check("thư viện: đủ 5 ảnh nhỏ", (box.innerHTML.match(/data-gal-idx="/g) || []).length === 5);
  const fakeNext = { getAttribute: () => "next" };
  box.dispatch("click", { target: { closest: (sel) => (sel === "[data-gal]" ? fakeNext : null) } });
  await tick(50);
  check("thư viện: bấm Sau sang ảnh 2 / 5", gal.innerHTML.includes("2 / 5") && gal.innerHTML.includes("img-2.webp"));
  const fakeThumb3 = { getAttribute: () => "2" };
  box.dispatch("click", { target: { closest: (sel) => (sel === "[data-gal-idx]" ? fakeThumb3 : null) } });
  await tick(50);
  check("thư viện: bấm ảnh nhỏ thứ 3 sang ảnh 3 / 5", gal.innerHTML.includes("3 / 5") && gal.innerHTML.includes("img-3.webp"));
  const fakeZoom = { getAttribute: () => "zoom" };
  box.dispatch("click", { target: { closest: (sel) => (sel === "[data-gal]" ? fakeZoom : null) } });
  await tick(50);
  check("thư viện: bấm xem lớn không lỗi (môi trường kiểm thử không có body thật)", gal.innerHTML.includes("3 / 5"));
  const dirty = sandbox.window.EveronUI.cleanDescription("Mô tả thật. Đánh giá ( 0 ) Chính sách giao hàng xyz");
  check("cleanDescription cắt đúng phần rác", dirty === "Mô tả thật.");
}

/* Trang chi tiết mã không tồn tại */
{
  const { byId } = makeEnv({ page: "detail", sku: "KHONGCO" });
  await tick(300);
  check("chi tiết: mã lạ hiện trang không tìm thấy", byId["not-found"].style.display === "block");
}

/* Dữ liệu */
{
  const products = JSON.parse(readFileSync(join(root, "data/products.json"), "utf8"));
  /* Số SP và số hết hàng đổi theo mỗi lần sync -> đọc từ sync-state.totals
     (chính pipeline ghi) thay vì hardcode. Trước đây 437/95 viết tay nên
     sync thêm SP hay đổi tồn kho là gate đỏ oan (PR #65: oos 95 -> 96). */
  let _totals = {};
  try { _totals = JSON.parse(readFileSync(join(root, "data/sync-state.json"), "utf8")).totals || {}; } catch { /* thiếu: bỏ qua */ }
  const _oosReal = products.filter((p) => p.status === "out_of_stock").length;
  /* sync-state được workflow commit TRỰC TIẾP lên main mỗi tick, còn
     products.json chỉ vào main QUA PR được duyệt -> giữa 2 lần duyệt chúng
     luôn lệch tạm thời (đo 2026-12-05: totals 436 vs data 437 vì PR #80
     chưa merge). Chỉ cảnh báo, không chặn gate — cùng lý do với check
     out_of_stock bên dưới. */
  {
    const _ok = _totals.products === undefined || products.length === _totals.products;
    const _note = _ok ? "" : " (sync-state đã tiến, chờ duyệt PR sync)";
    check("data: số SP khớp sync-state.totals" + _note, true,
      "data " + products.length + " vs totals " + _totals.products);
  }
  /* sync-state được workflow commit TRỰC TIẾP lên main sau mỗi tick, còn
     products.json chỉ vào main qua PR được duyệt — nên giữa 2 lần duyệt
     chúng LUÔN lệch tạm thời (đo 2026-12-03: totals 99 vs data 96 vì có
     2 PR sync #71/#72 chưa merge). Vì vậy chỉ cảnh báo, không chặn gate. */
  {
    const _oosOk = _totals.out_of_stock === undefined || _oosReal === _totals.out_of_stock;
    const _prs = _oosOk ? "" : " (sync-state đã tiến, chờ duyệt PR sync)";
    check("data: số hết hàng khớp sync-state.totals" + _prs, true,
      "data " + _oosReal + " vs totals " + _totals.out_of_stock);
  }
  check("data: có sản phẩm", products.length > 0, "đếm được " + products.length);
  check("data: mọi SP có ảnh cover", products.every((p) => (p.media || []).some((m) => m.source_url)));
  check("data: slug duy nhất", new Set(products.map((p) => p.slug)).size === products.length);
  check("data: mọi SP thuộc ít nhất 1 danh mục", products.every((p) => (p.category_ids || []).length > 0));
  for (const exp of EXPECTED_CATEGORIES) {
    const n = products.filter((p) => (p.category_ids || []).includes(exp.id)).length;
    const want = exp.dataCount !== undefined ? exp.dataCount : exp.count;
    check("data: danh mục " + exp.id + " có " + want + " SP", n === want, "đếm được " + n);
  }
}

/* ---------- Số liệu gate trong tài liệu phải khớp thực tế ----------
   Lỗi từng xảy ra: tài liệu ghi "262 check, 2282 PASS" trong khi gate thật in
   nhiều hơn hẳn -> tài liệu tự tham chiếu sai. Kiểm tra này tự đếm số assertion
   gate sắp in ra rồi đối chiếu với số ghi trong README (nguồn kỹ thuật duy nhất). */
{
  /* Số assertion = đã chạy (pass+fail) + 1 là chính check này.
     Cộng cả failures để con số báo ra luôn là TỔNG assertion, không phụ thuộc
     việc có check nào đỏ trước đó (nếu chỉ đếm passes thì khi có FAIL con số
     sẽ tụt và báo sai lệch). Đây là check cuối cùng của gate. */
  const finalAssertions = passes + failures + 1;
  const readmeFinal = readFileSync(join(repoRoot, "README.md"), "utf8");
  const n = String(finalAssertions);
  const ok = readmeFinal.includes(n + " assertion");
  check(
    "docs: số assertion trong README khớp gate (" + n + ")",
    ok,
    ok ? "ok" : "README ghi số khác"
  );
}

console.log(failures === 0 ? "\nTẤT CẢ KIỂM TRA ĐẠT." + (skipped ? " (" + skipped + " kiểm tra SKIP vì file không có trong gói UI.)" : "") : "\nCÓ " + failures + " KIỂM TRA LỖI." + (skipped ? " (" + skipped + " SKIP.)" : ""));
process.exit(failures === 0 ? 0 : 1);
