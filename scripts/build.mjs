#!/usr/bin/env node
/* everon.site — build script (src/ -> docs/).
 *
 * Nguồn (src/):
 *   src/assets/          CSS, JS, ảnh (kể cả ảnh crawl về)
 *   src/data/            products.json, categories.json, site.json, ...
 *   src/templates/       layout dùng chung (head, header, footer)
 *   src/pages/           nội dung từng trang (.mjs) + trang cần HTML riêng
 *
 * Kết quả (docs/): toàn bộ site tĩnh, GitHub Pages phục vụ từ /docs.
 *   docs/index.html                    trang chủ
 *   docs/<slug>/index.html             12 trang danh mục
 *   docs/san-pham/<sku>/index.html     437 trang chi tiết (prerender)
 *   docs/<trang>.html                  8 trang chính sách
 *   docs/404.html                      shell SPA fallback
 *   docs/assets/                       CSS, JS, ảnh (kể cả ảnh crawl)
 *   docs/data/                         JSON cho client fetch
 *   docs/sitemap.xml, docs/robots.txt
 *
 * Chạy: node scripts/build.mjs
 * Không dependency ngoài. docs/ là output sinh tự động — KHÔNG sửa tay.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync, cpSync, readdirSync, statSync } from "node:fs";
import { join, dirname, resolve, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { pathToFileURL } from "node:url";

const root = resolve(join(dirname(fileURLToPath(import.meta.url)), ".."));
const SRC = join(root, "src");
/* Output = docs/ vì GitHub Pages legacy chỉ cho chọn root (/) hoặc /docs.
   Dùng /docs để tách hẳn nguồn (src/) khỏi output, không trộn lẫn. */
const DIST = join(root, "docs");

const read = (p) => readFileSync(join(SRC, p), "utf8");
const readJSON = (p) => JSON.parse(read(p));

const products = readJSON("data/products.json");
const site = readJSON("data/site.json");
/* Hotline cho link "Gọi showroom" — điền ngay trong HTML tĩnh (xem layout.mjs).
   Lấy từ zalo[1] (0363089565) vì đó là số hotline/showroom. */
const HOTLINE = (() => {
  const z = Array.isArray(site.zalo) ? site.zalo : [];
  const hit = z.find((x) => /hotline|showroom|cửa hàng/i.test(x.label || "")) || z[1] || z[0];
  return hit && hit.phone ? String(hit.phone).replace(/\D/g, "") : "0363089565";
})();
/* categories.json là file viết tay (không script nào sinh). Số SP mỗi danh
   mục dễ lệch khi sync gỡ/thêm SP mà quên sửa file (đã xảy ra: tre-em ghi
   31, thật 30 — PR #61). Nên TÍNH LẠI từ products.json ngay khi build:
   products.json là nguồn sự thật. File categories.json chỉ giữ metadata
   (id, name, group, slug, source_url). */
const categoriesFileRaw = readJSON("data/categories.json");
const categoriesRaw = categoriesFileRaw.categories;
const _productsAll = readJSON("data/products.json");
const _countByCat = new Map();
for (const _p of _productsAll) {
  for (const _c of _p.category_ids || []) {
    _countByCat.set(_c, (_countByCat.get(_c) || 0) + 1);
  }
}
const categories = categoriesRaw.map((c) => ({
  ...c,
  product_count_on_source: _countByCat.get(c.id) || 0,
}));

const layout = await import(pathToFileURL(join(SRC, "templates/layout.mjs")).href);
const { page, esc, POLICY_LINKS, ORIGIN } = layout;

/* ---------- helpers dùng chung ---------- */
/* Giá 0 = hàng trưng bày -> "Liên hệ" (khớp app.js để HTML tĩnh và bản
   render bằng JS hiển thị giống nhau). */
const vnd = (n) => (Number(n || 0) <= 0 ? "Liên hệ" : Number(n || 0).toLocaleString("vi-VN") + "đ");

