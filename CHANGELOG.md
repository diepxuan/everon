# CHANGELOG

Nhật ký thay đổi của dự án `everon.site`. Format theo [Keep a Changelog](https://keepachangelog.com/), group theo ngày.

Cập nhật lần cuối: 2026-11-29.

---

## 2026-11-29

- **PR #36** — Sync: bỏ bước guard (lỗi exit 4 do thiếu `GH_TOKEN`, mâu thuẫn với concurrency), đổi cron mỗi giờ → mỗi 3 giờ (`0 */3 * * *`), gắn `GH_TOKEN` cho bước commit hàng đợi.
- **PR #37** — Style mobile: sửa tràn trang chi tiết, gọn hero/thẻ, FAB nhỏ hơn; bump `style.css?v=7`.
- **PR này (docs)** — Sửa `scripts/check.mjs` lệch chuẩn (expect logo `.svg` + CSS `?v=7` theo PR #34/#37): 79 FAIL → **840 PASS / 0 FAIL**. Đồng bộ `README.md`, `MEMORY.md`, `AGENTS.md` §1, tạo `CHANGELOG.md`, sửa `scripts/sync/README.md`.

## 2026-11-30 (gộp tài liệu kỹ thuật vào README)

**Bỏ `TECHNICAL.md`, `README.md` là nguồn kỹ thuật duy nhất.** Sếp chỉ ra file technical riêng trùng ~80% với README — cùng bảng stack, cấu trúc thư mục, số liệu, lệnh deploy. Hai nguồn cùng mô tả một thực tế sẽ lệch ngay lần cập nhật đầu.

Phân vai tài liệu chốt lại — một thực tế, một nơi mô tả:

| File | Vai trò |
|---|---|
| `README.md` | **Nguồn duy nhất về kỹ thuật** — kiến trúc, kỹ thuật, tính năng, 9 bài học sự cố, 11 việc còn treo |
| `AGENTS.md` | **Quy tắc** — code scope, quy tắc biên tập, Git discipline, task cycle |
| `CHANGELOG.md` | **Lịch sử** — nhật ký release theo ngày |
| `MEMORY.md` | **Bộ nhớ dài hạn** — quy tắc cố định, backlog, bài học tích luỹ |

- `README.md`: 94 → **522 dòng, 11 mục** — gộp toàn bộ kỹ thuật của TECHNICAL (kiến trúc, 11 kỹ thuật, 5 loại trang + 9 tương tác, gate, CI/CD + cheat sheet, bài học, việc còn treo). **Bỏ bảng lịch sử 14 mốc** vì `CHANGELOG.md` đã là nguồn duy nhất — giữ lại là nguồn trùng lặp thứ ba.
- Thêm bài học **8.9** ghi lại chính việc tách file riêng bị trùng lặp (kèm bảng phân vai).
- `AGENTS.md`: bỏ `TECHNICAL.md` khỏi boot sequence + Code Scope (2 dòng bảng); thêm bảng phân vai; quy định **KHÔNG tạo file tài liệu kỹ thuật riêng**.
- `scripts/check.mjs`: đổi 20 assertion "đòi có TECHNICAL.md" thành check **chống tái tạo** — không tồn tại file technical riêng; AGENTS không còn coi nó là tài liệu (vẫn cho phép nhắc trong câu "đã bỏ vì trùng lặp"); README đủ 11 mục / ≥9 sự cố / ≥11 backlog. Giữ 3 assertion bảo vệ §9.1 (root cause sync) + assertion tự kiểm số liệu (nay chỉ đối chiếu README).
- Sửa số dòng `check.mjs`: 960 → **997** (đo lại).

Gate: **2304 PASS / 0 FAIL**, exit 0. Đã test ngược: sửa `2304 assertion` → `9999` thì gate đỏ đúng.

## 2026-11-30 (SEO: Open Graph + JSON-LD)

**Trước:** site không có `og:*` nào → share Zalo/Facebook không có preview. Không có JSON-LD → Google không hiện rich snippet giá/tồn kho.

**Đã thêm:**

| Loại | Nội dung |
|---|---|
| Open Graph | 10 tag: `og:type/site_name/locale/title/description/url/image` + `image:width/height/alt` |
| Twitter Card | `summary_large_image` + title/description/image |
| Ảnh chia sẻ | `og-everon.png` **1200×630** (23,5 KB), sinh bằng PIL |
| JSON-LD Organization | tên, logo, điện thoại, địa chỉ — mọi trang |
| JSON-LD LocalBusiness | + `OpeningHoursSpecification` 07:30–21:00 hằng ngày — mọi trang |
| JSON-LD WebSite | + `SearchAction` (sitelinks search box) — trang chủ |
| JSON-LD Product | + `Offer` (giá VND, `InStock`/`OutOfStock`) + `Brand` — trang chi tiết |
| JSON-LD BreadcrumbList | Trang chủ → danh mục → sản phẩm |

**Quyết định kỹ thuật:** `og:image` dùng ảnh chung 1200×630 (Zalo/Facebook đọc WebP kém, khai sai kích thước là sai sự thật). JSON-LD `image` dùng ảnh bìa thật (Google đọc WebP tốt).

**Gate:** +59 check SEO (og tags từng trang, JSON-LD parse hợp lệ, ảnh đúng 1200×630 bằng đọc IHDR). 2321 → **2380 PASS / 0 FAIL**.

## 2026-11-30 (P0: sửa sync.yml — 16 path sai)

**Sự cố:** 5 run cron sync liên tiếp failure, run mới nhất `04:41Z` chết sau 26 giây với `ENOENT: data/queue-batch.json`.

**Nguyên nhân:** PR #44 tách `data/` → `src/data/` nhưng không cập nhật `sync.yml`. Workflow còn 16 chỗ hardcode path cũ; `queue.mjs` ghi `src/data/queue-batch.json`, workflow đọc `data/queue-batch.json`.

**Đã sửa 16 chỗ:**

| Loại | Số |
|---|---|
| `readFileSync('data/...')` | 4 |
| `--queue data/` + `--urls-file "data/..."` | 2 |
| `validate.mjs data/products.json` + `--manifest data/` | 3 |
| `contents/data/` (gh api) | 3 |
| `> data/sync-diff.json` | 1 |
| `[ -f data/`, `base64 -w0 data/`, `cp data/` | 3 |

**Chặn tái diễn:** gate thêm **12 check** grep 10 pattern path cũ trong `sync.yml` (bỏ dòng comment). Gate trước đây không kiểm file này vì `sync.yml` không chạy trên PR — đó là lý do bug lọt qua CI xanh.

**Kiểm chứng local:** mô phỏng 5 bước workflow — `cp src/data/products.json`, `queue.mjs select` (ghi `src/data/queue-batch.json`), đọc batch, `validate` (0 error), `diff` (ghi `src/data/sync-diff.json`), `gh api contents/src/data/crawl-queue.json` trả sha thật.

**Gate:** 2304 → **2319 PASS / 0 FAIL**.

## 2026-11-30 (tài liệu kỹ thuật)

- **Tạo `TECHNICAL.md`** (~450 dòng, 12 mục) — tài liệu kỹ thuật đầy đủ để session sau hiểu toàn bộ:
  - §1-2: dự án + số liệu thật (437 SP, 460 trang, 1.907 ảnh, gate tự đếm)
  - §3: kiến trúc `src/`→`docs/`, lý do tách, quy tắc bất di bất dịch
  - §4: **11 kỹ thuật đã dùng** — template engine, content-hash cache-bust, SPA 3 lớp, prerender, payload 3 tầng, sync pipeline, chuẩn hoá ảnh dùng chung, fallback 2 cấp, keep/zero-price
  - §5: tính năng người dùng thấy (trang, tương tác)
  - §6-7: verification gate tự đếm + CI/CD
  - §8: lịch sử 15 mốc triển khai
  - §9: **8 bài học từ sự cố thật** — mất CNAME, deploy mà live cũ, SPA sai số SP, drawer kẹt, manifest mismatch, ảnh không hiển thị, tách `src/` quên workflow, tài liệu tự ghi sai số liệu gate
  - §10: **11 việc còn treo** (đối chiếu dreamland) + vấn đề vận hành
  - §11-12: cheat sheet lệnh + đọc thêm
- `README.md`: viết lại theo số liệu đúng (460 trang / 437 SP / 1.907 ảnh), trỏ tới `TECHNICAL.md`.
- `AGENTS.md`: thêm `TECHNICAL.md` vào boot sequence + Code Scope, quy định bắt buộc cập nhật khi đổi kỹ thuật.
- `MEMORY.md`: §4 viết lại thành backlog có cấu trúc — **11 tính năng dreamland chưa làm** + vấn đề vận hành + đã xong.

## 2026-11-30 (review #49 — sửa số liệu + gate tự kiểm)

Review PR #49 phát hiện tài liệu tự ghi sai số liệu của chính gate. PR này sửa:

- **`TECHNICAL.md` + `README.md`: "262 check / 2282 PASS" → đúng thực tế.** Con số "262" không khớp gì đo được; "2282" là số của `main` trước khi #49 thêm 20 check. Nay tài liệu ghi số do gate tự báo.
- **§10.1 viết lại: sync KHÔNG còn là "chưa kiểm chứng" mà đã kiểm chứng và HỎNG.** Ghi 5 run cron liên tiếp fail (mới nhất 2026-11-30T04:41Z) + **root cause**: PR #44 tách `src/`+`docs/` nhưng `sync.yml` còn **12 path** trỏ `data/` gốc repo → `queue.mjs` ghi `src/data/queue-batch.json`, workflow đọc `data/queue-batch.json` → ENOENT.
- **`scripts/check.mjs` thêm 4 assertion:**
  - 1 assertion **cuối gate** tự đếm số assertion rồi đối chiếu `"<N> assertion"` trong `TECHNICAL.md` + `README.md` — tài liệu lệch là gate đỏ (dùng 1 assertion gộp 2 file để tránh vòng lặp tự tham chiếu)
  - 3 assertion bảo vệ §10.1: phải ghi "5 run cron liên tiếp thất bại", phải có root cause `sync.yml:124`, không được quay lại câu "chưa ai xác nhận trên CI"
- **Sửa số dòng lệch:** `app.js` 1.280 → **1.322**, `spa.js` 230 → **223**.
- **dreamland:** "644 trang" → **669** (657 trong `docs/` + 12 template trong `src/`), ghi rõ tiêu chí đếm.
- **§6 thêm giới hạn đã biết:** gate **không** kiểm `sync.yml` — đó là lý do lỗi path ở §10.1 lọt qua CI xanh.
- **§9 thêm 2 sự cố:** 9.7 (tách `src/` quên workflow) + 9.8 (tài liệu tự ghi sai số liệu gate).

Gate sau khi sửa: **exit 0**, không FAIL. Assertion tự tăng khi thêm check, nên tài liệu luôn khớp.


## 2026-11-30 (học từ dreamland — 6 tính năng)

So sánh trực tiếp với `/data/dreamland` (516 SP, 644 trang) để tìm tính năng everon chưa có.

### 1. `keep-products.json` — giữ SP đã ngừng bán

SP bị gỡ khỏi everon.com nhưng anh muốn giữ trên site. `scrape-full.mjs` khôi phục từ bản cũ, đúng vị trí catalog. Muốn giữ thêm: sửa JSON, không sửa code.

### 2. `zero-price-allowed.json` — kiểm soát giá 0

SP giá 0 trong danh sách → hợp lệ, hiển thị **"Liên hệ"**. Giá 0 ngoài danh sách vẫn là lỗi, `validate.mjs` chặn. Sửa ở `validate.mjs` (price + variant price + safety gate), `app.js` + `build.mjs` (`vnd(0)` → "Liên hệ").

### 3. Payload tách nhẹ

| | Trước | Sau |
|---|---|---|
| Trang chủ/danh mục | `products.json` **238,8 KB gzip** | `catalog.json` **30,5 KB gzip** |
| Trang chi tiết | tải cả 5,7 MB | `product/<sku>.json` **~2 KB** |

`products.json` vẫn giữ làm nguồn sự thật + đường lui.

### 4. SPA router — điều hướng không reload

`src/assets/js/spa.js`: click link nội bộ → fetch (cache) → thay `<main>` → cập nhật title/meta/canonical → `pushState`. Prefetch khi hover, giữ scroll khi Back, progressive enhancement.

### 5. Sitemap priority + lastmod thật

`priority` 1.0 chủ / 0.8 danh mục / 0.6 SP / 0.5-0.3 policy; `changefreq` daily/weekly/monthly. `lastmod` lấy từ `sync-state.last_run_at` — **không phải ngày build** (trước đây build ngày nào cũng đổi, Google mất tin cậy).

### 6. `.github/workflows/check.yml`

Chạy build + gate trên mọi push/PR, tách khỏi sync. PR làm đỏ gate bị chặn tự động.

### Bug phát hiện khi test (giống dreamland)

Mở drawer mobile rồi chuyển trang → drawer kẹt, `body.overflow=hidden` khoá cuộn. Nguyên nhân: `spa.js` gọi `window.EveronAPI` nhưng `app.js` export `window.EveronUI`. Đã sửa và kiểm chứng bằng CDP: `drawer=false`, `overflow=''`.

**Gate:** 2261 → **2280 PASS / 0 FAIL**.

## 2026-11-29 (tách src/ + docs/)

**Tái cấu trúc để tách nguồn khỏi output.** Trước đây 22 trang HTML, assets, data, san-pham/ (437 trang sinh tự động) trộn chung ở root.

| Trước | Sau |
|---|---|
| root chứa mọi thứ | `src/` = nguồn, `docs/` = output |
| header/footer copy-paste 22 lần | `src/templates/layout.mjs` — 1 chỗ |
| `san-pham/` sinh bởi prerender.mjs | `docs/` sinh bởi `scripts/build.mjs` |

**Cấu trúc mới:**

```
src/
  templates/layout.mjs    head + header + footer dùng chung
  pages/*.mjs             21 trang (nội dung + meta), kể cả 12 danh mục
  assets/css|js|img       CSS, JS, ảnh crawl
  data/*.json             sản phẩm, danh mục, site, manifest
docs/                     OUTPUT — GitHub Pages phục vụ trực tiếp
scripts/build.mjs         src -> docs
```

**Vì sao `/docs` chứ không `/dist`:** GitHub Pages legacy chỉ cho chọn root `/` hoặc `/docs`. Chọn `/docs` không phải đổi cấu hình Pages, không cần workflow deploy artifact.

**Đã xoá:** `scripts/prerender.mjs` (gộp vào `build.mjs`), `san-pham/` ở root.

**Ảnh crawl → `docs/` ngay từ đầu (không nhân đôi):**

| Loại | Nơi lưu | Ai ghi |
|---|---|---|
| Logo, favicon, css, js | `src/assets/` (nguồn) | người sửa tay |
| **Ảnh sản phẩm crawl về** | **`docs/assets/img/products/`** | `scripts/sync/images.mjs` |

- `images.mjs`: `DOCS_ROOT` riêng cho ảnh, `ROOT` (src) chỉ cho data/manifest.
- `validate.mjs`: kiểm tra file ảnh neo vào `docs/`.
- `build.mjs`: **preserve** `docs/assets/img/products/` khi dựng lại docs (nếu xoá sẽ mất 1900+ ảnh, lần sync sau phải tải lại toàn bộ).
- `sync.yml`: commit `src/data` + `docs` (bỏ `src/assets/img`).
- `src/assets/img/products/` được gitignore — không bao giờ tồn tại 2 bản.

**Đã sửa cho cấu trúc mới:**

- `scripts/sync/*.mjs`: `ROOT` trỏ `src/` — sync ghi vào nguồn, không ghi vào output.
- `scripts/check.mjs`: chạy trên `docs/` (output thật Pages phục vụ); cho phép `everon.com` chỉ trong `data-fallback` và email `cskh@`; đường dẫn tuyệt đối.
- `sync.yml`: thay bước prerender bằng `node scripts/build.mjs`; commit `src/data`, `src/assets/img`, `docs`.
- `.gitignore`: KHÔNG ignore `docs/` (Pages cần nó).

**Kiểm chứng:** build ra **2385 file** trong `docs/` (12 danh mục + 437 SP + 8 policy + 404 + sitemap + robots), gate **2260 PASS / 0 FAIL**, render Chromium headless `/goi/` 14 card 14 ảnh local.

## 2026-11-29 (fix sync fail + ảnh)

**Nguyên nhân sync fail (3 run gần nhất):** `validate.mjs` báo 2–6 lỗi `manifest local_path khac media.src`.

Gốc rễ: ảnh dùng chung cho nhiều SP (vd cặp `-NV`, cặp `-TUA`). `export-site-data.mjs` chọn `src` chuẩn theo **first-seen** (thứ tự gộp) — khi chế độ hàng đợi chỉ sync 1 danh mục, thứ tự đổi → `src` chuẩn lật sang đường dẫn khác, trong khi manifest vẫn giữ `local_path` cũ → mismatch.

**Đã sửa:**

- `export-site-data.mjs`: chọn `src` chuẩn **deterministic** (đường dẫn ngắn hơn trước, rồi lexicographic) — không còn phụ thuộc thứ tự gộp.
- `images.mjs`: không ghi đè `src` cho `source_url` dùng chung (>1 media) — chỉ `export` được quyền chọn `src` chuẩn. Trước đây `images.mjs` đổi sang `.jpg` khi ffmpeg fallback, phá chuẩn hoá.
- `app.js`: thêm `absAsset()` — ảnh luôn dùng đường dẫn tuyệt đối `/assets/img/...`. Trước đây đường dẫn tương đối bị resolve sai ở trang chi tiết prerender (`san-pham/<sku>/`), khiến ảnh local 404 và rơi về hotlink `everon.com`.
- `prerender.mjs`: cùng fix `absSrc()` cho ảnh trong HTML tĩnh.

**Kết quả:**

| Chỉ số | Trước | Sau |
|---|---|---|
| `validate.mjs` errors | 2–6 | **0** |
| Manifest mismatch | 6 | **0** |
| Manifest missing | 737 | **0** |
| SP đủ ảnh local | 189/437 | **437/437** |
| Ảnh hotlink khi render | có | **0** |
| Gate | 1826 | **1827 PASS / 0 FAIL** |

- Ảnh đã tải: **728 ảnh mới** (~15 MB), `images.mjs` 0 lỗi 0 fallback.

## 2026-11-29 (SPA Phase 3)

- **Prerender**: thêm `scripts/prerender.mjs` — sinh **437 trang chi tiết tĩnh** tại `san-pham/<sku>/index.html` để bot không chạy JS vẫn đọc được nội dung (tên, giá, bảng giá theo kích thước, chất liệu, ảnh). Vẫn hydrate bằng `app.js` khi khách mở trang.
- **sitemap.xml**: 458 URL (1 trang chủ + 12 danh mục + 437 sản phẩm + 8 trang chính sách) — sinh tự động, `lastmod` theo ngày chạy.
- **robots.txt**: allow toàn bộ, `Disallow: /404.html`, trỏ `Sitemap`.
- **Workflow**: thêm bước `Prerender trang chi tiết` vào `sync.yml` (chạy trước bước dọn file + mở PR).
- `scripts/check.mjs`: +13 check cho prerender/sitemap/robots; loại trang prerender khỏi vòng check markup 22 trang tĩnh (chúng là output sinh tự động, không phải trang viết tay). Tổng: 939 → **1814** (tăng do đếm thêm file).
- **Không đổi URL, không xoá trang nào** — 12 trang danh mục và 8 trang policy vẫn là HTML tĩnh viết tay.

## 2026-11-29 (SPA Phase 2)

- **URL sản phẩm dạng sạch**: `productUrl()` trả `/san-pham/<sku>/` thay cho `san-pham.html?sku=`. Link trong card/tên/nút chi tiết đều dùng URL sạch.
- **Redirect 301 phía client**: truy cập `san-pham.html?sku=X` (URL cũ) tự chuyển sang `/san-pham/X/` bằng `location.replace` (không thêm history entry).
- **SEO canonical**: thêm `<link rel="canonical">` cho 22 trang tĩnh (đúng URL tuyệt đối `https://everon.site/...`), canonical động theo route cho SPA, `noindex, follow` cho trang 404.
- **Meta động**: `setMeta()` cập nhật canonical + `meta description` + `og:url` theo route danh mục/chi tiết.
- `scripts/check.mjs`: +28 check mới (productUrl sạch, redirect legacy, canonical từng trang, noindex); check "link ngoài" cho phép canonical của chính site. Tổng: 911 → **939**.
- **Chưa xoá trang tĩnh nào** — Phase 4 mới xoá.

## 2026-11-29 (SPA Phase 1)

- **Router SPA**: thêm `assets/js/router.js` — resolve `pathname` → route (home / category / detail / page / notfound), hỗ trợ cả URL cũ (`san-pham.html?sku=`, `<trang>.html`) và chạy dưới subpath. Không framework.
- **View templates**: thêm `assets/js/views.js` — sinh markup trang danh mục/chi tiết/404 giống hệt trang tĩnh, để tái dùng `initCategory`/`initDetail`.
- **Shell SPA**: thêm `404.html` — GitHub Pages fallback cho deep link (`/<slug>/`, `/san-pham/<sku>/`), nạp router + views + app.js.
- `app.js`: thêm `spaRoute()` + `renderSpa()`, giữ nguyên đường chạy cũ cho 22 trang tĩnh; `initDetail` đọc `window.__SKU__` (SPA) hoặc `?sku=` (cũ); 404 khi SKU không tồn tại có `<title>` riêng.
- `index.html`: `<main id="app">` để shell và trang chủ tĩnh dùng chung.
- `scripts/check.mjs`: +44 check (router unit test 11, views 4, 404 shell 4, app.js SPA 2, …) và cho phép `404.html` dùng đường dẫn tuyệt đối. Tổng: 862 → **911**.
- **Phase 1 chưa xoá trang tĩnh nào** — 22 trang cũ vẫn là đường chính, SPA là fallback cho deep link.

## 2026-11-29 (tiếp)

- **Bỏ cache-bust `app.js`** — toàn bộ 22 trang dùng đường dẫn trần `assets/js/app.js` (trước đó 20 trang còn `?v=2`, 2 trang `?v=3` do PR #33 chỉ bump một phần). Thêm check `check.mjs` chặn `app.js?v=` tái xuất hiện.
- Sửa số đếm trang trong `README.md` (11 → 12 trang danh mục) và `AGENTS.md`; sửa câu tổng 22 trang cho đúng phép cộng.
- Sửa `CLAUDE.md` §5: CNAME đã trỏ DNS, site live HTTP 200.

## 2026-11-28

- **PR #35** — Sync: chia nhỏ theo file hàng đợi (chunk 60 SP, cron mỗi giờ, last chunk = discovery lại toàn nguồn).

## 2026-11-27

- **PR #32** — Sửa lỗi ảnh dùng chung làm gãy sync run #9.
- **PR #33** — Chất liệu thiếu: hiển thị N/A thay cho "chưa có trên nguồn".
- **PR #34** — Logo + favicon dùng `MetallicBrown.svg` (chữ Đ màu `#A83C12`), thay PNG.

## 2026-11-26

- **PR #22** — Menu header "Sản phẩm" thay mục "Danh mục sản phẩm".
- **PR #23** — Menu mobile: drawer trượt + vuốt từ phải (kiểu Facebook).
- **PR #24** — Sync catalog từ everon.com.
- **PR #25** — Style theo diepxuan.com (màu + logo + slogan + footer) + 8 trang chính sách mới.
- **PR #26** — Xóa nút "Xem Bộ chăn ga" ở banner trang chủ.
- **PR #27** — Logo header theo mẫu DreamLand (chip Đ + EVERON/ĐIỆP XUÂN xếp chồng).
- **PR #28** — **Full catalog: 189 → 437 sản phẩm, 12 danh mục** — 11 trang danh mục mới.
- **PR #30** — Footer: thêm 2 dòng cuối + bỏ dòng Zalo bán hàng (thay #29 bị đóng).
- **PR #31** — Dọn dẹp footer + panel showroom + header 3 dòng ở tablet.

## 2026-11-25

- **PR #17, #19** — Sync catalog từ everon.com.
- **PR #18** — Sửa scraper: lấy lại 72 biến thể combo "+ Vỏ gối ôm".
- **PR #20** — Style mobile: ảnh sản phẩm vuông, nút CTA xếp dọc.
- **PR #21** — Xoá phần thống kê trên trang chủ.

## 2026-11-24

- **PR #13** — Dọn dẹp đồng bộ: bỏ file trung gian, sửa sync tăng dần theo sitemap lastmod (regex cũ bỏ sót `lastmod` khiến ngày thường không cập nhật giá).
- **PR #14** — Đưa 3 thẻ tin tưởng lên gần đầu trang chủ.
- **PR #15** — Sửa scraper: bắt biến thể Vỏ gối lẻ + lưu tồn kho từng biến thể.
- **PR #16** — Xoá 2 dòng ghi chú + sửa câu Zalo ở hero.

## 2026-11-23

- **PR #8** — Sync catalog Bộ chăn ga từ everon.com.
- **PR #9** — Hiển thị giá gốc + cải thiện thư viện ảnh sản phẩm.
- fix — Sửa đường dẫn ROOT trong `scrape-full.mjs` (lỗi run sync #1).
- **PR #10** — Thêm 2 showroom (theo Google Business Profile): 241 Trần Hưng Đạo + MG15 Vincom, Đồng Hới.
- **PR #11** — Xoá dòng ghi chú về 2 số Zalo.
- **PR #12** — Thêm logo Everon vào header và favicon.

## 2026-11-22

- Dữ liệu: thêm **189 sản phẩm Bộ chăn ga** từ everon.com (PR #4).
- Giao diện: trang chủ, danh mục Bộ chăn ga, trang chi tiết sản phẩm (PR #5).
- Hoàn thiện GitHub Actions sync + tự lưu ảnh WebP (ffmpeg) + fallback ảnh 2 cấp.

## 2026-10-02

- Khởi tạo repo + bộ instruction agent Bột (PR #1).
- Fill project meta cho `everon.site` (PR #2).
- Tạo `CNAME` = `everon.site`.

> **Ghi chú 2026-11-29:** PR #3 (record stack + CTA) đã bị đóng, KHÔNG merge — quyết định stack (build-time fetch + JSON tĩnh) và CTA (Zalo + hotline) hiện được phản ánh trong `README.md`, `MEMORY.md`, `data/site.json` thực tế trên `main`.

---

## Trạng thái vận hành (lần chốt gần nhất)

| Hạng mục | Giá trị |
|---|---|
| Catalog | 437 SP / 4.127 biến thể / 95 hết hàng / 12 danh mục |
| Sync | cron 3 giờ, chunk 60 SP, hàng đợi 735 URL, mở PR duyệt tay |
| Verification | `node scripts/check.mjs` — 840 PASS / 0 FAIL |
| Live | `https://everon.site` — GitHub Pages |

## Chưa giải quyết (theo MEMORY.md §4)

- Pipeline sync lỗi 4/10 run gần nhất; dữ liệu đứng từ 2026-11-26 — chờ run đầu theo cron mới của PR #36.
- 248/437 SP còn fallback ảnh về `everon.com`.
- 33 branch remote chưa dọn.
