# everon.site

Site **giới thiệu** nhãn hàng **Everon** — chăn ga, gối, đệm, phụ kiện — tại thị trường Quảng Bình, Quảng Trị.

> **Đây là tài liệu kỹ thuật duy nhất.** Kiến trúc, kỹ thuật đã dùng, tính năng, bài học sự cố và việc còn treo đều nằm ở file này.
>
> Quy tắc vận hành (code scope, quy tắc biên tập, Git discipline): [`AGENTS.md`](AGENTS.md) · Lịch sử release: [`CHANGELOG.md`](CHANGELOG.md) · Bộ nhớ dài hạn + backlog: [`MEMORY.md`](MEMORY.md)

---

## 1. Mục tiêu

`everon.site` là kênh giới thiệu nhãn hàng Everon do **Công ty TNHH Điệp Xuân** — nhà phân phối Everon tại **Quảng Bình và Quảng Trị** — vận hành. Site mirror nội dung sản phẩm từ [everon.com](https://everon.com) (thuộc sở hữu **Công ty Cổ phần Everpia**).

Phạm vi là **giới thiệu**, không bán trực tiếp. CTA: **Zalo** (`0911825151`, `0363089565`) + hotline (`0363 089 565`), 2 showroom tại Đồng Hới.

### Quan hệ thương hiệu

| Bên | Vai trò |
|---|---|
| **Công ty Cổ phần Everpia** | Chủ sở hữu nhãn hiệu **Everon** |
| **Công ty TNHH Điệp Xuân** | Nhà phân phối Everon tại QB–QT — vận hành `everon.site` |
| **everon.com** | Site chính thức của nhãn hàng (thuộc Everpia) |
| **everon.site** | Site giới thiệu của nhà phân phối Điệp Xuân |

---

## 2. Trạng thái hiện tại (2026-11-30, commit `762b21a`)

| Hạng mục | Giá trị |
|---|---|
| Site live | `https://everon.site` — GitHub Pages, source `main` / **`docs`** |
| Sản phẩm | **437** / 4.127 biến thể / 12 danh mục |
| Trang trong `docs/` | **460** (1 chủ + 12 danh mục + 437 chi tiết + 8 policy + 404 + san-pham.html) |
| Ảnh WebP tự lưu | **1.907** (~46 MB), 437/437 SP đủ ảnh local, 0 fallback |
| `docs/` tổng | ~56 MB |
| Verification gate | **2584 assertion** — 2583 PASS / 0 FAIL + 1 SKIP (số này do gate tự kiểm) |
| Sync pipeline | 2.769 dòng JS (6 script) |
| **Sync vận hành** | ✅ đã sửa 30/11 — 16 path `data/` → `src/data/`. Đang chờ run xác nhận (§9.1) |
| CI | `check.yml` (mọi PR) + `sync.yml` (cron) |

---

## 3. Kiến trúc: `src/` → `docs/`

### 3.1 Tại sao tách

Trước 2026-11-29, mọi thứ trộn ở root: 22 file HTML viết tay, `assets/`, `data/`, và 437 trang `san-pham/` sinh tự động. Header/footer **copy-paste 22 lần**.

**GitHub Pages legacy chỉ cho chọn root `/` hoặc `/docs`** — không chọn được `/dist`. Nên output dùng **`/docs`**.

### 3.2 Cấu trúc

```
src/                              NGUỒN — sửa ở đây
├── templates/layout.mjs          head + header + footer dùng chung (1 chỗ)
├── pages/*.mjs                   21 trang: nội dung + meta (12 danh mục + 8 policy + chủ + san-pham)
├── pages/404.html                shell SPA (viết tay, không dùng template)
├── assets/css/style.css          token + toàn bộ style (839 dòng)
├── assets/js/app.js              render chính (1.322 dòng)
├── assets/js/router.js           resolve pathname → route (163 dòng)
├── assets/js/views.js            view templates cho route động (108 dòng)
├── assets/js/spa.js              SPA router không reload (223 dòng)
├── assets/img/                   CHỈ logo + favicon (KHÔNG chứa ảnh sản phẩm)
└── data/*.json                   catalog, categories, site, manifest, queue, ...

docs/                             OUTPUT — GitHub Pages phục vụ trực tiếp
├── index.html + 12/<slug>/ + 437/san-pham/<sku>/ + 8 policy + 404
├── assets/                       CSS, JS, logo + ẢNH SẢN PHẨM CRAWL
│   └── img/products/<sku>/*.webp   1.907 ảnh, do images.mjs ghi
├── data/                         catalog.json + product/<sku>.json + products.json
├── CNAME                         PHẢI có trong docs/ (xem §8.1)
├── sitemap.xml + robots.txt
└── KHÔNG sửa tay — sinh bởi scripts/build.mjs

scripts/
├── build.mjs                     src → docs (sinh 460 trang + catalog + sitemap, 436 dòng)
├── check.mjs                     verification gate (997 dòng)
└── sync/                         pipeline cào everon.com
    ├── scrape-full.mjs (1.787 dòng)   cào SP + biến thể
    ├── export-site-data.mjs (254)     gộp dữ liệu → products.json
    ├── images.mjs (307)               tải ảnh → WebP
    ├── validate.mjs (209)             schema + safety gate
    ├── queue.mjs (156)                hàng đợi crawl
    └── diff.mjs (56)                  so sánh thay đổi
```

### 3.3 Quy tắc bất di bất dịch

| Quy tắc | Lý do |
|---|---|
| `src/assets/img/` **chỉ** logo | Ảnh crawl là output, không phải nguồn |
| Ảnh sản phẩm sống ở `docs/assets/img/products/` | Tránh nhân đôi 46 MB |
| `build.mjs` **preserve** thư mục ảnh khi rebuild | Nếu xoá sẽ mất 1.907 ảnh, sync sau tải lại toàn bộ |
| `docs/` **phải commit** | Pages phục vụ trực tiếp, không có build step trên server |
| `docs/CNAME` **phải tồn tại** | Pages chỉ đọc CNAME trong thư mục publish |
| Sửa header/footer → `src/templates/layout.mjs` | Không sửa 460 file output |

---

## 4. Kỹ thuật đã dùng

### 4.1 Không framework, không build step runtime

Toàn bộ là HTML/CSS/JS thuần. `scripts/build.mjs` chỉ chạy **build-time** (Node.js), không phải runtime dependency. Không có `package.json`, không có bundler.

| Lớp | Công nghệ |
|---|---|
| Markup | HTML5 thuần, `lang="vi"` |
| Style | CSS3 + token (`--rust`, `--rust-light`, …) — `style.css?v=7` |
| Script | JS thuần (IIFE) — `app.js` render, `router.js` resolve route, `views.js` view động, `spa.js` điều hướng không reload |
| Build-time | Node.js (`scripts/build.mjs`) — **không phải runtime dependency** |
| Data | JSON tĩnh, 3 tầng: `catalog.json` (nhẹ) / `product/<sku>.json` / `products.json` (đầy đủ) |
| Hosting | GitHub Pages, custom domain `everon.site` (file `CNAME` trong `docs/`) |

### 4.2 Template engine tự viết

`src/templates/layout.mjs` export `page({title, description, canonical, bodyPage, content, root, extraHead})`.
Trang trong `src/pages/*.mjs` chỉ export `meta` + `content` (phần `<main>`), build ghép lại.

**Lợi ích:** sửa header/footer 1 chỗ → 460 trang đổi theo lần build sau.

### 4.3 Cache-bust theo content hash

```js
export function assetVersion(relPath) {
  const buf = readRaw(pathJoin(REPO_ROOT, "src", relPath));
  return createHash("sha1").update(buf).digest("hex").slice(0, 10);
}
```

Sinh `<script src="/assets/js/spa.js?v=c813bc9c9d">`.

**Tại sao:** GitHub Pages + Cloudflare trả `Cache-Control: max-age=14400` (4 giờ). Không version → bản mới deploy nhưng khách vẫn chạy bản cũ. **Đã xảy ra thật** ngày 2026-11-30.

**CSS + JS đều dùng content hash** (10 ký tự sha1 đầu, `assetVersion()` trong `layout.mjs`). Trước đây CSS dùng `?v=7` **bump tay** — sửa CSS mà quên tăng số thì khách nhận bản cũ 4 giờ; JS đã từng dính lỗi này (PR #48). Nay **không thể lệch**: sửa CSS → hash đổi tự động.

**Kiểm chứng:** `docs/index.html` và `docs/404.html` (file viết tay) cùng hash `1cd4cc129e`; thêm 1 dòng vào `style.css` → hash đổi `52af389c39`, xoá đi → về lại.

### 4.4 SPA 3 lớp

| Lớp | File | Vai trò |
|---|---|---|
| Phân giải route | `router.js` | `pathname` → `{name, slug, sku, query}`. Hỗ trợ URL cũ `san-pham.html?sku=`, subpath, `toUrl()` |
| View động | `views.js` | Sinh markup danh mục/chi tiết/404 giống hệt trang tĩnh (cùng class/id) để tái dùng `initCategory`/`initDetail` |
| Điều hướng | `spa.js` | Click link nội bộ → fetch (cache) → thay `<main>` → `pushState` → `EveronUI.reboot()` |

**Progressive enhancement:** mọi link là `<a href>` thật. JS lỗi/tắt → chạy như MPA bình thường.

**Prefetch:** hover (desktop) / link vào viewport (mobile).

**Giữ scroll:** `history.replaceState({scrollY})` khi rời trang, `scrollTo` khi Back.

### 4.5 Payload tách 2 tầng

| File | Kích thước | Dùng cho |
|---|---|---|
| `data/catalog.json` | 344 KB (30,5 KB gzip) | trang chủ + danh mục — chỉ id/tên/giá/cover |
| `data/product/<sku>.json` | ~2 KB | trang chi tiết — đầy đủ media + variants |
| `data/products.json` | 5,7 MB (238 KB gzip) | nguồn sự thật + fallback |

`app.js` có `loadData()` (catalog) và `loadProduct(sku)` (1 SP, fallback `products.json`).

### 4.6 Prerender (SEO cho bot không chạy JS)

`build.mjs` sinh HTML thật cho **437 trang chi tiết** với: tên, giá, **bảng giá 18 dòng biến thể**, chất liệu, ảnh, CTA.

HTML tĩnh + `window.__SKU__` → `app.js` hydrate lại khi khách mở trang.

### 4.6.1 Open Graph + JSON-LD (2026-11-30)

Trước 30/11 site **không có** `og:*` nào → share Zalo/Facebook không có preview; **không có** JSON-LD → Google không hiện rich snippet.

| Loại | Tag / Schema | Trang |
|---|---|---|
| Open Graph | `og:type`, `og:site_name`, `og:locale`, `og:title`, `og:description`, `og:url`, `og:image` (1200×630), `og:image:width/height/alt` | mọi trang |
| Twitter | `twitter:card=summary_large_image`, `title`, `description`, `image` | mọi trang |
| JSON-LD | `Organization` (tên, logo, điện thoại, địa chỉ) | mọi trang |
| JSON-LD | `LocalBusiness` + `OpeningHoursSpecification` (07:30–21:00 hằng ngày) | mọi trang |
| JSON-LD | `WebSite` + `SearchAction` (sitelinks search box) | trang chủ |
| JSON-LD | `Product` + `Offer` (giá, `InStock`/`OutOfStock`) + `Brand` + `BreadcrumbList` | trang chi tiết |

**Ảnh chia sẻ:** `og-everon.png` 1200×630 dùng chung — **không** dùng ảnh bìa WebP vì Zalo/Facebook đọc WebP kém và khai width/height sai sự thật. JSON-LD `image` dùng ảnh bìa thật (Google đọc WebP tốt).

### 4.6.2 UX học từ dreamland (2026-11-30)

| Tính năng | Chi tiết |
|---|---|
| **`relatedProducts`** | 4 SP liên quan cuối trang chi tiết — ưu tiên cùng danh mục, thiếu thì bù cùng `group` (danh mục everon phẳng, không `parent_id`) |
| **Disabled variant** | Size picker hiện **toàn bộ** size của SP; size không có ở set_type đang chọn → `disabled` + mờ + gạch ngang. Kiểm chứng EPM25028: 7 size, **5 disabled** (200×220, 45×65, 80×100, 35×50, 60×80) |
| **`loadShell`** | Trang policy (`data-page="policy"`) chỉ tải `site.json` + `categories.json`, bỏ qua `catalog.json` 344 KB |
| **`CATEGORY_CARDS = 48`** | HTML tĩnh danh mục chỉ nhồi 48 thẻ đầu. `/bo-chan-ga/` **172,7 KB → 51,8 KB** (−70%); app.js vẫn render đủ 181 sau hydrate |
### 4.6.3 Trang tổng danh mục + `build --check` (2026-11-30)

| Tính năng | Chi tiết |
|---|---|
| **`/danh-muc.html`** | Trang landing liệt kê 12 danh mục theo 4 nhóm (Chăn ga gối / Đệm / Ruột & Gối / Phụ kiện), mỗi thẻ có số mẫu. Thêm URL SEO + link "Xem tất cả danh mục" trong dropdown. `priority 0.9` trong sitemap |
| **`childCategories`** | Trả danh mục cùng `group` (everon danh mục phẳng, không `parent_id`). API giống dreamland để sau này nguồn có phân cấp thật thì chỉ đổi thân hàm |
| **`build.mjs --check`** | So `docs/` với `src/`, exit 1 nếu lệch, **không ghi/xoá gì**. Bắt lỗi "quên build lại trước khi commit". Kiểm chứng: sửa 1 file trong `docs/` → báo `LỆCH 1 file - danh-muc.html` |

### 4.6.4 Giá hiển thị = GIÁ GỐC (2026-12-01)

**Quy tắc:** mọi nơi hiển thị giá dùng **giá gốc niêm yết theo hãng**, KHÔNG dùng giá sau chiết khấu/khuyến mại.

```js
// có compare_at_price > price -> hiển thị compare_at_price (giá gốc)
// ngược lại                   -> hiển thị price
```

**Bug đã sửa:** `build.mjs` dùng `Math.min(giá biến thể)` → **317/437 SP** hiển thị giá **khác** giữa HTML tĩnh (bot/SEO) và bản JS (khách xem). Giờ cả hai dùng chung công thức, gate đối chiếu **toàn bộ 437 SP**.

**Ví dụ:**

| SKU | Giá bán | Giá gốc | Hiển thị |
|---|---|---|---|
| KNTS405 | 660.000 | 1.650.000 | **1.650.000đ** |
| KMTP116 | 520.000 | 1.300.000 | **1.300.000đ** |
| KCP308 | 555.600 | 1.389.000 | **1.389.000đ** |

### 4.7 SEO

| Kỹ thuật | Trạng thái |
|---|---|
| `<link rel="canonical">` | 460 trang, URL tuyệt đối |
| `lastmod` trong sitemap | Lấy từ `sync-state.last_run_at` — **không phải ngày build** |
| `priority` trong sitemap | 1.0 chủ / 0.8 danh mục / 0.6 SP / 0.5–0.3 policy |
| `changefreq` | daily / weekly / monthly |
| `robots.txt` | allow + `Disallow: /404.html` |
| 404 | `noindex, follow` **tĩnh trong HTML** + `<title>Không tìm thấy trang` (không copy title trang chủ) |
| URL sạch | `/san-pham/<sku>/` — **`?sku=` đã bị loại bỏ hoàn toàn** (2026-12-01). `/san-pham.html` là trang redirect tĩnh (meta refresh + noindex + canonical) về `/danh-muc.html` |
| Structured data | `Product` + `Offer` **chỉ xuất khi giá > 0**; có `price`, `validFrom`, `priceValidUntil`, `itemCondition`, `availability` |

### 4.8 Data pipeline (sync everon.com)

**Nhánh quan trọng:** client JS **KHÔNG** gọi trực tiếp `everon.com` — CORS chặn (không có `Access-Control-Allow-Origin`), CSP `frame-ancestors 'self'` chặn iframe, không có public JSON API.

Pipeline chạy build-time trên GitHub Actions:

```
discover sitemap → hàng đợi 735 URL → chunk 60 SP/tick
  → scrape-full.mjs (SP + biến thể, ~95s/SP)
  → export-site-data.mjs (gộp UNION theo SKU, chuẩn hoá src ảnh)
  → images.mjs (tải + WebP qua ffmpeg, ghi vào docs/)
  → validate.mjs (schema + safety gate)
  → build.mjs (sinh docs/)
  → mở PR để Sếp duyệt
```

**Cron:** `0 */3 * * *` (mỗi 3 giờ).

**Safety gate:** chặn nếu mất >10% catalog hoặc giá = 0.

**Trạng thái:** ⚠️ pipeline **đang hỏng** — xem §9.1.

### 4.9 Chuẩn hoá ảnh dùng chung

Một `source_url` có thể dùng cho 2 SP (cặp `-NV`, cặp `-TUA`). Manifest chỉ lưu 1 `local_path`.

**Quy tắc:** mỗi `source_url` có **1 `src` chuẩn duy nhất**, chọn deterministic — đường dẫn ngắn hơn trước, rồi lexicographic. Không phụ thuộc thứ tự gộp.

`images.mjs` **không ghi đè** `src` cho `source_url` dùng chung (>1 media).

### 4.10 Ảnh: fallback 2 cấp

```
local (/assets/img/products/...) → source_url (everon.com) → ẩn ảnh
```

`absAsset()` đảm bảo đường dẫn tuyệt đối — trước đây đường dẫn tương đối bị resolve sai ở trang chi tiết (`san-pham/<sku>/`), khiến ảnh local 404 dù đã tải về.

### 4.11 Chính sách dữ liệu

| File | Mục đích |
|---|---|
| `keep-products.json` | SP bị gỡ khỏi everon.com nhưng giữ trên site. `scrape-full.mjs` khôi phục từ bản cũ |
| `zero-price-allowed.json` | SP giá 0 hợp lệ (hàng trưng bày) → hiển thị "Liên hệ". Ngoài danh sách = lỗi |

---

## 5. Tính năng người dùng thấy

### 5.1 Trang

| Trang | Route | Nội dung |
|---|---|---|
| Chủ | `/` | hero, 3 thẻ tin tưởng, 8 SP nổi bật, 2 showroom |
| Danh mục | `/<slug>/` | 12 danh mục, filter (tên/mã, BST, loại, tồn kho, sắp xếp), grid, showroom |
| Chi tiết | `/san-pham/<sku>/` | gallery, giá, chọn biến thể, bảng giá, mô tả, Zalo |
| Policy | `/<ten>.html` | 8 trang: vận chuyển, đổi trả, bảo hành, bảo mật, điều khoản, hướng dẫn, FAQ, cửa hàng |
| 404 | bất kỳ path lạ | shell SPA + thông báo |

### 5.2 Tương tác

- **Menu desktop**: hover/focus dropdown
- **Menu mobile**: drawer trượt + vuốt từ phải (kiểu Facebook), khoá body scroll
- **Search header**: `?q=` → điền sẵn filter danh mục
- **Filter danh mục**: tên/mã (không dấu), bộ sưu tập, loại (đệm/ruột), tồn kho, sắp xếp giá/tên
- **Gallery**: nút Trước/Sau, dải thumbnail trượt, lightbox
- **Chọn biến thể**: loại bộ + kích thước, cập nhật giá
- **Nhãn "Hết hàng"**: vẫn hiển thị SP, có badge
- **FAB liên hệ**: nút nổi 2 Zalo + 2 gọi
- **Zalo CTA**: deep link `zalo.me/<phone>` kèm message soạn sẵn (tên SP + biến thể)

---

## 6. Verification gate (`scripts/check.mjs`)

**2584 assertion**, chạy trên `docs/` (output thật). Con số này **tự kiểm**: gate có 1 assertion cuối đối chiếu số ghi trong README với số thực tế, nên tài liệu lệch là gate đỏ ngay.

| Nhóm | Nội dung |
|---|---|
| Nội dung | không link ra `everon.com` (trừ `data-fallback` + email `cskh@`) |
| Layout | logo SVG, header/footer, 8 link policy, GPDKKD + địa chỉ |
| CSS | token, breakpoint 480/720, drawer 100dvh, lightbox |
| Router | 11 unit test (resolve các dạng URL, subpath, `toUrl`) |
| SPA | pushState, prefetch, `closeDrawerIfOpen` trước `reboot`, globals từ `<head>` |
| Payload | `catalog.json` nhỏ hơn `products.json` ≥10 lần, đủ `product/<sku>.json` |
| Prerender | đủ 437 file, sitemap 458 URL có priority, `docs/CNAME` |
| Data | 437 SP, 12 danh mục đúng số, slug duy nhất, mọi SP có ảnh |
| Tài liệu | README đủ mục bắt buộc; **số assertion khớp gate** |
| Động | Số SP/danh mục/hết hàng **tính từ `products.json` + `sync-state.totals`**, không hardcode |

**Chạy:** `node scripts/check.mjs` — phải exit 0 trước mọi commit.

**Đã bù lỗ hổng sync.yml:** gate giờ có **12 check** grep path cũ trong `sync.yml` (`readFileSync('data/`, `--queue data/`, `contents/data/`, …). Sự cố §9.1 (16 path sai lọt qua CI) không tái diễn được vì gate đỏ ngay.

---

## 7. Phát triển local & CI/CD

### 7.1 Lệnh

```bash
# build src -> docs
node scripts/build.mjs

# verification gate (phải 0 FAIL)
node scripts/check.mjs

# preview local
python3 -m http.server 8000 -d docs   # http://localhost:8000

# sync thủ công 1 batch
node scripts/sync/scrape-full.mjs --out data/products-<cat>.full.json
node scripts/sync/export-site-data.mjs --full data/products-<cat>.full.json
node scripts/sync/images.mjs
node scripts/sync/validate.mjs src/data/products.json --manifest src/data/image-manifest.json

# kiểm tra cache CDN
curl -s "https://everon.site/assets/js/spa.js?nocache=$(date +%s)" | grep <dấu-hiệu>

# trạng thái Pages
gh api repos/diepxuan/everon/pages --jq '{status,cname,source}'
```

### 7.2 Workflow

| Workflow | Trigger | Việc |
|---|---|---|
| `check.yml` | mọi push/PR | build + gate + verify output có thật |
| `sync.yml` | cron 3h + dispatch | cào → build → mở PR |

Pages source: **`main` / `docs`**, legacy build, custom domain `everon.site`.

### 7.3 Deploy

1. Sửa trong `src/`
2. `node scripts/build.mjs` (sinh lại `docs/`)
3. `node scripts/check.mjs` (phải exit 0)
4. Tạo branch `codex/<task>`, commit cả `src/` và `docs/`
5. Mở PR → Sếp duyệt → squash-merge + delete-branch

Pages tự build lại trong ~2 phút sau khi merge.

---

## 8. Bài học từ sự cố thật

### 8.1 Mất custom domain khi đổi Pages source

**Triệu chứng:** `gh api .../pages` → `cname: null, status: errored`, URL thành `docs.diepxuan.com/everon`.

**Nguyên nhân:** Pages chỉ đọc `CNAME` **trong thư mục publish**. Chuyển source sang `/docs` → CNAME ở root bị bỏ qua.

**Sửa:** build chép `CNAME` → `docs/CNAME`. Thêm check gate.

### 8.2 Deploy xong mà live vẫn bản cũ

**Triệu chứng:** PR sửa `spa.js` đã merge, Pages báo `built`, nhưng test live vẫn hành vi cũ.

**Nguyên nhân:** `Cache-Control: max-age=14400` — Cloudflare giữ 4 giờ. Bản mới đã deploy (bypass cache thấy), chỉ bị cache che.

**Sửa:** content hash `?v=<sha1>`.

**Cách chẩn đoán nhanh:**
```bash
curl -s "https://everon.site/assets/js/spa.js" | grep <dấu-hiệu-code-mới>
curl -s "https://everon.site/assets/js/spa.js?nocache=$(date +%s)" | grep <dấu-hiệu>
```
Nếu URL có `?nocache` thấy code mới → chắc chắn là cache.

### 8.3 SPA render sai số sản phẩm

**Triệu chứng:** click `/goi/` → title đúng "Gối Everon — 14 mẫu" nhưng **181 card**.

**Nguyên nhân:** template đặt `window.__CATEGORY__` trong `<head>`, `spa.js` chỉ tìm trong `mainHTML` → không thấy → `initCategory` rơi về mặc định `bo-chan-ga`.

**Sửa:** `parsePage` lưu `globals` (toàn bộ HTML), `updateBody` đọc từ đó.

**Bài học:** test phải so **cả số lượng**, không chỉ title. Title đúng mà data sai là dấu hiệu.

### 8.4 Drawer mobile kẹt sau điều hướng SPA

**Triệu chứng:** mở drawer → click link → trang mới bị drawer che, không cuộn được (`body.overflow=hidden`).

**Nguyên nhân:** SPA chỉ hoán đổi `<main>`; `.site-header` và `body.style.overflow` nằm ngoài nên giữ trạng thái cũ. Thêm nữa: `spa.js` gọi `window.EveronAPI` nhưng `app.js` export `window.EveronUI` → hàm đóng drawer không chạy.

**Sửa:** `reboot()` gọi `ui.closeDrawerIfOpen()` **trước** `ui.reboot()`.

**Bài học:** khi port code giữa 2 project, phải đổi tên global cho khớp — lỗi im lặng, không throw.

### 8.5 Manifest mismatch chặn sync

**Triệu chứng:** 3 run sync fail liên tiếp ở `Validate + safety gate`, lỗi `manifest local_path khac media.src`.

**Nguyên nhân:** `export-site-data.mjs` chọn `src` chuẩn theo **first-seen** (thứ tự gộp). Chế độ hàng đợi chỉ sync 1 danh mục → thứ tự đổi → `src` chuẩn lật → manifest giữ `local_path` cũ.

**Sửa:** chọn deterministic (đường ngắn hơn → lexicographic). `images.mjs` không ghi đè `src` của ảnh dùng chung.

### 8.6 Ảnh tải về nhưng không hiển thị

**Triệu chứng:** 1.907 ảnh có trên đĩa, live vẫn hotlink `everon.com`.

**Nguyên nhân:** `data` lưu `src` tương đối (`assets/img/...`). Trang chi tiết ở độ sâu 2 (`san-pham/<sku>/`) → trình duyệt resolve thành `/san-pham/<sku>/assets/...` → 404 → fallback `everon.com`.

**Sửa:** `absAsset()` — luôn `/` prefix.

### 8.7 Tách `src/`+`docs/` nhưng quên workflow sync

**Triệu chứng:** 5 run cron sync liên tiếp `failure`. Run mới nhất chết sau **26 giây** ở bước "Chọn batch từ file hàng đợi" — quá nhanh để là lỗi mạng.

**Nguyên nhân:** PR #44 chuyển dữ liệu từ `data/` (gốc repo) sang `src/data/`, nhưng `sync.yml` còn **12 chỗ** hardcode `data/`. `queue.mjs` ghi `src/data/queue-batch.json`; workflow đọc `data/queue-batch.json` → ENOENT → exit 1.

**Sửa:** (PR riêng) đổi 12 path trong `sync.yml` sang `src/data/`.

**Bài học:** tái cấu trúc thư mục phải **grep toàn bộ path hardcode** trong workflow/script, không chỉ sửa script chính. `check.yml` sạch nên CI của PR vẫn xanh — gate không phát hiện được vì `sync.yml` không chạy trên PR.

**Cách chẩn đoán nhanh:**
```bash
# liệt kê path 'data/' còn sót trong workflow
grep -n "data/" .github/workflows/sync.yml | grep -v "src/data"
# chạy thử bước chọn batch
node scripts/sync/queue.mjs select --batch-size 60 && ls src/data/queue-batch.json
```

### 8.8 Tài liệu tự ghi sai số liệu của chính gate

**Triệu chứng:** tài liệu ghi "262 check, 2282 PASS" trong khi gate thật in **2302 PASS**. Con số "262" không khớp bất cứ thứ gì đo được.

**Nguyên nhân:** PR thêm 20 check nhưng tài liệu chép số cũ; không có gì ràng buộc tài liệu với output thật của gate.

**Sửa:** gate có thêm 1 assertion **cuối cùng** tự đếm số assertion sắp in ra rồi đối chiếu chuỗi `"<N> assertion"` trong README. Tài liệu lệch → gate đỏ.

**Bài học:** tài liệu mô tả số liệu động thì phải có cơ chế kiểm tự động, nếu không nó sẽ lệch ngay lần thay đổi kế tiếp.

### 8.9 Tách tài liệu kỹ thuật ra file riêng bị trùng lặp

**Triệu chứng:** `TECHNICAL.md` (493 dòng) trùng ~80% với `README.md` — cùng bảng stack, cùng cấu trúc thư mục, cùng số liệu, cùng lệnh deploy.

**Nguyên nhân:** tạo thêm file "technical" mà không xoá phần tương ứng ở README. Hai nguồn cùng mô tả một thực tế → sửa một bên là bên kia sai ngay.

**Sửa:** bỏ `TECHNICAL.md`, gộp toàn bộ nội dung kỹ thuật vào README (file này). Phân vai rõ:

| File | Vai trò | Nội dung |
|---|---|---|
| `README.md` | **Nguồn duy nhất về kỹ thuật** | kiến trúc, kỹ thuật, tính năng, bài học, việc còn treo |
| `AGENTS.md` | **Quy tắc** | code scope, quy tắc biên tập, Git discipline, task cycle |
| `CHANGELOG.md` | **Lịch sử** | nhật ký release theo ngày/PR |
| `MEMORY.md` | **Bộ nhớ dài hạn** | quy tắc cố định, backlog, bài học tích luỹ |

**Bài học:** một thực tế chỉ nên có **một** nơi mô tả. Tài liệu trùng lặp không phải "đầy đủ hơn" mà là nợ kỹ thuật — nó sẽ lệch ngay lần cập nhật đầu tiên. Lịch sử triển khai cũng bỏ khỏi README vì `CHANGELOG.md` đã là nguồn duy nhất cho việc đó.

---

### 8.10 Dải trắng cắt đôi khối navy giữa header và hero

**Triệu chứng:** trang chủ có dải nền sáng ~8px chèn giữa header navy và hero navy (Sếp gửi ảnh 30/11).

**Nguyên nhân:** `main { padding: 8px 0 40px }` — hero là con trực tiếp của `<main>`, nên 8px padding-top lộ nền `--bg` (kem sáng) ngay dưới header.

**Sửa:** `main:has(> .hero) { padding-top: 0 }` — chỉ bỏ padding khi trang có hero. Trang không có hero (danh mục, policy, hub) **giữ 8px** để có khoảng thở.

Đồng thời giảm `.section` đầu tiên sau hero từ 26px → 14px (hero đã có padding-bottom 40px; cộng dồn thành 66px trống, quá nhiều).

**Kiểm chứng 3 breakpoint × 3 loại trang:**

| Trang | 1610px | 1280px | 375px |
|---|---|---|---|
| `/` (có hero) | **0px** | **0px** | **0px** |
| `/goi/` | 26px | 26px | 26px |
| `/danh-muc.html` | 26px | 26px | 26px |

**Bài học:** `padding` trên container dùng chung (`main`) sẽ lộ ra ở mọi trang có section nền màu chạm mép. Phải dùng selector có điều kiện (`:has`) thay vì sửa container.

## 9. Việc còn treo / chưa làm

### 9.1 Cron sync: đã HỎNG và đã SỬA (2026-11-30)

**Triệu chứng:** 5 run cron liên tiếp `failure`, run mới nhất `2026-11-30T04:41Z` chết sau **26 giây**.

**Root cause (xác minh bằng log):**

```
Error: ENOENT: no such file or directory, open 'data/queue-batch.json'
```

PR #44 tách `src/` + `docs/` nhưng **không cập nhật `sync.yml`** — workflow còn **16 chỗ** trỏ `data/` ở gốc repo (thư mục không còn tồn tại). `queue.mjs` có `ROOT = <repo>/src` nên ghi đúng `src/data/queue-batch.json`, nhưng workflow đọc `data/queue-batch.json`.

**Đã sửa:** đổi 16 path trong `sync.yml` sang `src/data/`:

| Loại | Số chỗ |
|---|---|
| `readFileSync('data/...')` | 4 |
| `--queue data/` + `--urls-file "data/..."` | 2 |
| `validate.mjs/mv data/products.json` + `--manifest data/` | 3 |
| `contents/data/` (gh api) | 3 |
| `> data/sync-diff.json` | 1 |
| `[ -f data/` / `base64 -w0 data/` / `cp data/` | 3 |

**Chặn tái diễn:** gate có **12 check** grep 10 pattern path cũ trong `sync.yml`. Sự cố này không lọt qua CI được nữa.

**Còn lại:** cần 1 run `workflow_dispatch` xác nhận đi hết pipeline. `crawl-queue` vẫn **735 URL / 0 crawled** — vòng queue chưa khởi động lại.

### 9.2 Đối chiếu dreamland — ĐÃ HOÀN THÀNH 11/11 (2026-11-30)

Khảo sát `/data/dreamland` để tìm tính năng everon chưa có. **Tất cả 11 mục đã port xong:**

| # | Tính năng | PR | Kết quả |
|---|---|---|---|
| 1 | Open Graph + Twitter Card | #54 | 10 tag mọi trang, ảnh `og-everon.png` 1200×630 |
| 2 | JSON-LD structured data | #54 | `Organization`, `LocalBusiness`, `OpeningHoursSpecification`, `WebSite`, `SearchAction`, `Product`, `Offer`, `Brand`, `BreadcrumbList` |
| 3 | Meta động khi SPA chuyển trang | #54 + #46 | SPA cập nhật title/canonical/OG từ HTML đích |
| 4 | `relatedProducts` | #55 | 4 SP liên quan, bù theo `group` |
| 5 | Disabled variant UX | #55 | `.opt[disabled]` mờ + gạch ngang |
| 6 | Trang `/danh-muc.html` | #57 | 12 danh mục / 4 nhóm, priority 0.9 |
| 7 | `loadShell` | #55 | Policy bỏ tải catalog 344 KB |
| 8 | `setNavActive` | đã có sẵn | Trong `initMenu` |
| 9 | `childCategories` | #57 | Cùng `group`; `subtreeIds` không cần vì danh mục phẳng |
| 10 | `build.mjs --check` | #57 | So `docs/` vs `src/`, exit 1 nếu lệch |
| 11 | `CATEGORY_CARDS = 48` | #55 | `/bo-chan-ga/` 172,7 → **51,8 KB** |

### 9.3 Ba con số dữ liệu khác nhau — không phải lỗi

Trước đây tưởng "dữ liệu lệch giữa `sync-state.json` (743) và `categories.json` (650)". Thực tế là **3 phép đo khác nhau**, đều đúng:

| Con số | Nguồn | Nghĩa |
|---|---|---|
| **743** | `sync-state.categories[].product_count_on_source` | Số URL sitemap nguồn — 1 SP có thể nằm nhiều danh mục |
| **650** | `categories.json[].product_count_on_source` | Số lượt gán danh mục cho SP **đã cào** |
| **437** | `products.json` | Số SP **thật**, không trùng |

Chênh lệch:
- `650 − 437 = 213` lượt gán trùng (1 SP thuộc nhiều danh mục)
- `743 − 650 = 93` URL chưa cào (còn trong hàng đợi)

**Kiểm chứng:** tổng `product_count_on_source` của `categories.json` = **650** = tổng số lượt gán `category_ids` thực tế trong `products.json`. Khớp tuyệt đối.

**Bài học:** trước khi coi 2 số khác nhau là "lệch dữ liệu", phải xác định **đơn vị đo** của từng số (URL / lượt gán / SP).

### 9.4 Dọn branch remote

Đã xoá **32 branch** đã merge (34 → còn `main` + `sync/catalog`). Squash-merge không xoá branch nguồn, và `git branch --merged` không nhận ra — phải dọn theo `gh pr list --state merged`.

## 10. Liên kết

- Repo: <https://github.com/diepxuan/everon>
- Site live: <https://everon.site>
- Site tham chiếu: <https://everon.com>
- Quy tắc vận hành: [`AGENTS.md`](AGENTS.md)
- Lịch sử release: [`CHANGELOG.md`](CHANGELOG.md)
- Bộ nhớ dài hạn + backlog: [`MEMORY.md`](MEMORY.md)
- Chi tiết pipeline sync: [`scripts/sync/README.md`](scripts/sync/README.md)

---

## 11. Bản quyền

Source code: MIT License — xem `LICENSE`.

Nội dung thương hiệu Everon (tên SP, hình ảnh, BST, giá) thuộc **Công ty Cổ phần Everpia**, hiển thị theo thỏa thuận phân phối với **Công ty TNHH Điệp Xuân**.
