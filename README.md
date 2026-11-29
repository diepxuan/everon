# everon.site

Site **giới thiệu** nhãn hàng **Everon** — chăn ga, gối, đệm, phụ kiện — tại thị trường Quảng Bình, Quảng Trị.

## Mục tiêu

`everon.site` là kênh giới thiệu nhãn hàng Everon do **Công ty TNHH Điệp Xuân** — nhà phân phối Everon tại **Quảng Bình và Quảng Trị** — vận hành. Site mirror nội dung sản phẩm từ [everon.com](https://everon.com) (thuộc sở hữu **Công ty Cổ phần Everpia**), giúp khách hàng trong khu vực tham khảo catalog đầy đủ.

Phạm vi hiện tại là **giới thiệu**, không phải bán hàng trực tiếp. CTA chính là **Zalo + hotline** (`0363 089 565`); khách đặt hàng qua Zalo hoặc ghé 2 showroom tại Đồng Hới.

Site là alias nội dung của [everon.com](https://everon.com): mirror thông tin sản phẩm (tên, mã SKU, giá, mô tả, danh mục, bộ sưu tập) và hiển thị nguyên bản. Mọi thay đổi về sản phẩm, giá, chính sách phải đối chiếu với `everon.com` làm nguồn sự thật.

## Quan hệ thương hiệu

| Bên | Vai trò |
|---|---|
| **Công ty Cổ phần Everpia** | Chủ sở hữu nhãn hiệu **Everon** (theo công bố trên `everon.com`) |
| **Công ty TNHH Điệp Xuân** | Nhà phân phối nhãn hiệu Everon tại Quảng Bình, Quảng Trị — đơn vị vận hành `everon.site` |
| **everon.com** | Site chính thức của nhãn hàng Everon (thuộc Everpia) |
| **everon.site** | Site giới thiệu của nhà phân phối Điệp Xuân |

## Trạng thái hiện tại (cập nhật 2026-11-29)

| Hạng mục | Trạng thái |
|---|---|
| Site live | `https://everon.site` (HTTP 200) — GitHub Pages, build từ `main` |
| Bộ instruction agent Bột (SOUL/USER/IDENTITY/TOOLS/AGENTS/MEMORY/HEARTBEAT/CLAUDE) | đã có |
| Giao diện | 22 trang HTML: 1 trang chủ, 12 trang danh mục, 1 trang chi tiết sản phẩm, 8 trang chính sách/hướng dẫn (gồm hệ thống cửa hàng) |
| Catalog | **437 sản phẩm** / 4.127 biến thể / 95 hết hàng / 12 danh mục — khớp nguồn 650/650 lượt gán |
| Ảnh | 1.182 file WebP tự lưu (~29 MB); 189/437 SP đủ ảnh local, 248 SP còn fallback về `everon.com` |
| Đồng bộ tự động | GitHub Action `sync.yml`, cron mỗi 3 giờ, hàng đợi 60 SP/chunk, mở PR để Sếp duyệt, safety gate chặn mất catalog >10% hoặc giá = 0 |
| Verification | `node scripts/check.mjs` — 840 PASS / 0 FAIL |
| `CHANGELOG.md` / `memory/` | có (tạo lần này) |

## Stack kỹ thuật

| Lớp | Công nghệ |
|---|---|
| Markup | HTML5 thuần, `lang="vi"`, không framework |
| Style | CSS3 thuần + token (`--rust`, `--rust-light`, …) trong `assets/css/style.css?v=7` |
| Script client | **Thuần JS** `src/assets/js/app.js` (không cache-bust) — `fetch()` JSON tĩnh, render DOM, fallback ảnh 2 cấp |
| Router SPA | `assets/js/router.js` — resolve pathname → route (home/category/detail/page/notfound), không framework |
| URL sản phẩm | Dạng sạch `/san-pham/<sku>/` (Phase 2); URL cũ `san-pham.html?sku=` redirect sang URL sạch |
| SEO | `<link rel="canonical">` trên 22 trang tĩnh + canonical động theo route SPA; 404 có `noindex, follow` |
| Build | `scripts/build.mjs` — src/ → docs/ (12 danh mục + 437 SP + 8 policy + sitemap + robots) |
| Hosting | GitHub Pages phục vụ thư mục `/docs` (Pages legacy chỉ cho chọn root hoặc /docs) |
| View templates | `assets/js/views.js` — sinh markup cho route động, tái dùng `initCategory`/`initDetail` |
| Shell SPA | `404.html` — GitHub Pages fallback, nạp router + views + app.js |
| Data tĩnh | `data/products.json` (437 SP), `categories.json`, `site.json`, `sku-pins.json`, `sync-state.json`, `image-manifest.json`, `crawl-queue.json` |
| Build-time fetch | `scripts/sync/*.mjs` (Node.js) — scrape theo `lastmod` sitemap, tải ảnh WebP qua ffmpeg, validate, diff |
| Scheduler | GitHub Action `.github/workflows/sync.yml` — cron `0 */3 * * *` (mỗi 3 giờ), chunk 60 SP |
| Logo | `assets/img/logo-diep-xuan.svg` (tự host, không hotlink) |

**Tại sao không fetch trực tiếp từ client JS?**

`everon.com` không có header `Access-Control-Allow-Origin` (CORS chặn), CSP `frame-ancestors 'self'` (chặn iframe), không có public JSON API. Vì vậy dùng **build-time fetch**: script server-side scrape `everon.com`, ghi JSON tĩnh vào repo, client JS chỉ đọc JSON local.

**Lưu ý pháp lý:** build-time fetch vẫn là scraping `everon.com`. Sếp tự chịu trách nhiệm hoặc cần thoả thuận với Everpia.

## Cấu trúc repo

**Nguồn (`src/`):**

```
src/templates/layout.mjs      head + header + footer dùng chung (sửa 1 chỗ)
src/pages/*.mjs               nội dung từng trang + meta
src/assets/css|js|img         CSS, JS, logo (KHÔNG chứa ảnh sản phẩm)
src/data/*.json               products, categories, site, manifest, ...
```

**Output (`docs/` — GitHub Pages phục vụ trực tiếp, KHÔNG sửa tay):**

```
docs/index.html               trang chủ
san-pham.html                 trang chi tiết sản phẩm (render bằng app.js)
<slug>/index.html             12 trang danh mục (bo-chan-ga, vo-goi, tre-em, …)
chinh-sach-*.html             4 trang chính sách
dieu-khoan / huong-dan / faq / he-thong-cua-hang.html
assets/css/style.css          token + toàn bộ style (v=7)
docs/assets/js/app.js         render trang chủ/danh mục/chi tiết
assets/js/router.js           router pathname -> route (Phase 1 SPA)
assets/js/views.js            view templates cho route động (Phase 1 SPA)
404.html                      shell SPA + fallback GitHub Pages
assets/img/                   logo, favicon, 1.182 ảnh WebP sản phẩm
data/                         products.json + 6 file trạng thái sync
scripts/check.mjs             verification gate (840 kiểm tra)
scripts/sync/                 pipeline đồng bộ (scrape/export/images/validate/diff)
.github/workflows/sync.yml    cron đồng bộ + mở PR
```

## Phát triển local

```bash
git clone https://github.com/diepxuan/everon.git
cd everon
python3 -m http.server 8000
# Mở http://localhost:8000
node scripts/check.mjs   # verification gate — phải 0 FAIL trước khi commit
```

Lệnh trên thuộc nhóm read-only/preview trong `TOOLS.md`, không cần xin phép.

## Deploy

Hosting: GitHub Pages, build từ `main`, custom domain `everon.site` (file `CNAME`). Mỗi task đi theo quy trình:

1. Tạo branch `codex/<task-slug>` từ `main`.
2. Commit + push branch.
3. Mở PR vào `main`.
4. Sếp duyệt → squash-merge `--delete-branch`.
5. Sync catalog: Action tự mở PR riêng, Sếp duyệt thủ công (không tự merge).

Chi tiết xem `AGENTS.md` §3 và `scripts/sync/README.md`.

## Liên kết

- Repo: <https://github.com/diepxuan/everon>
- Site live: <https://everon.site>
- Site tham chiếu: <https://everon.com>
- Bộ instruction agent: `SOUL.md`, `AGENTS.md`, `MEMORY.md`
- Nhật ký release: `CHANGELOG.md`

## Bản quyền

Source code phát hành theo MIT License — xem `LICENSE`.

Nội dung thương hiệu Everon (tên sản phẩm, hình ảnh, bộ sưu tập, giá) thuộc quyền sở hữu của **Công ty Cổ phần Everpia** và hiển thị trên `everon.site` theo thỏa thuận phân phối với **Công ty TNHH Điệp Xuân** — nhà phân phối tại Quảng Bình, Quảng Trị.
