# TÀI LIỆU KỸ THUẬT — everon.site

> Tài liệu này mô tả **toàn bộ kiến trúc, kỹ thuật và tính năng đã triển khai** để session sau (hoặc người mới) hiểu ngay, không cần đọc lại lịch sử commit.
>
> Cập nhật lần cuối: 2026-11-30 · Commit: `762b21a`

---

## 1. Dự án là gì

`everon.site` — kênh **giới thiệu** nhãn hàng Everon (chăn ga, gối, đệm, phụ kiện) tại Quảng Bình, Quảng Trị.

| Bên | Vai trò |
|---|---|
| **Công ty TNHH Điệp Xuân** | Nhà phân phối Everon tại QB–QT, vận hành site |
| **Công ty Cổ phần Everpia** | Chủ sở hữu nhãn hiệu Everon (`everon.com`) |

**Phạm vi:** giới thiệu, không bán trực tiếp. CTA = Zalo (`0911825151`, `0363089565`) + hotline (`0363 089 565`).

---

## 2. Số liệu thực tế (đo 2026-11-30)

| Hạng mục | Giá trị |
|---|---|
| Sản phẩm | **437** |
| Biến thể | **4.127** |
| Danh mục | **12** |
| Trang HTML trong `docs/` | **460** (1 chủ + 12 danh mục + 437 chi tiết + 8 policy + 404 + san-pham.html) |
| Ảnh WebP tự lưu | **1.907** (~46 MB) |
| `docs/` tổng | ~56 MB |
| Verification gate | **2306 assertion**, 2306 PASS / 0 FAIL |
| Sync pipeline | 2.769 dòng JS (6 script) |
| Sync vận hành | ⚠️ **hỏng** — 5 run cron liên tiếp fail, root cause ở §10.1 |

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
├── assets/js/router.js           resolve pathname → route
├── assets/js/views.js            view templates cho route động
├── assets/js/spa.js              SPA router không reload (223 dòng)
├── assets/img/                   CHỈ logo + favicon (KHÔNG chứa ảnh sản phẩm)
└── data/*.json                   catalog, categories, site, manifest, queue, ...

docs/                             OUTPUT — GitHub Pages phục vụ trực tiếp
├── index.html + 12/<slug>/ + 437/san-pham/<sku>/ + 8 policy + 404
├── assets/                       CSS, JS, logo + ẢNH SẢN PHẨM CRAWL
│   └── img/products/<sku>/*.webp   1.907 ảnh, do images.mjs ghi
├── data/                         catalog.json + product/<sku>.json + products.json
├── CNAME                         PHẢI có trong docs/ (xem §9.1)
├── sitemap.xml + robots.txt
└── KHÔNG sửa tay — sinh bởi scripts/build.mjs

scripts/
├── build.mjs                     src → docs (sinh 460 trang + catalog + sitemap)
├── check.mjs                     2306 assertion verification gate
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

**Khác biệt:** CSS dùng `?v=7` (bump tay), JS dùng content hash (tự động).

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

### 4.7 SEO

| Kỹ thuật | Trạng thái |
|---|---|
| `<link rel="canonical">` | 460 trang, URL tuyệt đối |
| `lastmod` trong sitemap | Lấy từ `sync-state.last_run_at` — **không phải ngày build** |
| `priority` trong sitemap | 1.0 chủ / 0.8 danh mục / 0.6 SP / 0.5–0.3 policy |
| `changefreq` | daily / weekly / monthly |
| `robots.txt` | allow + `Disallow: /404.html` |
| 404 | `noindex, follow` |
| URL sạch | `/san-pham/<sku>/`; URL cũ `?sku=` redirect client |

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

**2306 assertion**, chạy trên `docs/` (output thật). Con số này **tự kiểm**: gate có 1 assertion cuối đối chiếu số ghi trong tài liệu với số thực tế, nên tài liệu lệch là gate đỏ ngay.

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
| Tài liệu | `TECHNICAL.md` đủ 12 mục, ≥6 sự cố, ≥11 backlog; **số assertion khớp gate** |

**Chạy:** `node scripts/check.mjs` — phải exit 0 trước mọi commit.

**Giới hạn đã biết:** gate **không** kiểm `sync.yml` (workflow không chạy trên PR). Lỗi path `data/` vs `src/data/` ở §10.1 lọt qua CI xanh vì lý do này. Muốn chặn phải thêm bước lint workflow hoặc chạy `workflow_dispatch` định kỳ.

---

## 7. CI/CD

| Workflow | Trigger | Việc |
|---|---|---|
| `check.yml` | mọi push/PR | build + gate + verify output có thật |
| `sync.yml` | cron 3h + dispatch | cào → build → mở PR |

Pages source: **`main` / `docs`**, legacy build, custom domain `everon.site`.

---

## 8. Lịch sử triển khai (các mốc chính)

| Ngày | Mốc |
|---|---|
| 2026-10-01 | Bootstrap bộ 8 instruction file (PR #1-2) |
| 2026-11-22 | Dữ liệu 189 SP + giao diện đầu (PR #4-5) |
| 2026-11-26 | Full catalog 189 → **437 SP / 12 danh mục** (PR #28) |
| 2026-11-29 | Đo thực trạng, sửa gate 79 FAIL → 0 (PR #38) |
| 2026-11-29 | Bỏ cache-bust app.js + sửa doc lệch (PR #39) |
| 2026-11-29 | SPA Phase 1: router + views + 404 shell (PR #40) |
| 2026-11-29 | SPA Phase 2: URL sạch + canonical (PR #41) |
| 2026-11-29 | SPA Phase 3: prerender 437 SP (PR #42) |
| 2026-11-29 | Fix manifest mismatch chặn sync + ảnh đủ 437 (PR #43) |
| 2026-11-29 | Tách `src/` + `docs/` (PR #44) |
| 2026-11-29 | Fix CNAME mất domain (PR #45) |
| 2026-11-30 | 6 tính năng học từ dreamland (PR #46) |
| 2026-11-30 | Fix SPA đọc `__CATEGORY__` từ head (PR #47) |
| 2026-11-30 | Cache-bust JS content hash (PR #48) |
| 2026-11-30 | `TECHNICAL.md` + gate tự kiểm số liệu tài liệu (PR #49-50) |

---

## 9. Bài học từ sự cố thật

### 9.1 Mất custom domain khi đổi Pages source

**Triệu chứng:** `gh api .../pages` → `cname: null, status: errored`, URL thành `docs.diepxuan.com/everon`.

**Nguyên nhân:** Pages chỉ đọc `CNAME` **trong thư mục publish**. Chuyển source sang `/docs` → CNAME ở root bị bỏ qua.

**Sửa:** build chép `CNAME` → `docs/CNAME`. Thêm check gate.

### 9.2 Deploy xong mà live vẫn bản cũ

**Triệu chứng:** PR sửa `spa.js` đã merge, Pages báo `built`, nhưng test live vẫn hành vi cũ.

**Nguyên nhân:** `Cache-Control: max-age=14400` — Cloudflare giữ 4 giờ. Bản mới đã deploy (bypass cache thấy), chỉ bị cache che.

**Sửa:** content hash `?v=<sha1>`.

**Cách chẩn đoán nhanh:**
```bash
curl -s "https://everon.site/assets/js/spa.js" | grep <dấu-hiệu-code-mới>
curl -s "https://everon.site/assets/js/spa.js?nocache=$(date +%s)" | grep <dấu-hiệu>
```
Nếu URL có `?nocache` thấy code mới → chắc chắn là cache.

### 9.3 SPA render sai số sản phẩm

**Triệu chứng:** click `/goi/` → title đúng "Gối Everon — 14 mẫu" nhưng **181 card**.

**Nguyên nhân:** template đặt `window.__CATEGORY__` trong `<head>`, `spa.js` chỉ tìm trong `mainHTML` → không thấy → `initCategory` rơi về mặc định `bo-chan-ga`.

**Sửa:** `parsePage` lưu `globals` (toàn bộ HTML), `updateBody` đọc từ đó.

**Bài học:** test phải so **cả số lượng**, không chỉ title. Title đúng mà data sai là dấu hiệu.

### 9.4 Drawer mobile kẹt sau điều hướng SPA

**Triệu chứng:** mở drawer → click link → trang mới bị drawer che, không cuộn được (`body.overflow=hidden`).

**Nguyên nhân:** SPA chỉ hoán đổi `<main>`; `.site-header` và `body.style.overflow` nằm ngoài nên giữ trạng thái cũ. Thêm nữa: `spa.js` gọi `window.EveronAPI` nhưng `app.js` export `window.EveronUI` → hàm đóng drawer không chạy.

**Sửa:** `reboot()` gọi `ui.closeDrawerIfOpen()` **trước** `ui.reboot()`.

**Bài học:** khi port code giữa 2 project, phải đổi tên global cho khớp — lỗi im lặng, không throw.

### 9.5 Manifest mismatch chặn sync

**Triệu chứng:** 3 run sync fail liên tiếp ở `Validate + safety gate`, lỗi `manifest local_path khac media.src`.

**Nguyên nhân:** `export-site-data.mjs` chọn `src` chuẩn theo **first-seen** (thứ tự gộp). Chế độ hàng đợi chỉ sync 1 danh mục → thứ tự đổi → `src` chuẩn lật → manifest giữ `local_path` cũ.

**Sửa:** chọn deterministic (đường ngắn hơn → lexicographic). `images.mjs` không ghi đè `src` của ảnh dùng chung.

### 9.6 Ảnh tải về nhưng không hiển thị

**Triệu chứng:** 1.907 ảnh có trên đĩa, live vẫn hotlink `everon.com`.

**Nguyên nhân:** `data` lưu `src` tương đối (`assets/img/...`). Trang chi tiết ở độ sâu 2 (`san-pham/<sku>/`) → trình duyệt resolve thành `/san-pham/<sku>/assets/...` → 404 → fallback `everon.com`.

**Sửa:** `absAsset()` — luôn `/` prefix.

### 9.7 Tách `src/`+`docs/` nhưng quên workflow sync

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

### 9.8 Tài liệu tự ghi sai số liệu của chính gate

**Triệu chứng:** `TECHNICAL.md` và `README.md` ghi "262 check, 2282 PASS" trong khi gate thật in **2302 PASS**. Con số "262" không khớp bất cứ thứ gì đo được.

**Nguyên nhân:** PR thêm 20 check nhưng tài liệu chép số cũ; không có gì ràng buộc tài liệu với output thật của gate.

**Sửa:** gate có thêm 1 assertion **cuối cùng** tự đếm số assertion sắp in ra rồi đối chiếu chuỗi `"<N> assertion"` trong `TECHNICAL.md` + `README.md`. Tài liệu lệch → gate đỏ.

**Bài học:** tài liệu mô tả số liệu động thì phải có cơ chế kiểm tự động, nếu không nó sẽ lệch ngay lần thay đổi kế tiếp. Dùng **1 assertion gộp 2 file** (không tách 2) để tránh vòng lặp tự tham chiếu.

---

## 10. Việc còn treo / chưa làm

### 10.1 Cron sync: **đã kiểm chứng — và HỎNG**, root cause đã tìm ra

Không còn là "chưa ai xác nhận". Đã có **5 run cron liên tiếp thất bại**, lần mới nhất 2026-11-30T04:41Z:

| Run | Thời điểm | Kết quả | Fail ở bước |
|---|---|---|---|
| `46354894274` | 2026-11-30 04:41Z | failure (26s) | Chọn batch từ file hàng đợi |
| — | 2026-11-29 21:57Z | failure | (cùng lỗi) |
| `46273912305` | 2026-11-29 14:38Z | failure (38m30s) | Validate + safety gate |
| — | 2026-11-29 01:55Z | failure | guard (trước PR #36) |
| — | 2026-11-28 20:48Z | failure | (cùng lỗi) |

**Root cause (đo 2026-11-30): PR #44 tách `src/` + `docs/` nhưng KHÔNG cập nhật `sync.yml`.** Workflow còn **12 chỗ** trỏ `data/` ở gốc repo — thư mục này không còn tồn tại:

```
sync.yml:124   readFileSync('data/queue-batch.json')          ← chết tại đây
sync.yml:138   --urls-file "data/queue-urls-${CAT}.txt" --queue data/crawl-queue.json
sync.yml:147   readFileSync('data/queue-removed.json')
sync.yml:188   validate.mjs data/products.json --manifest data/image-manifest.json
sync.yml:199   if [ ! -f data/crawl-queue.json ]
sync.yml:202   base64 -w0 data/crawl-queue.json
sync.yml:203   contents/data/crawl-queue.json?ref=main
sync.yml:205   gh api .../contents/data/crawl-queue.json -X PUT
sync.yml:211   contents/data/crawl-queue.json?ref=main
sync.yml:216   diff.mjs ... > data/sync-diff.json
sync.yml:223   readFileSync('data/sync-diff.json')
sync.yml:228   readFileSync('data/queue-batch.json')
```

`queue.mjs` có `ROOT = <repo>/src` nên ghi đúng vào `src/data/queue-batch.json`, nhưng workflow bước sau lại đọc `data/queue-batch.json` → `JSON.parse` ném ENOENT → exit 1.

**Đã kiểm chứng local:** `node scripts/sync/queue.mjs select --batch-size 60` chạy OK, ghi `src/data/queue-batch.json` + `src/data/queue-urls-<cat>.txt`, **không** tạo `data/`.

**Chưa sửa** — cần PR riêng đổi 12 path trong `sync.yml` sang `src/data/`, và kiểm `gh api .../contents/` dùng `src/data/crawl-queue.json`. Sau khi sửa phải chạy `workflow_dispatch` xác nhận đi hết pipeline.

**Tiến bộ đã có:** `sync-state.last_run_at` = 2026-11-29T16:10Z (trước đứng 26/11). Run 14:38Z đã đi qua scrape → export → images, chỉ chết ở safety gate (2 lỗi manifest mismatch, đã sửa ở PR #43). Nhưng `crawl-queue` vẫn **735 URL / 0 crawled** — chưa item nào được đánh dấu, nên vòng queue chưa thực sự khởi động.

### 10.2 11 tính năng đối chiếu dreamland còn thiếu

Khảo sát `/data/dreamland` (516 SP) ngày 2026-11-30. **Lưu ý:** dreamland đang được build song song lúc khảo sát nên số trang dao động — đo được **669 file HTML** (657 trong `docs/` + 12 template trong `src/`), nhưng coi là xấp xỉ. Đã port 6 tính năng (PR #46). **Còn 11 mục sau, sẽ làm task sau:**

| # | Tính năng | Tác động | Công sức |
|---|---|---|---|
| 1 | **Open Graph + Twitter Card** — 11 trang dreamland có, everon **0** | Zalo/Facebook preview khi share link | Thấp |
| 2 | **JSON-LD structured data** — `WebSite`, `Organization`, `LocalBusiness`, `OpeningHoursSpecification`, `ContactPoint`, `Product`, `Offer`, `Brand`, `BreadcrumbList` | Rich snippet Google (giá, tồn kho, giờ mở cửa) | Trung bình |
| 3 | **`setDetailMeta` / `setCategoryMeta`** — cập nhật og/meta động khi SPA chuyển trang | Chia sẻ đúng từng trang | Thấp |
| 4 | **`relatedProducts`** — 4 SP liên quan cuối trang chi tiết | Tăng trang xem/phiên | Thấp |
| 5 | **Disabled variant UX** — nút biến thể không có tổ hợp thì `disabled` | Tránh khách chọn tổ hợp không bán | Thấp |
| 6 | **Trang `danh-muc` tổng** — liệt kê tất cả danh mục | Thêm URL SEO | Trung bình |
| 7 | **`loadShell`** — trang policy chỉ tải `site.json`+`categories.json`, không tải catalog 344 KB | Giảm 344 KB không cần | Rất thấp |
| 8 | **`setNavActive`** — menu highlight mục đang xem | UX rõ ràng | Rất thấp |
| 9 | **`childCategories` / `subtreeIds`** — danh mục cha–con | Hỗ trợ cấu trúc danh mục nhiều tầng | Trung bình |
| 10 | **`prerender.mjs` tách riêng với `--check`** — kiểm tra prerender lệch mà không build toàn bộ | Chẩn đoán nhanh | Thấp |
| 11 | **`CATEGORY_CARDS = 48`** — giới hạn thẻ trong HTML tĩnh danh mục | `/bo-chan-ga/` đang **172,7 KB** HTML | Thấp |

### 10.3 Đối chiếu dreamland: function còn thiếu trong `app.js`

```
absPageUrl, absProductUrl, bindNavMenu, categoryById, childCategories,
closeAllNavGroups, closeNavMenu, contactFabHTML, drawerHeader, findProduct,
hasVariantFor, hotlinePhone, isDrawerOpen, leafCategory, loadShell,
matchVariant, menuLabel, mountContactFab, otherValueOf, pathSegment,
priceText, productDescriptionText, productKey, productsInCategory,
relatedProducts, removeMeta, renderNavMenu, rootCategoryOf, setCategoryMeta,
setDetailMeta, setDrawer, setNavActive, setOpen, subtreeIds, swipeEnd,
swipeMove, swipeStart, upsertJsonLd, upsertLink, upsertMeta, variantAxes,
variantLabel
```

Phần lớn thuộc 11 mục §10.2. `swipeStart/Move/End` là cách dreamland tách logic vuốt drawer — everon làm inline trong `bindSwipe`, chức năng tương đương.

---

## 11. Cheat sheet lệnh

```bash
# build src -> docs
node scripts/build.mjs

# verification gate (phải 0 FAIL)
node scripts/check.mjs

# sync thủ công 1 batch
node scripts/sync/scrape-full.mjs --out data/products-<cat>.full.json
node scripts/sync/export-site-data.mjs --full data/products-<cat>.full.json
node scripts/sync/images.mjs
node scripts/sync/validate.mjs src/data/products.json --manifest src/data/image-manifest.json

# preview local
python3 -m http.server 8000 -d docs

# kiểm tra cache CDN
curl -s "https://everon.site/assets/js/spa.js?nocache=$(date +%s)" | grep <dấu-hiệu>

# trạng thái Pages
gh api repos/diepxuan/everon/pages --jq '{status,cname,source}'
```

---

## 12. Đọc thêm

| File | Nội dung |
|---|---|
| `README.md` | Tổng quan dự án, stack, deploy |
| `AGENTS.md` | Code scope, quy tắc biên tập, Git discipline |
| `MEMORY.md` | Quy tắc cố định, nhật ký, bài học, backlog |
| `CHANGELOG.md` | Nhật ký release theo ngày |
| `scripts/sync/README.md` | Chi tiết pipeline sync |
| `IDENTITY.md` / `USER.md` / `TOOLS.md` | Persona Bột, thông tin Sếp, phân quyền lệnh |
