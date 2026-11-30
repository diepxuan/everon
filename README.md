# everon.site

Site **giới thiệu** nhãn hàng **Everon** — chăn ga, gối, đệm, phụ kiện — tại thị trường Quảng Bình, Quảng Trị.

> **Đọc trước khi làm bất cứ gì:** [`TECHNICAL.md`](TECHNICAL.md) — tài liệu kỹ thuật đầy đủ (kiến trúc, kỹ thuật đã dùng, tính năng, bài học sự cố, việc còn treo).

## Mục tiêu

`everon.site` là kênh giới thiệu nhãn hàng Everon do **Công ty TNHH Điệp Xuân** — nhà phân phối Everon tại **Quảng Bình và Quảng Trị** — vận hành. Site mirror nội dung sản phẩm từ [everon.com](https://everon.com) (thuộc sở hữu **Công ty Cổ phần Everpia**).

Phạm vi là **giới thiệu**, không bán trực tiếp. CTA: **Zalo** (`0911825151`, `0363089565`) + hotline (`0363 089 565`), 2 showroom tại Đồng Hới.

## Quan hệ thương hiệu

| Bên | Vai trò |
|---|---|
| **Công ty Cổ phần Everpia** | Chủ sở hữu nhãn hiệu **Everon** |
| **Công ty TNHH Điệp Xuân** | Nhà phân phối Everon tại QB–QT — vận hành `everon.site` |
| **everon.com** | Site chính thức của nhãn hàng (thuộc Everpia) |
| **everon.site** | Site giới thiệu của nhà phân phối Điệp Xuân |

## Trạng thái hiện tại (2026-11-30, commit `762b21a`)

| Hạng mục | Giá trị |
|---|---|
| Site live | `https://everon.site` — GitHub Pages, source `main` / **`docs`** |
| Sản phẩm | **437** / 4.127 biến thể / 12 danh mục |
| Trang trong `docs/` | **460** (1 chủ + 12 danh mục + 437 chi tiết + 8 policy + 404 + san-pham.html) |
| Ảnh WebP tự lưu | **1.907** (~46 MB), 437/437 SP đủ ảnh local, 0 fallback |
| Verification gate | **2306 assertion** — 2306 PASS / 0 FAIL |
| Sync tự động | cron `0 */3 * * *`, chunk 60 SP, mở PR để duyệt |
| CI | `check.yml` (mọi PR) + `sync.yml` (cron) |

## Stack

| Lớp | Công nghệ |
|---|---|
| Markup | HTML5 thuần, `lang="vi"`, **không framework, không bundler** |
| Style | CSS3 + token (`--rust`, `--rust-light`, …) — `style.css?v=7` |
| Script | JS thuần (IIFE) — `app.js` render, `router.js` resolve route, `views.js` view động, `spa.js` điều hướng không reload |
| Build-time | Node.js (`scripts/build.mjs`) — **không phải runtime dependency** |
| Data | JSON tĩnh, 3 tầng: `catalog.json` (nhẹ) / `product/<sku>.json` / `products.json` (đầy đủ) |
| Hosting | GitHub Pages, custom domain `everon.site` (file `CNAME` trong `docs/`) |

## Cấu trúc

```
src/          NGUỒN — templates/, pages/, assets/ (logo+css+js), data/
docs/         OUTPUT — GitHub Pages phục vụ trực tiếp. KHÔNG sửa tay
scripts/      build.mjs, check.mjs, sync/ (pipeline cào everon.com)
```

Chi tiết từng file: [`TECHNICAL.md`](TECHNICAL.md) §3.

**Quy tắc quan trọng:**

- Ảnh sản phẩm sống ở `docs/assets/img/products/` (output), **không** ở `src/`.
- `build.mjs` **preserve** thư mục ảnh khi rebuild — xoá sẽ mất 1.907 ảnh.
- `docs/CNAME` phải tồn tại — Pages chỉ đọc CNAME trong thư mục publish.
- Sửa header/footer → `src/templates/layout.mjs` (1 chỗ → 460 trang).

## Phát triển local

```bash
node scripts/build.mjs              # src -> docs
node scripts/check.mjs              # verification gate, phải 0 FAIL
python3 -m http.server 8000 -d docs # preview http://localhost:8000
```

## Deploy

1. Sửa trong `src/`
2. `node scripts/build.mjs` (sinh lại `docs/`)
3. `node scripts/check.mjs` (phải exit 0)
4. Tạo branch `codex/<task>`, commit cả `src/` và `docs/`
5. Mở PR → Sếp duyệt → squash-merge + delete-branch

Pages tự build lại trong ~2 phút sau khi merge.

## Liên kết

- Repo: <https://github.com/diepxuan/everon>
- Site live: <https://everon.site>
- Site tham chiếu: <https://everon.com>
- **Tài liệu kỹ thuật:** [`TECHNICAL.md`](TECHNICAL.md)
- Nhật ký release: [`CHANGELOG.md`](CHANGELOG.md)
- Quy tắc vận hành: [`AGENTS.md`](AGENTS.md)
- Bộ nhớ dài hạn: [`MEMORY.md`](MEMORY.md)

## Bản quyền

Source code: MIT License — xem `LICENSE`.

Nội dung thương hiệu Everon (tên SP, hình ảnh, BST, giá) thuộc **Công ty Cổ phần Everpia**, hiển thị theo thỏa thuận phân phối với **Công ty TNHH Điệp Xuân**.