function isOOS(p) {
  const vs = p.variants || [];
  if (!vs.length) return true;
  return vs.every((v) => v.status !== "active" || Number(v.stock || 0) <= 0);
}
/* GIÁ GỐC niêm yết theo hãng — KHÔNG dùng giá sau chiết khấu/khuyến mại.
   Trước đây hàm này lấy min(giá biến thể) -> 317/437 SP hiển thị giá KHÁC
   với bản JS (app.js đã đúng từ đầu). Giờ dùng chung công thức:
     - có compare_at_price > price  -> hiển thị compare_at_price (giá gốc)
     - ngược lại                    -> hiển thị price
   Phải khớp tuyệt đối với displayPriceAmount/displayPriceOfProduct trong
   src/assets/js/app.js, nếu lệch thì HTML tĩnh và bản hydrate hiện 2 giá. */
function listPrice(v) {
  const sale = v && v.price ? v.price.amount : null;
  const orig = v && v.compare_at_price ? v.compare_at_price.amount : null;
  if (orig != null && sale != null && orig > sale) return orig;
  if (sale != null) return sale;
  return 0;
}
function displayPriceOfProduct(p) {
  if (!p) return 0;
  const sale = p.price ? p.price.amount : null;
  const orig = p.compare_at_price ? p.compare_at_price.amount : null;
  if (orig != null && sale != null && orig > sale) return orig;
  if (sale != null) return sale;
  /* Sản phẩm không có price ở cấp SP: lấy giá gốc của biến thể rẻ nhất. */
  const vs = (p.variants || []).filter((v) => v && v.price && v.price.amount > 0);
  if (!vs.length) return 0;
  return Math.min(...vs.map(listPrice));
}
function coverMedia(p) {
  const media = p.media || [];
  return media.find((m) => m.role === "cover") || media[0] || null;
}
function absSrc(u) {
  if (!u) return "";
  if (/^(https?:|\/|data:)/.test(u)) return u;
  return "/" + u;
}
function localSrc(m) { return m ? absSrc(m.src || m.source_url || "") : ""; }
function fallbackSrc(m) {
  if (!m) return "";
  const s = localSrc(m);
  if (m.src && m.source_url && absSrc(m.source_url) !== s) return absSrc(m.source_url);
  return "";
}
function imgHTML(m, alt, extra) {
  if (!m) return '<div class="card-img card-img-missing" role="img" aria-label="' + esc(alt) + '"></div>';
  const primary = localSrc(m);
  const fb = fallbackSrc(m);
  return (
    '<img src="' + esc(primary) + '"' +
    (fb && fb !== primary ? ' data-fallback="' + esc(fb) + '"' : "") +
    ' alt="' + esc(alt) + '"' + (extra || "") +
    ' onerror="this.onerror=null;this.src=this.dataset.fallback||\'assets/img/placeholder.svg\';">'
  );
}
const productUrl = (p) => "/san-pham/" + encodeURIComponent(p.sku) + "/";
const zaloUrl = (phone) => "https://zalo.me/" + String(phone || "").replace(/\s/g, "");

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

/* ---------- trang danh mục ---------- */
function categoryContent(cat) {
  const items = products.filter((p) => (p.category_ids || []).includes(cat.id));
  return `<div class="wrap">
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
    <!-- "Bạn đã xem": app.js render vào đây từ localStorage, KHÔNG trộn vào
         #product-grid để thứ tự xếp hạng chính luôn ổn định. -->
    <div id="seen-mount" style="display:none"></div>
    <p class="result-count" id="result-count">Hiển thị ${items.length} / ${items.length} sản phẩm — sản phẩm hết hàng vẫn hiển thị kèm nhãn “Hết hàng”.</p>
    <div class="grid" id="product-grid">
${items.slice(0, CATEGORY_CARDS).map(cardHTML).join("\n")}
    </div>
    <div class="empty" id="empty-state" style="display:none">
      <p><b>Không tìm thấy sản phẩm nào phù hợp.</b></p>
      <p>Thử bỏ bớt bộ lọc hoặc tìm bằng mã sản phẩm khác. Cần tư vấn thêm, nhắn Zalo cho showroom nhé.</p>
      <p><span data-zalo-buttons></span></p>
    </div>
    ${showroomSection()}
  </div>`;
}

