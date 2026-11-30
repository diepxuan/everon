# Long-term Memory

Memory dài hạn cho Bột trên dự án này. Mỗi entry khi có thay đổi cơ chế, sự cố hay bài học đều ghi vào đây. Đọc MEMORY.md trước mọi task lớn để không lặp lại lỗi cũ.

Cập nhật lần cuối: 2026-11-30 — gộp tài liệu kỹ thuật vào `README.md` (bỏ `TECHNICAL.md` vì trùng lặp) + ghi backlog 11 mục đối chiếu dreamland.

---

## 0. Quy tắc cố định (không theo task, theo SOUL.md/AGENTS.md/TOOLS.md)

### Dự án

| Thuộc tính | Giá trị | Nguồn |
|---|---|---|
| Tên dự án | `everon.site` — **đã live** (HTTP 200) | Kiểm chứng curl 2026-11-29 |
| Đơn vị vận hành site | Công ty TNHH Điệp Xuân | Sếp |
| Vai trò Điệp Xuân | **Nhà phân phối** nhãn hiệu Everon tại **Quảng Bình, Quảng Trị** | Sếp (refine 2026-10-01) |
| Chủ sở hữu nhãn hiệu Everon | Công ty Cổ phần Everpia | Công bố trên `everon.com` |
| Mục tiêu site | **Giới thiệu** nhãn hàng Everon đến khách hàng tại thị trường Quảng Bình, Quảng Trị | Sếp |
| CTA | Zalo (2 số: `0911825151`, `0363089565`) + hotline `0363 089 565`; 2 showroom Đồng Hới | `data/site.json` |
| Brand thành lập | 1999 | `everon.com` |
| Ngôn ngữ hiển thị | Tiếng Việt (`lang="vi"`) | Persona + SOUL.md §3 |

### Ràng buộc kỹ thuật (đã chốt và triển khai)

- **Client JS KHÔNG gọi trực tiếp `everon.com`** — CORS chặn (không `Access-Control-Allow-Origin`), CSP `frame-ancestors 'self'` chặn iframe, không có public JSON API. Dùng **build-time fetch**: script Node.js scrape → JSON tĩnh vào repo → client JS đọc local.
- **Quy mô hiện tại:** 437 SP / 4.127 biến thể / 95 hết hàng / 12 danh mục / 22 trang HTML / 1.182 ảnh WebP (~29 MB).
- **Ảnh 2 cấp fallback:** local `assets/img/products/<sku>/*.webp` → `source_url` trên `everon.com` → ẩn. 189/437 SP đủ ảnh local; 248 SP còn dùng fallback.
- **Sync tự động:** GitHub Action `sync.yml`, cron `0 */3 * * *`, chunk 60 SP từ `data/crawl-queue.json` (735 URL), mở PR để Sếp duyệt, safety gate chặn mất catalog >10% hoặc giá = 0.
- **Verification gate bắt buộc trước commit:** `node scripts/check.mjs` phải 0 FAIL.
- **Cache-bust:** chỉ áp dụng cho CSS (`style.css?v=7`, tăng version khi đổi CSS trên mọi trang). **`app.js` KHÔNG dùng cache-bust** — luôn là đường dẫn trần `assets/js/app.js` (Sếp chốt 2026-11-29).
- **Số liệu sản phẩm lấy từ `everon.com`** là nguồn sự thật. Không tự sửa, không bịa.
- **Phạm vi site là "giới thiệu"** — không đặt hàng/thanh toán trên site.
- **Hosting:** GitHub Pages, build từ `main` (root), custom domain `everon.site` (file `CNAME` có trên `main`).

### Tài liệu bắt buộc đọc

| File | Vai trò |
|---|---|
| `README.md` | **Nguồn duy nhất về kỹ thuật** — kiến trúc, kỹ thuật, tính năng, sự cố, việc còn treo. Đọc trước khi sửa code |
| `AGENTS.md` | **Quy tắc** — code scope, quy tắc biên tập, Git discipline, task cycle |
| `CHANGELOG.md` | **Lịch sử** — nhật ký release theo ngày |
| `MEMORY.md` | **Bộ nhớ dài hạn** — quy tắc cố định, backlog, bài học tích luỹ |
| `scripts/sync/README.md` | Chi tiết pipeline sync |

**Quy tắc:** hoàn thành việc nào trong `README.md` §9 (việc còn treo) → cập nhật lại chính README (đánh dấu xong / xoá khỏi danh sách). **KHÔNG tạo file tài liệu kỹ thuật riêng** — `TECHNICAL.md` đã bỏ 30/11 vì trùng lặp với README.

### Remote / branch policy

