# Long-term Memory

Memory dài hạn cho Bột trên dự án này. Mỗi entry khi có thay đổi cơ chế, sự cố hay bài học đều ghi vào đây. Đọc MEMORY.md trước mọi task lớn để không lặp lại lỗi cũ.

Cập nhật lần cuối: 2026-11-29 — đo đạc thực trạng sau 37 PR, sửa verification gate + đồng bộ tài liệu (branch `codex/hoan-thien-docs-check`).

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

### Remote / branch policy

- Remote: `https://github.com/diepxuan/everon.git`
- Branch chính: `main`; branch phụ `codex/<task-slug>`, dọn sau merge
- Mỗi task = 1 branch = 1 PR; squash-merge + delete-branch khi Sếp duyệt
- **Đã lệch chuẩn thực tế:** 33 branch remote còn sống (squash-merge không tạo ancestor nên `--merged` không nhận ra). Cần dọn bằng tay theo danh sách PR đã merge.

---

## 1. Nhật ký thay đổi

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

### Ưu tiên cao (P1)

- [x] **Pipeline sync đã sửa (29/11):** nguyên nhân là `export-site-data.mjs` chọn `src` chuẩn theo first-seen → lật khi sync từng danh mục, gây mismatch với manifest. Đã đổi sang chọn deterministic + `images.mjs` không ghi đè `src` của ảnh dùng chung. `validate.mjs` giờ 0 error.
- [ ] ~~**Pipeline sync đang lỗi:**~~ 4 failure + 3 cancelled trong 10 run gần nhất; `sync-state.last_run_at` đứng từ 2026-11-26T07:40Z (~3,3 ngày). PR #36 đã bỏ guard + đổi cron 3h (merge 03:16Z) nhưng **chưa có run nào chạy theo cron mới để kiểm chứng**. Tick kế tiếp 06:00Z (13:00 VN 29/11). Cần theo dõi; nếu vẫn fail → đọc log sửa tiếp.
- [x] **437/437 SP đã có ảnh local (29/11)** — `images.mjs` chạy 0 lỗi, tải 728 ảnh mới. Đồng thời sửa `app.js` dùng đường dẫn tuyệt đối `/assets/img/...` (trước đó trang chi tiết resolve sai → rơi về hotlink).
- [ ] **Hàng đợi 735 URL, 0 item có `last_crawl`** — vòng sync mới chưa đi được bước nào sau khi đổi cơ chế. Cần 1 run thành công đầu tiên để xác nhận.

### Ưu tiên trung (P2)

- [ ] **Dọn 33 branch remote** — squash-merge không xoá branch nguồn. Làm bằng tay theo danh sách PR đã merge (`gh pr list --state merged`), không dùng `git branch --merged`.
- [ ] **Dữ liệu lệch giữa `sync-state.json` (743 SP nguồn) và `categories.json` (650)** — chốt file nào là chuẩn trước lần sync tới, tránh safety gate hiểu sai.
- [ ] **Pháp lý scraping everon.com** — chưa có văn bản đồng ý của Everpia trong repo. Sếp tự chịu trách nhiệm; nên xin phép chính thức.
- [x] **Đã bỏ cache-bust `app.js`** (2026-11-29) và thêm check `check.mjs` chặn `app.js?v=` tái xuất hiện.

### Ưu tiên thấp (P3)

- [ ] **Tạo `memory/<ngày>.md`** — chưa có daily log nào; hiện dùng CHANGELOG + MEMORY làm nhật ký thay thế.
- [ ] **Trang Gọi showroom / Liên hệ riêng** — hiện hotline + showroom nằm trong index + `he-thong-cua-hang.html`; cân nhắc tách trang nếu cần SEO.