/* ---------- trang chi tiết ---------- */
function variantTableHTML(p) {
  const vs = p.variants || [];
  if (!vs.length) return "";
  const rows = vs.map((v) => {
    const _lp = listPrice(v);
    const price = _lp ? vnd(_lp) : "—";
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

function detailContent(p) {
  const cat = categories.find((c) => (p.category_ids || []).includes(c.id));
  const media = (p.media || []).slice();
  const cover = coverMedia(p);
  const price = displayPriceOfProduct(p);
  const oos = isOOS(p);
  const attrs = p.attributes || {};
  const gallery = media.map((m) => imgHTML(m, p.name + " — " + p.sku, ' loading="lazy" width="600" height="600"')).join("\n");
  const desc = p.description ? `<div class="desc">${esc(p.description)}</div>` : "";
  const zalo = zaloUrl((site.zalo || [])[0] && site.zalo[0].phone);
  return `<div class="wrap">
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
    <!-- Sản phẩm liên quan nằm NGOÀI .detail (grid 2 cột 7fr/5fr). Nếu để
         trong grid, section thành item thứ 3 -> chỉ rộng nửa trang và bị
         .gallery (position:sticky) đè lên khi cuộn. app.js render vào đây. -->
    <div id="related-mount"></div>
    <div class="empty" id="not-found" style="display:none">
      <p><b>Không tìm thấy sản phẩm <span data-missing-sku></span>.</b></p>
      <p>Mã sản phẩm có thể đã thay đổi. Quay lại danh mục để chọn mẫu khác, hoặc nhắn Zalo để nhân viên kiểm tra giúp.</p>
      <p><a class="btn btn-ghost" href="/bo-chan-ga/">Quay lại danh mục Bộ chăn ga</a></p>
    </div>
    ${showroomSection()}
  </div>`;
}

/* ---------- dựng dist ---------- */
/* Ảnh crawl là OUTPUT sống trong docs/assets/img/products/ — CHỈ do
   scripts/sync/images.mjs ghi. Build không được xoá nó (nếu xoá thì mất
   1900+ ảnh đã tải, lần sync sau phải tải lại toàn bộ). Vì vậy:
   - giữ nguyên thư mục ảnh sản phẩm,
   - xoá phần còn lại của docs/ rồi dựng lại. */
const PRESERVE_IMG = join(DIST, "assets/img/products");
/* --check: chỉ so sánh, KHÔNG ghi/xoá docs/. Phát hiện docs/ lệch với src/
   (quên build lại trước khi commit). Học từ dreamland (prerender --check). */
const CHECK_ONLY = process.argv.includes("--check");
const drifted = [];

const preserveTmp = join(root, ".preserve-img");
if (existsSync(PRESERVE_IMG)) {
  if (existsSync(preserveTmp)) rmSync(preserveTmp, { recursive: true, force: true });
  mkdirSync(preserveTmp, { recursive: true });
  cpSync(PRESERVE_IMG, join(preserveTmp, "products"), { recursive: true });
}
if (!CHECK_ONLY) {
  if (existsSync(DIST)) rmSync(DIST, { recursive: true, force: true });
  mkdirSync(DIST, { recursive: true });
}

/* Giới hạn số thẻ nhồi vào HTML tĩnh của trang danh mục.
   Danh mục lớn nhất 181 SP x ~700 B/thẻ = ~124 KB chỉ riêng thẻ; nhồi hết
   làm trang 173 KB. Google vẫn thấy danh mục + 48 SP tiêu biểu; phần còn
   lại app.js render ngay sau khi hydrate (SP vẫn có trang riêng đầy đủ).
   Học từ dreamland (CATEGORY_CARDS = 48). */
const CATEGORY_CARDS = 48;

const write = (rel, content) => {
  const p = join(DIST, rel);
  if (CHECK_ONLY) {
    let old = null;
    try { old = readFileSync(p, "utf8"); } catch { /* chưa có */ }
    if (old !== content) drifted.push(old === null ? rel + " (thiếu)" : rel);
    return;
  }
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, content, "utf8");
};

// 1. assets + data (copy nguyên)
cpSync(join(SRC, "assets"), join(DIST, "assets"), { recursive: true });
/* trả ảnh crawl về chỗ cũ sau khi dựng lại docs/ */
if (existsSync(preserveTmp)) {
  cpSync(join(preserveTmp, "products"), PRESERVE_IMG, { recursive: true });
  rmSync(preserveTmp, { recursive: true, force: true });
}
cpSync(join(SRC, "data"), join(DIST, "data"), { recursive: true });

/* Ghi đè categories.json bằng bản ĐÃ TÍNH LẠI số SP (biến `categories` ở đầu
   file). Nếu chỉ cpSync thì docs/data/categories.json giữ số cũ trong
   src/data/categories.json -> danh mục hiển thị sai số (phu-kien ghi 32 thật
   33 — PR #65). src/data/categories.json vẫn giữ số viết tay làm metadata. */
write("data/categories.json", JSON.stringify({ ...categoriesFileRaw, categories }, null, 2) + "\n");

/* ---------- payload tách nhẹ (học từ dreamland) ----------
   products.json đầy đủ 5.7 MB, trong khi trang chủ/danh mục chỉ cần thông
   tin card. Sinh thêm:
     data/catalog.json          bản nhẹ (~250 KB) cho list
     data/product/<sku>.json    ~2 KB mỗi SP, trang chi tiết tải đúng 1 file
   products.json vẫn giữ trong docs/data/ làm nguồn sự thật + đường lui
   (trang chi tiết có fallback tải products.json nếu thiếu file riêng). */
{
  const coverOf = (pr) => {
    const media = pr.media || [];
    const m = media.find((x) => x.role === "cover") || media[0];
    if (!m) return null;
    // chỉ giữ trường giao diện đọc
    return { src: m.src || "", source_url: m.source_url || "", alt: m.alt || "" };
  };
  const catalog = products.map((pr) => ({
    id: pr.id,
    sku: pr.sku,
    slug: pr.slug,
    name: pr.name,
    price: pr.price,
    compare_at_price: pr.compare_at_price,
    status: pr.status,
    category_ids: pr.category_ids || [],
    collection_ids: pr.collection_ids || [],
    variant_count: (pr.variants || []).length,
    attributes: pr.attributes || {},
    cover: coverOf(pr),
  }));
  write("data/catalog.json", JSON.stringify(catalog) + "\n");
  for (const pr of products) {
    write("data/product/" + pr.sku + ".json", JSON.stringify(pr) + "\n");
  }
  console.log(`[build] payload nhẹ: catalog.json ${catalog.length} SP + ${products.length} file product/`);
}
for (const f of ["favicon.svg", "favicon.ico", "apple-touch-icon.png"]) {
  cpSync(join(SRC, f), join(DIST, f));
}
/* CNAME phải nằm trong thư mục Pages phục vụ. Khi source là /docs, CNAME ở
   root repo KHÔNG được đọc -> mất custom domain everon.site. Vì vậy chép
   CNAME (nguồn ở root) vào docs/ mỗi lần build. */
if (existsSync(join(root, "CNAME"))) {
  cpSync(join(root, "CNAME"), join(DIST, "CNAME"));
  console.log("[build] đã chép CNAME vào docs/ (custom domain)");
}

// 2. trang chủ
{
  const mod = await import(pathToFileURL(join(SRC, "pages/index.mjs")).href);
  write("index.html", page({
    title: mod.meta.title,
    description: mod.meta.description,
    canonical: ORIGIN + "/",
    bodyPage: mod.meta.bodyPage,
    content: (mod.hero || "") + mod.content,
    root: "/",
    jsonLd: [layout.websiteJsonLd(), layout.organizationJsonLd(), layout.localBusinessJsonLd()],
  }));
}

// 3. 12 trang danh mục
for (const cat of categories) {
  write(`${cat.slug}/index.html`, page({
    title: cat.name + " Everon — " +
      products.filter((p) => (p.category_ids || []).includes(cat.id)).length + " mẫu | Everon Điệp Xuân",
    description: "Đầy đủ mẫu " + cat.name + " Everon chính hãng tại Đồng Hới, Quảng Bình — giá niêm yết theo hãng, nhắn Zalo đặt hàng.",
    canonical: ORIGIN + "/" + cat.slug + "/",
    bodyPage: "category",
    content: categoryContent(cat),
    root: "/",
    extraHead: `<script>window.__CATEGORY__ = ${JSON.stringify(cat.id)};</script>\n`,
  }));
}

// 3b. Trang tổng danh mục — 12 danh mục theo 4 nhóm (URL landing SEO).
{
  const GROUPS = ["Chăn ga gối", "Đệm", "Ruột & Gối", "Phụ kiện"];
  const byGroup = {};
  for (const c of categories) (byGroup[c.group] = byGroup[c.group] || []).push(c);
  const orderedGroups = GROUPS.filter((g) => byGroup[g]).concat(
    Object.keys(byGroup).filter((g) => GROUPS.indexOf(g) === -1)
  );
  const blocks = orderedGroups.map((g, gi) => {
    const items = byGroup[g];
    const count = items.reduce((n, c) => n + c.product_count_on_source, 0);
    const cards = items.map((c) => `        <a class="cat-card" href="/${c.slug}/">
          <strong>${esc(c.name)}</strong>
          <span>${c.product_count_on_source} mẫu</span>
        </a>`).join("\n");
    return `    <section class="section" aria-labelledby="g${gi + 1}">
      <div class="section-head"><h2 id="g${gi + 1}">${esc(g)}</h2><span class="muted">${count} mẫu</span></div>
      <div class="cat-grid">
${cards}
      </div>
    </section>`;
  }).join("\n\n");
  const content = `<div class="wrap">
    <p class="breadcrumb"><a href="/">Trang chủ</a> / Danh mục sản phẩm</p>
    <h1 class="page-title">Danh mục sản phẩm Everon</h1>
    <p class="lead">Toàn bộ ${products.length} sản phẩm Everon chính hãng chia theo ${orderedGroups.length} nhóm và ${categories.length} danh mục. Giá niêm yết theo hãng — bấm vào danh mục để xem chi tiết, hoặc nhắn Zalo để được tư vấn.</p>
    <p><span data-zalo-buttons></span></p>
${blocks}
    ${showroomSection()}
  </div>`;
  write("danh-muc.html", page({
    title: "Danh mục sản phẩm Everon | Everon Điệp Xuân",
    description: "Toàn bộ danh mục sản phẩm Everon chính hãng tại Đồng Hới, Quảng Bình: chăn ga gối, đệm, ruột & gối, phụ kiện — giá niêm yết theo hãng, nhắn Zalo đặt hàng.",
    canonical: ORIGIN + "/danh-muc.html",
    bodyPage: "categories",
    content,
    root: "/",
    hotline: HOTLINE,
  }));
}

// 4. 8 trang chính sách
for (const [file] of POLICY_LINKS) {
  const name = basename(file, ".html");
  const modPath = join(SRC, "pages", name + ".mjs");
  if (!existsSync(modPath)) {
    console.warn("[build] thiếu template:", name);
    continue;
  }
  const mod = await import(pathToFileURL(modPath).href);
  write(file, page({
    title: mod.meta.title,
    description: mod.meta.description,
    canonical: ORIGIN + "/" + file,
    bodyPage: mod.meta.bodyPage || "policy",
    content: mod.content,
    root: "/",
    hotline: HOTLINE,
  }));
}

// 5. 437 trang chi tiết
for (const p of products) {
  const cat = categories.find((c) => (p.category_ids || []).includes(c.id));
  const catForP = categories.find((c) => (p.category_ids || []).includes(c.id));
  const coverP = coverMedia(p);
  const priceP = displayPriceOfProduct(p);
  /* JSON-LD Product: Google hiện rich snippet giá/tồn kho.
     `image` dùng ảnh bìa thật (Google đọc WebP tốt, khác Zalo/Facebook).
     offers dùng giá gốc hiển thị; availability theo isOOS. */
  const productLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    sku: p.sku,
    description: (p.description || p.name + " — Everon chính hãng tại Đồng Hới, Quảng Bình.").slice(0, 500),
    brand: { "@type": "Brand", name: "Everon" },
    image: coverP && coverP.src ? ORIGIN + "/" + String(coverP.src).replace(/^\//, "") : ORIGIN + "/assets/img/og-everon.png",
  };
  /* offers CHỈ xuất khi có giá > 0. Trước đây luôn gán `price: priceP > 0 ?
     priceP : 0` — với SP giá 0 (hàng trưng bày, hiển thị "Liên hệ") Google
     hiểu là MIỄN PHÍ, và Search Console báo "Either price or
     priceSpecification should be specified" nếu giá bị thiếu.
     validFrom/priceValidUntil: mốc lấy từ sync-state.last_run_at (deterministic,
     KHÔNG dùng Date.now() — dreamland từng dính lỗi prerender lệch mỗi ngày). */
  if (priceP > 0) {
    let runDate = "";
    try { runDate = String(JSON.parse(read("data/sync-state.json")).last_run_at || "").slice(0, 10); } catch { /* bỏ qua */ }
    if (!runDate) runDate = new Date().toISOString().slice(0, 10);
    const validFrom = runDate;
    /* priceValidUntil: 1 năm sau validFrom, neo vào year để output ổn định
       trong suốt năm (không đổi mỗi ngày). */
    const until = String(Number(runDate.slice(0, 4)) + 1) + runDate.slice(4);
    productLd.offers = {
      "@type": "Offer",
      url: ORIGIN + "/san-pham/" + encodeURIComponent(p.sku) + "/",
      priceCurrency: "VND",
      price: priceP,
      availability: isOOS(p)
        ? "https://schema.org/OutOfStock"
        : "https://schema.org/InStock",
      itemCondition: "https://schema.org/NewCondition",
      validFrom: validFrom,
      priceValidUntil: until,
      seller: { "@type": "Organization", name: "Công ty TNHH Điệp Xuân" },
    };
  }
  const crumbs = [{ name: "Trang chủ", url: ORIGIN + "/" }];
  if (catForP) crumbs.push({ name: catForP.name, url: ORIGIN + "/" + catForP.slug + "/" });
  crumbs.push({ name: p.name, url: ORIGIN + "/san-pham/" + encodeURIComponent(p.sku) + "/" });
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: c.url,
    })),
  };
  write(`san-pham/${p.sku}/index.html`, page({
    title: p.name + " (" + p.sku + ") | Everon Điệp Xuân",
    description: (p.name + " " + p.sku + " — Everon chính hãng tại Đồng Hới, Quảng Bình. Giá " +
      vnd(priceP) + ". Nhắn Zalo đặt hàng.").slice(0, 300),
    canonical: ORIGIN + "/san-pham/" + encodeURIComponent(p.sku) + "/",
    bodyPage: "detail",
    content: detailContent(p),
    root: "/",
    hotline: HOTLINE,
    ogType: "product",
    jsonLd: [layout.organizationJsonLd(), layout.localBusinessJsonLd(), productLd, breadcrumbLd],
    extraHead: `<script>window.__SKU__ = ${JSON.stringify(p.sku)};</script>\n`,
  }));
}