- Remote: `https://github.com/diepxuan/everon.git`
- Branch chính: `main`; branch phụ `codex/<task-slug>`, dọn sau merge
- Mỗi task = 1 branch = 1 PR; squash-merge + delete-branch khi Sếp duyệt
- **Đã lệch chuẩn thực tế:** 33 branch remote còn sống (squash-merge không tạo ancestor nên `--merged` không nhận ra). Cần dọn bằng tay theo danh sách PR đã merge.

---

## 1. Nhật ký thay đổi

### 2026-11-30 — Gộp tài liệu kỹ thuật vào README (bỏ TECHNICAL.md) + ghi backlog 11 mục

- Sếp yêu cầu: cập nhật tài liệu dự án đầy đủ để session sau hiểu toàn bộ đã làm gì.
- Viết `TECHNICAL.md` (~450 dòng, 12 mục), rồi **Sếp chỉ ra trùng lặp ~80% với `README.md`** → quyết định **bỏ file riêng, gộp hết vào README**.
- **Phân vai tài liệu chốt lại — không có nguồn trùng lặp:** `README.md` = nguồn duy nhất về kỹ thuật; `AGENTS.md` = quy tắc; `CHANGELOG.md` = lịch sử; `MEMORY.md` = bộ nhớ dài hạn.
- Lịch sử triển khai (14 mốc) **bỏ khỏi README** vì `CHANGELOG.md` đã là nguồn duy nhất cho việc đó.
- `README.md` 94 → 522 dòng, 11 mục; `AGENTS.md` bỏ TECHNICAL khỏi boot sequence + thêm bảng phân vai + quy định không tạo file technical riêng.
- Gate: đổi check cũ (đòi có `TECHNICAL.md`) thành check **chống tái tạo** + check README đủ 11 mục / ≥9 sự cố / ≥11 backlog.
- **11 mục trong README §9.2** là backlog đối chiếu dreamland — Sếp chốt làm ở task sau.

### 2026-11-29 — Đo đạc thực trạng + sửa verification gate + đồng bộ tài liệu (PR này)

- Báo cáo tiến độ theo yêu cầu Sếp: đo đạc toàn bộ repo + site live.
- **Phát hiện `scripts/check.mjs` lệch chuẩn:** script đòi logo `.png` + CSS `?v=6`, thực tế PR #34 đã đổi sang `.svg`, PR #37 đã lên `?v=7` → 79 FAIL oan (site không hỏng, script lỗi thời).
- Sửa `check.mjs`: expect `logo-diep-xuan.svg` + `style.css?v=7` → **840 PASS / 0 FAIL, exit 0**.
- Đồng bộ tài liệu: `README.md` (bỏ "bootstrap", ghi đúng 437 SP / 22 trang / stack đã chốt), `MEMORY.md` (entry này), `AGENTS.md` §1 (Code Scope đầy đủ), tạo `CHANGELOG.md`, sửa `scripts/sync/README.md` (437 SP, cron 3h).
- **Chưa sửa** (nằm ngoài scope docs+check): pipeline sync lỗi, 248 SP thiếu ảnh local, dọn 33 branch.

### 2026-11-22 → 2026-11-29 — Giai đoạn build + sync (35 PR, tổng kết từ lịch sử git)

*(Bút đệ: các PR này xảy ra ngoài session gốc của em; nội dung tổng hợp từ lịch sử commit + branch name. Cần Sếp kiểm tra lại nếu thiếu sót.)*