// 6. 404 shell — inject cache-bust JS giống các trang khác (không dùng
//    template vì có head/absolute path riêng, nhưng script thì phải version).
if (existsSync(join(SRC, "pages/404.html"))) {
  let nf = readFileSync(join(SRC, "pages/404.html"), "utf8");
  for (const rel of layout.SCRIPTS) {
    const v = layout.assetVersion(rel);
    const re = new RegExp('src="/' + rel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + '"', "g");
    nf = nf.replace(re, 'src="/' + rel + "?v=" + v + '"');
  }
  /* CSS: đồng bộ version với template (404 là file viết tay, dễ quên bump). */
  /* 404 là file viết tay nên có thể lệch version — inject bằng content hash
     (giống mọi trang khác), không còn hằng CSS_VERSION viết tay. */
  nf = nf.replace(/style\.css\?v=[0-9a-f]*/g, "style.css?v=" + layout.assetVersion("assets/css/style.css"));
  write("404.html", nf);
}

/* 7. ĐÃ BỎ trang legacy san-pham.html (2026-12-01).
   Lý do: đây là nguồn duy nhất sinh URL dạng `?sku=<X>`, gây 2 lỗi Search
   Console ("Duplicate without user-selected canonical" + "Page with redirect")
   vì mọi biến thể `?sku=A/B/C` đều canonical về cùng 1 trang. Sếp yêu cầu
   loại bỏ hoàn toàn. Toàn bộ 437 sản phẩm đã có URL sạch /san-pham/<sku>/
   trong sitemap, nên trang legacy không còn vai trò gì. */