- **22/11:** PR #4 (dữ liệu 189 SP Bộ chăn ga) + #5 (giao diện trang chủ/danh mục/chi tiết) — site đi từ 0 lên có UI thật.
- **23/11:** loạt PR: 2 showroom, trang tin tưởng, fix-scrape-root, giá gốc + thư viện ảnh, logo/favicon, xóa dòng Zalo note.
- **24/11:** biến thể hết hàng, sửa chữ showroom/Zalo.
- **25/11:** style mobile (ảnh vuông, CTA dọc), sửa scraper combo (72 biến thể), xóa thống kê trang chủ, sync catalog #19.
- **26/11:** menu header Sản phẩm, menu mobile drawer, sync #24, style theo diepxuan.com + 8 trang chính sách (#25), xóa nút xem bộ chăn ga, logo header DreamLand (#27), **full catalog 189 → 437 SP / 12 danh mục (#28)**, footer 2 dòng (#30), dọn header/footer/panel (#31).
- **27/11:** sửa lỗi ảnh dùng chung làm gãy sync (#32), chất liệu N/A (#33), logo + favicon MetallicBrown SVG (#34).
- **28/11:** sync chia nhỏ theo hàng đợi 60 SP/chunk (#35).
- **29/11:** bỏ guard cron + đổi cron 3h (#36), style mobile lăn trang chi tiết/hero/FAB (#37).

### 2026-10-01 — Bootstrap + meta + PR #1-2

- Khởi tạo bộ 8 file instruction (PR #1 → `564e0ca`).
- Lấp project meta cho `everon.site` (PR #2 → `f74ccc1`).
- Refine quan hệ pháp nhân + khu vực phân phối (Điệp Xuân = nhà phân phối tại Quảng Bình, Quảng Trị).
- **PR #3 (record stack + CTA) đã bị CLOSED, KHÔNG merge** — nội dung stack chưa bao giờ vào `main`, dù site đã triển khai theo hướng đó.

### Merge PR #1 — bootstrap instruction files (2026-10-01)

- Squash commit: `564e0ca chore: bootstrap agent instruction files (#1)`.

### Khởi tạo bộ 8 file instruction

- Sếp yêu cầu dựa trên cấu trúc `warmdream`.
- 8 file: SOUL.md, USER.md, IDENTITY.md, TOOLS.md, AGENTS.md, MEMORY.md, HEARTBEAT.md, CLAUDE.md.

---

## 2. Tasks done

- 2026-10-01: PR #1 bootstrap instruction (merged `564e0ca`).
- 2026-10-01: PR #2 fill project meta (merged `f74ccc1`).
- 2026-10-01: PR #3 record stack + CTA — **CLOSED, KHÔNG merge** (nội dung đã bị bỏ).
- 2026-11-22 → 2026-11-29: 35 PR build UI + catalog + sync (xem §1).
- 2026-11-29: Sửa `check.mjs` (79 FAIL → 0 FAIL, 840 PASS).
- 2026-11-29: Đồng bộ README/MEMORY/AGENTS/CHANGELOG/sync-README theo trạng thái thật (PR này).

---

## 3. Bài học rút ra

- **Luôn đối chiếu nguồn sự thật trước khi ghi thông tin thương hiệu.** `everon.com` công bố Everpia là chủ sở hữu, không phải "Điệp Xuân" như Sếp nói ban đầu.
- **Mục tiêu site có thể refine sau vài turn.** "Bán" → "giới thiệu" — phải cập nhật đồng bộ, không giữ nguyên bản đầu.
- **Client JS không thể load trực tiếp everon.com vì CORS.** Luôn test CORS / CSP / API public trước khi chốt stack client-side fetch.
- **Sếp có thể push thẳng lên `main` song song với em.** Commit `13360ab Create CNAME` xuất hiện ngoài PR. Luôn `git fetch origin` trước khi tạo branch.
- **PR có thể bị CLOSED thay vì MERGED và content không vào `main`** (PR #3) — đừng giả định branch cũ đã phản ánh quyết định; kiểm tra `main` thật.
- **Squash-merge làm branch merge không nhận ra qua `git branch --merged`** — dọn branch phải dựa vào danh sách PR, không dựa vào `--merged`.
- **Verification gate phải cập nhật theo UI.** Đổi logo (`.png`→`.svg`) hay bump cache-bust (`?v=6`→`?v=7`) mà không sửa `check.mjs` → gate đỏ oan, mất tín hiệu cảnh báo thật.
- **Tài liệu lag nhiều turn sẽ vô dụng.** MEMORY.md đứng từ 01/10 trong khi repo đi 37 PR — làm báo cáo phải đo lại từ đầu thay vì đọc memory.

---

## 4. Backlog / Open questions

> Danh sách đầy đủ + giải thích kỹ thuật: **`README.md` §9**. Dưới đây là bản tóm tắt để tra nhanh.

### 4.1. 11 tính năng đối chiếu dreamland — CHƯA LÀM (task sau)

Khảo sát `/data/dreamland` ngày 2026-11-30 (516 SP). Dreamland đang được build song song nên số trang **dao động** — đo được ~669 file HTML (657 `docs/` + 12 template `src/`), coi là xấp xỉ. Đã port 6 tính năng ở PR #46. **Còn 11 mục:**

| # | Tính năng | Tác động | Công sức |
|---|---|---|---|
| 1 | **Open Graph + Twitter Card** — dreamland 11 trang, everon **0** | Preview khi share Zalo/Facebook | Thấp |
| 2 | **JSON-LD structured data** — `WebSite`, `Organization`, `LocalBusiness`, `OpeningHoursSpecification`, `ContactPoint`, `Product`, `Offer`, `Brand`, `BreadcrumbList` | Rich snippet Google | Trung bình |
| 3 | **`setDetailMeta` / `setCategoryMeta`** — og/meta động khi SPA chuyển trang | Share đúng từng trang | Thấp |
| 4 | **`relatedProducts`** — 4 SP liên quan cuối trang chi tiết | Tăng trang xem/phiên | Thấp |
| 5 | **Disabled variant UX** — nút biến thể không có tổ hợp thì `disabled` | Tránh chọn tổ hợp không bán | Thấp |
| 6 | **Trang `danh-muc` tổng** | Thêm URL SEO | Trung bình |
| 7 | **`loadShell`** — trang policy không tải catalog 344 KB | Giảm payload không cần | Rất thấp |
| 8 | **`setNavActive`** — menu highlight mục đang xem | UX | Rất thấp |
| 9 | **`childCategories` / `subtreeIds`** — danh mục cha–con | Danh mục nhiều tầng | Trung bình |
| 10 | **`prerender.mjs` tách riêng + `--check`** | Chẩn đoán nhanh | Thấp |
| 11 | **`CATEGORY_CARDS = 48`** — giới hạn thẻ trong HTML tĩnh | `/bo-chan-ga/` đang **172,7 KB** | Thấp |

**Đề xuất thứ tự:** làm 1 + 2 + 3 (SEO, tác động cao nhất) → 4 + 5 + 7 + 8 (UX/payload, đều nhỏ) → 6 + 9 + 10 + 11.

### 4.2. Vấn đề vận hành còn treo (P1)

- [ ] **Cron sync ĐÃ kiểm chứng — và HỎNG (P0).** 5 run cron liên tiếp `failure`, mới nhất 2026-11-30T04:41Z (chết sau 26 giây ở "Chọn batch"). **Root cause đã tìm ra:** PR #44 tách `src/`+`docs/` nhưng `sync.yml` còn **12 path** trỏ `data/` gốc repo (không còn tồn tại) — `queue.mjs` ghi `src/data/queue-batch.json`, workflow đọc `data/queue-batch.json` → ENOENT → exit 1. Danh sách path ở `README.md` §9.1. **Chưa sửa** — cần PR riêng đổi 12 path sang `src/data/` rồi `workflow_dispatch` xác nhận. Lưu ý: `check.yml` sạch nên CI PR vẫn xanh — gate KHÔNG kiểm `sync.yml`.
- [ ] **Hàng đợi 735 URL, 0 item có `last_crawl`** — vòng sync mới chưa đi bước nào. `sync-state.last_run_at` đã tiến tới 2026-11-29T16:10Z (trước đứng 26/11) nhưng queue chưa được đánh dấu item nào.

### 4.3. Vấn đề kỹ thuật (P2)

- [ ] **Dọn 33+ branch remote** — squash-merge không xoá branch nguồn; `git branch --merged` không nhận ra, phải dọn theo `gh pr list --state merged`.
- [ ] **Dữ liệu lệch:** `sync-state.json` ghi 743 SP nguồn, `categories.json` ghi 650. Chốt file nào chuẩn trước lần sync tới.
- [ ] **Pháp lý scraping everon.com** — chưa có văn bản đồng ý của Everpia trong repo. Sếp tự chịu trách nhiệm.
- [ ] **Assets nhân đôi:** `docs/` chứa cả ảnh + HTML sinh ra; repo 56 MB. Có thể build ở CI và chỉ commit `docs/`, nhưng khi đó sửa gì cũng phải build trước (dễ quên).

### 4.4. Ưu tiên thấp (P3)

- [ ] **`memory/<ngày>.md`** — chưa có daily log; dùng CHANGELOG + MEMORY thay thế.
- [ ] **Trang Liên hệ riêng** — hiện hotline + showroom nằm trong index + `he-thong-cua-hang.html`.

### 4.5. Đã xong

- [x] Pipeline sync mismatch (29/11) — `export-site-data.mjs` chọn src deterministic; `images.mjs` không ghi đè src ảnh dùng chung.
- [x] 437/437 SP có ảnh local (29/11) — `images.mjs` 728 ảnh, 0 lỗi; `absAsset()` đường dẫn tuyệt đối.
- [x] Bỏ cache-bust `app.js` (29/11) → sau đó chuyển sang **content hash cho mọi JS** (30/11, PR #48).
- [x] 6 tính năng dreamland: SPA router, catalog split, keep-products, zero-price, sitemap priority, CI check (30/11, PR #46).
- [x] Fix CNAME mất domain (29/11, PR #45).
- [x] Fix SPA render sai số SP (30/11, PR #47).
- [x] Gộp tài liệu kỹ thuật vào `README.md`, bỏ `TECHNICAL.md` trùng lặp (30/11).