/* 7b. Redirect cho URL cũ /san-pham.html → /danh-muc.html
   GitHub Pages (legacy build) KHÔNG cho cấu hình 301 server-side, nên dùng
   cách Pages hỗ trợ: sinh file HTML có meta refresh + canonical + noindex.
   Google hiểu đây là redirect; khách bấm link cũ vẫn tới nơi. */
{
  write("san-pham.html", `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Danh mục sản phẩm Everon | Everon Điệp Xuân</title>
<meta name="robots" content="noindex, follow">
<link rel="canonical" href="${ORIGIN}/danh-muc.html">
<meta http-equiv="refresh" content="0; url=${ORIGIN}/danh-muc.html">
<script>location.replace("${ORIGIN}/danh-muc.html");</script>
</head>
<body>
<p>Trang đã chuyển về <a href="${ORIGIN}/danh-muc.html">Danh mục sản phẩm</a>.</p>
</body>
</html>
`);
}

// 8. sitemap + robots
{
  /* lastmod lấy từ sync-state (thời điểm CÀO), KHÔNG dùng ngày build: build
     chạy mỗi lần deploy nên nếu lấy ngày build thì Google thấy trang nào
     cũng "mới hôm nay" -> giảm độ tin cậy của lastmod. */
  /* Thứ tự ưu tiên: last_run_at của sync-state -> ngày commit products.json
     (git) -> ngày build. KHÔNG hardcode mốc cố định: trước đây fallback
     "2026-11-29" khiến sitemap lặng lẽ sai ngày mà không log gì. */
  let siteLastmod = "";
  try {
    const st = JSON.parse(read("data/sync-state.json"));
    if (st.last_run_at) siteLastmod = String(st.last_run_at).slice(0, 10);
  } catch { /* chưa có sync-state */ }
  if (!siteLastmod) {
    console.warn("[build] CẢNH BÁO: không đọc được sync-state.last_run_at — dùng ngày build cho sitemap lastmod.");
    siteLastmod = new Date().toISOString().slice(0, 10);
  }

  /* priority giúp Google hiểu trang nào quan trọng hơn trong 458 URL. */
  const entries = [];
  entries.push({ loc: ORIGIN + "/", prio: "1.0", freq: "daily" });
  for (const c of categories) entries.push({ loc: ORIGIN + "/" + c.slug + "/", prio: "0.8", freq: "weekly" });
  for (const pr of products) entries.push({ loc: ORIGIN + "/san-pham/" + encodeURIComponent(pr.sku) + "/", prio: "0.6", freq: "weekly" });
  entries.push({ loc: ORIGIN + "/danh-muc.html", prio: "0.9", freq: "weekly" });
  for (const [h] of POLICY_LINKS) {
    const prio = ["he-thong-cua-hang.html", "huong-dan-mua-hang.html", "cau-hoi-thuong-gap.html"].includes(h) ? "0.5" : "0.3";
    entries.push({ loc: ORIGIN + "/" + h, prio, freq: "monthly" });
  }
  const body = entries.map((x) =>
    "  <url>\n" +
    "    <loc>" + x.loc + "</loc>\n" +
    "    <lastmod>" + siteLastmod + "</lastmod>\n" +
    "    <changefreq>" + x.freq + "</changefreq>\n" +
    "    <priority>" + x.prio + "</priority>\n" +
    "  </url>"
  ).join("\n");
  write("sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + body + "\n</urlset>\n");
  write("robots.txt", `User-agent: *
Allow: /
Disallow: /404.html

Sitemap: ${ORIGIN}/sitemap.xml
`);
}

/* ---------- tổng kết ---------- */
function count(dir) {
  let n = 0;
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) n += count(p);
    else n++;
  }
  return n;
}
console.log(`Build xong: ${count(join(DIST, "san-pham"))} file trong san-pham/, tổng ${count(DIST)} file trong docs/`);
console.log(`  ${categories.length} trang danh mục, ${products.length} trang chi tiết, ${POLICY_LINKS.length} trang chính sách`);

/* ---------- --check: kết luận ---------- */
if (CHECK_ONLY) {
  if (drifted.length === 0) {
    console.log("[check] docs/ KHỚP với src/ (không file nào lệch).");
    process.exit(0);
  }
  console.log(`[check] LỆCH ${drifted.length} file — cần chạy lại build:`);
  for (const d of drifted.slice(0, 40)) console.log("  - " + d);
  if (drifted.length > 40) console.log(`  ... và ${drifted.length - 40} file nữa`);
  process.exit(1);
}
