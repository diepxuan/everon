# Long-term Memory

> Chuẩn hoá 2026-12-17: runtime hiện tại DSH; workspace `/data/everon/`; Git: task/heartbeat tự tạo PR, chỉ commit + push lên PR mới hoặc PR đang mở liên quan, không push `main`, không tự merge/close. Ghi chú lịch sử giữ nguyên bối cảnh.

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

> **Đo lại trên `main` @ `a6baf82` (2026-12-01).** Danh sách này **thay thế** bản cũ đã lỗi thời (bản cũ còn ghi 11 mục dreamland "chưa làm" — thực tế đã xong 11/11 ở PR #54–#58).

### 4.0. Bối cảnh: SPA đã hoàn thiện phần lõi

Kiểm chứng 2026-12-01 bằng headless Chromium trên `everon.site` (không dựa tài liệu):

| Hạng mục | Kết quả |
|---|---|
| Điều hướng không reload | `window.__MARK__` giữ nguyên qua nhiều lần chuyển trang |
| Số card theo route | `/goi/` 14 · `/ruot/` 22 · `/dem/` 13 · `/phu-kien/` 32 |
| Back / Forward | back → `/` · forward → `/goi/` 14 card |
| Prefetch hover | hover `/dem/` → request bắn ngay |
| OG động khi SPA nav | `og:title` đổi đúng theo route, canonical đúng |
| JSON-LD | trang chủ 3 thẻ · chi tiết 4 thẻ |
| `relatedProducts` | 2 SP liên quan (chi tiết) |
| Disabled variant | 17 `.opt`, **5 disabled** thật |
| Policy payload | **chỉ** `site.json` + `categories.json` (không tải catalog 344 KB) |
| `/bo-chan-ga/` | **48 card / 55 KB** (không phải 181 card / 166 KB) |
| `/danh-muc.html` | **200**, 12 danh mục, có trong sitemap |
| Lỗi console | **0 exception, 0 error** |

**Kết luận: 11/11 mục dreamland ĐÃ XONG.** Không làm lại.

---

### 4.1. P1 — Cần làm trước (đo được, ảnh hưởng thật)

#### [ ] P1-1. `san-pham.html` canonical trỏ URL 404

**Bằng chứng:**
```
canonical trên https://everon.site/san-pham.html  →  https://everon.site/san-pham/
HTTP status của https://everon.site/san-pham/     →  404
```

**Vì sao quan trọng:** `san-pham.html` là trang legacy vẫn trả 200 và render đúng. Canonical trỏ vào hư không khiến Google bỏ chính trang đó khỏi index mà không thay thế bằng gì.

**Đã có gì:** file **không** nằm trong sitemap (tốt, 0 hit) — nên tác động chỉ ở mức canonical nội tại.

**Hướng sửa (chọn 1):**
- **A (đơn giản nhất, 1 dòng):** canonical trỏ về chính nó → `https://everon.site/san-pham.html`. Sửa ở `scripts/build.mjs` khối "7. san-pham.html cũ" (~dòng 478-481).
- **B (đúng hơn về SEO):** sinh thật `docs/san-pham/index.html` làm trang landing liệt kê "chọn sản phẩm", rồi canonical mới trỏ `/san-pham/`.
- **C (triệt để):** bỏ hẳn trang legacy, nhưng **phải giữ redirect client** cho link cũ đã share (xem `maybeRedirectLegacy()` trong `app.js`).

**File đụng:** `scripts/build.mjs`, `src/pages/san-pham.mjs`. **Verify:** `curl -s https://everon.site/san-pham.html | grep canonical` + `curl -o /dev/null -w "%{http_code}" <canonical-target>` phải cùng tồn tại.

#### [ ] P1-2. `sync-state.last_run_at` không bao giờ tiến → sitemap `lastmod` kẹt ở 2026-11-29

**Triệu chứng đo được (2026-12-01):**
```
src/data/sync-state.json   last_run_at = 2026-11-29T16:10:10.222Z   (đứng từ 29/11)
docs/data/sync-state.json  last_run_at = 2026-11-29T16:10:10.222Z   (bản output, cũng đứng)
docs/sitemap.xml           cả 459 URL đều <lastmod>2026-11-29</lastmod>
Sync run gần nhất          2026-11-30T17:32:40Z  success   ← đã chạy thành công
Hôm nay                    2026-12-01
```

**Chuỗi nhân quả đầy đủ (đọc code, không suy đoán):**

1. `scripts/build.mjs` dòng **493-499** sinh `lastmod` cho sitemap:
   ```js
   let siteLastmod = "2026-11-29";                       // ← mốc fallback HARDCODE
   try {
     const st = JSON.parse(read("data/sync-state.json")); // read() resolve từ SRC = <repo>/src
     if (st.last_run_at) siteLastmod = String(st.last_run_at).slice(0, 10);
   } catch { /* chưa có sync-state: dùng mốc mặc định */ }
   ```
   `read()` định nghĩa ở dòng **34**: `const read = (p) => readFileSync(join(SRC, p), "utf8")` với `SRC = <repo>/src` (dòng 29). Nên `read("data/sync-state.json")` trỏ đúng `src/data/sync-state.json` — **path không sai**.

2. `.github/workflows/sync.yml` dòng **276-279**, trong step "Dọn file trung gian", **cố ý khôi phục** `sync-state.json` về bản trên git trước khi tạo PR:
   ```yaml
   # sync-state.json không đưa vào PR chunk (mỗi job đều ghi lại
   # last_run_at/totals -> 2 PR sẽ conflict nhau khi merge).
   # Tiến độ vòng crawl giờ nằm ở data/crawl-queue.json (commit thẳng main).
   git checkout -- src/data/sync-state.json 2>/dev/null || true
   ```
   **Lý do hợp lý:** 2 PR chunk mở song song sẽ ghi `last_run_at` khác nhau → conflict khi merge. Nên chọn loại file này khỏi PR.

3. Vì (2), `src/data/sync-state.json` **không bao giờ được commit lại** kể từ `c26c4cd` (PR #44, 2026-11-29T23:46 +07). Mọi run sync sau đó đều ghi `last_run_at` mới vào working copy, rồi bị `git checkout --` xoá trước khi commit.

4. Vì (3) và (1), `siteLastmod` luôn đọc ra `2026-11-29` → **mọi URL trong sitemap vĩnh viễn `lastmod=2026-11-29`**, bất kể sync chạy thành công bao nhiêu lần.

**Đã kiểm chứng bằng lịch sử git (không phải giả thuyết):**
```
docs/sitemap.xml @ ffe0edf (#56, PR sync)   <lastmod>2026-11-30   ← sync PR tự build, đọc được 30
docs/sitemap.xml @ 1ae11f3 (#54, feat SEO)  <lastmod>2026-11-29   ← PR không-sync build đè, quay lại 29
docs/sitemap.xml @ 4e1d02e (#57, feat)      <lastmod>2026-11-29   ← tiếp tục 29
```
Giải thích: PR sync (#56) chạy `build.mjs` **ngay sau** khi exporter ghi `sync-state` mới (trước bước dọn), nên sitemap ra `2026-11-30`. Nhưng sau đó một PR **không phải sync** (#54) có sửa `src/` → buộc build lại `docs/` → lúc đó `sync-state` trên đĩa đã quay về bản git (`2026-11-29`) → sitemap bị **đè ngược về 29**.

Nói cách khác: `lastmod` chỉ đúng trong đúng 1 PR sync, và bị mọi PR thường sau đó reset về mốc cũ. Đây là trạng thái **không ổn định**, không phải "kẹt vĩnh viễn".

**Hệ quả với SEO:** Google đọc `lastmod` để quyết định crawl lại. Với 437 trang chi tiết + 12 danh mục đổi giá/tồn kho liên tục, `lastmod` đứng ở 29/11 khiến Google giảm tần suất crawl → dữ liệu giá trên index chậm cập nhật. Mức ảnh hưởng thực tế: trung bình (Google vẫn đọc `changefreq: weekly` và nội dung), nhưng đây là tín hiệu sai rõ ràng.

**Hướng sửa — 3 lựa chọn, cân nhắc trade-off:**

| | Cách làm | Ưu | Nhược |
|---|---|---|---|
| **A** | Thêm step riêng trong `sync.yml`: commit **chỉ** `src/data/sync-state.json` lên `main` bằng GitHub API (giống cách đang làm với `crawl-queue.json`, dòng 199-212) | `lastmod` đúng ngay sau mỗi sync; không conflict vì chỉ 1 file, và dùng API PUT với SHA retry | Thêm 1 write vào `main` ngoài PR (đã có tiền lệ với `crawl-queue`) |
| **B** | Đổi `build.mjs` lấy `lastmod` từ nguồn khác — ví dụ mtime/commit date của `src/data/products.json` | Không đụng workflow | Vẫn là ngày commit, không phải ngày cào thật; và PR thường sửa `products.json` sẽ làm sai |
| **C** | Giữ nguyên cơ chế, ghi rõ trong `README.md` §4.7 rằng `lastmod` là "ngày cào gần nhất được commit", không phải ngày cào thật | Không sửa code | Không giải quyết gốc; Google vẫn thấy tín hiệu cũ |

**Đề xuất:** chọn **A** — khớp với pattern đã có sẵn trong chính workflow (commit trực tiếp `crawl-queue.json` qua `gh api ... -X PUT`), đã có retry SHA, không tạo cơ chế mới.

**File cần đụng:** `.github/workflows/sync.yml` (thêm step sau bước "Commit file hàng đợi lên main", ~dòng 212). Không cần sửa `build.mjs`.

**Cách verify sau khi sửa:**
```bash
# 1. Chạy 1 sync (schedule hoặc dispatch), đợi xong
gh run list --workflow=sync.yml --limit 1 --json createdAt,conclusion

# 2. sync-state trên main phải có last_run_at mới
git fetch origin main && git show origin/main:src/data/sync-state.json \
  | node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>console.log(JSON.parse(d).last_run_at))'

# 3. build lại và kiểm sitemap lấy đúng ngày đó
node scripts/build.mjs && grep -o "<lastmod>[^<]*" docs/sitemap.xml | head -1
```

**Chi tiết thêm — fallback hardcode ở dòng 496:** `let siteLastmod = "2026-11-29";` là mốc mặc định khi không đọc được `sync-state`. Nghĩa là nếu `src/data/sync-state.json` bị thiếu/hỏng, sitemap sẽ lặng lẽ ra ngày cố định `2026-11-29` mà không có log nào báo (nhánh `catch` để trống: `catch { /* chưa có sync-state: dùng mốc mặc định */ }`). Nên đổi thành ngày build thật, hoặc ghi log rõ khi rơi vào nhánh `catch` để không im lặng sai.

**Trạng thái PR đang mở liên quan:** PR **#61** (`sync/catalog-46474490736`, tạo bởi run 2026-11-30T17:32Z) đang mở. Trong PR đó: `docs/sitemap.xml` có `<lastmod>2026-11-30`, nhưng `src/data/sync-state.json` vẫn `2026-11-29T16:10Z`. Nghĩa là nếu merge #61, sitemap **tạm đúng 30/11** cho tới PR không-sync kế tiếp — đúng như cơ chế đã mô tả ở trên. Đây là bằng chứng sống cho toàn bộ phân tích này.

#### [x] P1-3. Queue crawl — ĐÍNH CHÍNH: KHÔNG phải bug, số "3" là cũ

**Đo lại 2026-12-01 (sau merge #61):**

```
crawl-queue.json   total 735 · crawled 63 · remaining 672 (8,6%)
Run 46474490736    log có 48 dòng [ok] — cào 60 SP (10+4+46), đúng thiết kế
```

**Kết luận:** pipeline chạy **đúng** 60 SP/tick. Số "3/735" trong bản ghi trước là **số cũ** (đo trước khi run 17:32Z chạy). Không có bug batch/timeout.

**ETA còn lại:** 672 SP ÷ 60/tick = **12 tick** ≈ 36 giờ với cron 3h.

**Đã thêm 4 check** để không mù nữa (`check.mjs`):
- `batch_size` mặc định ≥ 20
- step sync có `timeout-minutes`
- có bước commit `sync-state` lên main
- KHÔNG `git checkout -- src/data/sync-state.json`
- crawl-queue có ≥ 1 SP `last_crawl` (vòng crawl đã khởi động)

#### [ ] P1-3b. BUG GỐC: gộp nhầm SKU — 1 mã gốc ứng với nhiều sản phẩm khác loại

> Phát hiện 2026-12-04 khi review 2 PR sync #71/#72. **Đây là bug gốc của toàn bộ cơ chế sync**, không phải lỗi của PR data. Sửa cái này trước mọi việc khác về sync.

**Triệu chứng ban đầu khiến phải điều tra:** PR #72 đổi 16 SKU sang sản phẩm khác loại. Ví dụ `CPM25205` từ "Vỏ gối Công Chúa Điệu" (4 cỡ vỏ gối) thành "Chăn Công Chúa Điệu" (200x220, 2.199.000đ). Không phải bịa dữ liệu — PR cào một URL khác.

**Bản chất: trên `everon.com`, một `CPM25205` là MÃ GỐC (mã BST/mã bộ), không phải SKU.** Nó sinh ra nhiều sản phẩm khác loại, mỗi sản phẩm có `.sku` riêng với prefix chỉ loại:

| URL | `<title>` | `.sku` thật | Biến thể |
|---|---|---|---|
| `vo-goi-cong-chua-dieu-cpm25205` | Vỏ gối Công Chúa Điệu | `EVG4565CPM25205` | 35x50, 45x65, 60x80, 80x100 |
| `chan-cong-chua-dieu-cpm25205` | **Chăn** Công Chúa Điệu | `ECBM2022CPM25205` | 200x220 (Chăn bốn mùa) |
| `cong-chua-dieu-cpm25205` | Công Chúa Điệu (gốc) | `EBGC1220CPM25205` | Bộ ga + Vỏ gối + Chăn |

Prefix = loại: `EVG`=Vỏ gối, `ECBM`=Chăn, `EBGC`=Bộ ga chun.

**Root cause — `coreSku()` trong `scripts/sync/scrape-full.mjs` (~dòng 444):**

```js
const m1 = String(code).trim().match(/([A-Z]{2,5}\d{3,5})\s*$/);
if (m1) return m1[1];   // ← luôn lấy phần ĐUÔI làm SKU sản phẩm
```

Test thật:
```
EVG4565CPM25205   -> CPM25205
ECBM2022CPM25205  -> CPM25205     ← 3 sản phẩm khác loại về CÙNG 1 khóa
EBGC1220CPM25205  -> CPM25205
```

Vì `export-site-data.mjs` gộp theo khóa `sku`, **3 sản phẩm tranh nhau 1 khóa → ai cào sau thì thắng**. Kết quả lật qua lật lại giữa các lần sync: `main` là "Vỏ gối", PR #72 là "Chăn", lần sau có thể là "Bộ ga".

**Bug #2 (độc lập, nặng hơn) — regex bắt nhầm mã của sản phẩm khác:**

Trang `tam-trai-tien-ich-k-bedding` (Tấm trải tiện ích KMP401) hiển thị `.sku` = `KTTTI80195KMS402` — chứa **KMS402**. Test:
```
KBGC1220KMS402     -> KMS402   OK  (đúng là Bộ ga chun KMS402)
KTTTI80195KMS402   -> KMS402   ***LỆCH***  (thực ra là Tấm trải KMP401)
```
→ Tấm trải KMP401 bị ghi đè sang khóa của Bộ ga chun KMS402. Hai sản phẩm khác nhau bị trộn dữ liệu.

**Quy mô (đo 2026-12-04 từ `sync-state.url_lastmod`, 755 URL):**
- **136 mã gốc có >1 URL nguồn**
- **399/755 URL** thuộc nhóm trùng mã — hơn một nửa
- Pattern phổ biến: mỗi BST có **4 sản phẩm** — `<ten>-epm25028`, `chan-<ten>-epm25028`, `vo-goi-<ten>-epm25028`, `vo-goi-tua-<ten>-epm25028`.

**Bằng chứng sản phẩm bị MẤT (không chỉ sai):** BST `EPM25028` có 4 URL, nhưng `products.json` chỉ có **2 SKU**: `EPM25028` (Đích Đến Hạnh Phúc) và `EPM25028-TUA` (Vỏ gối tựa). Hai sản phẩm **Chăn** (`ECBM2022EPM25028`) và **Vỏ gối** (`EVG4565EPM25028`) **không tồn tại trong data** dù có trang thật trên nguồn. Khách không thể tìm thấy 2 sản phẩm đó trên site.

**Vì sao `coreSku()` được viết vậy (đừng phá mà không hiểu):** comment dòng 82-90 giải thích `.sku` trên trang **không ổn định** — nó là SKU của biến thể mặc định đang phục vụ, mã hóa cả kích thước (khan-soi-tre lúc `EKTAM70140PK` lúc `EKMAT4080PK`). Nếu dùng `.sku` trực tiếp thì mỗi sync sản phẩm đổi mã → URL cũ hỏng, SP "biến mất rồi xuất hiện". Đã có `src/data/sku-pins.json` để ghim tay. **Ý tưởng đúng, giả định sai:** giả định "phần đuôi = mã sản phẩm" chỉ đúng khi 1 mã gốc ↔ 1 sản phẩm.

**Hướng sửa (cần Sếp chốt trước khi làm):**

| | Cách | Ưu | Nhược |
|---|---|---|---|
| **A** | Khóa gộp = `(mã gốc + sub_type)` thay vì chỉ `mã gốc` | Phân biệt được 4 sản phẩm cùng BST; giữ `coreSku()` cho tính ổn định | Phải map sub_type tin cậy; URL sản phẩm sẽ là `<mã>-<subtype>` → cần redirect URL cũ |
| **B** | Khóa gộp = **slug URL** (đã duy nhất: 755 slug cho 755 URL) | Đơn giản nhất, không bao giờ trùng; giữ nguyên mọi sản phẩm | 755 sản phẩm thay vì 437 → nhiều SP chỉ khác loại; cần gộp hiển thị ở tầng UI |
| **C** | Giữ nguyên, chỉ thêm `sku-pins.json` cho 136 mã gốc bị trùng | Không đổi kiến trúc | 136 entry ghim tay — dễ sai, không tự bảo trì |
| **D** | Tách `coreSku()` làm 2 nhánh: nếu URL slug có prefix loại (`chan-`, `vo-goi-`, `vo-goi-tua-`) thì dùng prefix đó làm phần phân biệt | Trung dung, tận dụng thông tin có sẵn trong slug | Cần kiểm diện rộng xem prefix có nhất quán |

**Đề xuất:** **D** — vì prefix loại sản phẩm nằm sẵn trong slug nguồn (`chan-`, `vo-goi-`, `vo-goi-tua-`), không cần ghim tay 136 chỗ. Cần đo trước khi làm: tỷ lệ slug có prefix nhất quán trên 755 URL.

**File cần đụng:** `scripts/sync/scrape-full.mjs` (`coreSku`), `scripts/sync/export-site-data.mjs` (khóa gộp), có thể `scripts/sync/queue.mjs`. Sau khi sửa phải chạy `workflow_dispatch` và kiểm `products.json` tăng từ 437 lên đúng số sản phẩm thật.

**Verify sau khi sửa:**
```bash
# 1. Không còn mã gốc ứng với >1 SKU trong data
node -e 'const p=require("./src/data/products.json");const c={};
p.forEach(x=>{const m=(x.source?.url||"").match(/([A-Z]{2,5}\d{3,5})$/i);if(m)(c[m[1]]=c[m[1]]||[]).push(x.sku)});
const bad=Object.entries(c).filter(([k,v])=>v.length>1);console.log("mã gốc trùng:",bad.length)'

# 2. BST EPM25028 phải có đủ 4 sản phẩm
node -e 'const p=require("./src/data/products.json");
console.log(p.filter(x=>(x.source?.url||"").includes("epm25028")).map(x=>x.sku))'
# kỳ vọng: EPM25028, EPM25028-CHAN, EPM25028-VOGOI, EPM25028-TUA (hoặc tương đương)
```

**HẬU QUẢ ĐANG SỐNG — `main` ĐỎ GATE sau khi merge #72 (kiểm 2026-12-04):**

```
origin/main @ b7a55f74   node scripts/check.mjs → EXIT=1
PASS=2434  FAIL=1
FAIL — lọc loại: Ruột có đủ 2 loại (ruột gối/ruột chăn)
```

Nguyên nhân: `ERG3550` ("Ruột gối trẻ em") được thêm vào danh mục `ruot` nhưng mang `sub_type: "ruot"` thay vì `"ruot-goi"`. Danh mục `ruot` có 23 SP: `ruot-goi` 14, `ruot-chan` 8, `ruot` **1** (lỗi). Bộ lọc UI cần đúng 2 giá trị `ruot-goi`/`ruot-chan` nên FAIL.

Đây là **cùng họ bug** với P1-3b: `ERG3550` và `ERG4565OK` (cũng `sub_type: "ruot"`) là sản phẩm trẻ em bị gán sub_type chung thay vì sub_type theo loại. Cần map `sub_type` đúng khi sửa khóa gộp.

**Việc cần làm ngay:** sửa `sub_type` của `ERG3550`/`ERG4565OK`/`PKE25006` về đúng loại, hoặc nới check cho chấp nhận `ruot` — nhưng **nới check là che bug**, nên ưu tiên sửa dữ liệu.

**Trạng thái PR liên quan:**
- **#72 đã merge** (2026-12-04, `b7a55f74`) — mang theo 16 SKU bị lật sang sản phẩm khác loại. **Cần sync lại sau khi sửa bug này để khôi phục.**
- **#71 đã đóng** — kiểm chứng: 437/437 SP khớp #72, chỉ khác `synced_at`/`source.updated_at`. Merge sẽ không thêm dữ liệu.

### 4.2. P2 — Nên làm

- [x] **Scroll restore lệch ~300px khi Back** — SỬA 2026-12-01: `spa.js` chờ `reboot()` (Promise) rồi cuộn trong `requestAnimationFrame` 2 lớp, thêm lần chỉnh thứ 2 nếu ảnh lazy làm lệch >8px. Đo lại: `scrollY` trước nav 900 → sau back **900** (lệch **0px**).
- [ ] **`sync-state --remove-only` / `export-site-data` chạy 2 lần trong workflow** (dòng 177 và 179) — cần xác nhận đây là chủ đích (remove-only trước, export đầy đủ sau) hay là tàn dư.
- [ ] **Assets nhân đôi:** `docs/` 56 MB (1.907 ảnh WebP commit trực tiếp), `.git` 82 MB, `size-pack` 48 MiB. Cân nhắc build ở CI; nếu làm thì phải thêm chặn "sửa `src/` mà quên build" vào gate.
- [x] **`check.mjs` chưa kiểm logic `sync.yml`** — SỬA 2026-12-01: thêm 5 check (batch_size ≥ 20, timeout-minutes, có commit sync-state, không git checkout sync-state, queue có ≥1 last_crawl).
- [x] **Check sitemap hardcode ngày** — SỬA 2026-12-01 (PR #63): so động với `sync-state.last_run_at`.

### 4.3. P3 — Ưu tiên thấp

- [ ] **Pháp lý scraping `everon.com`** — chưa có văn bản đồng ý của Everpia trong repo. Sếp tự chịu trách nhiệm; nên xin phép chính thức.
- [ ] **`memory/<ngày>.md`** — chưa có daily log; hiện dùng `CHANGELOG.md` + `MEMORY.md` thay thế.
- [ ] **Trang Liên hệ riêng** — hotline + showroom hiện nằm trong `index.html` + `he-thong-cua-hang.html`.

### 4.4. Đã xong — KHÔNG làm lại

**11/11 tính năng dreamland (PR #54–#58):**

- [x] Open Graph + Twitter Card (10 tag mọi trang, `og-everon.png` 1200×630).
- [x] JSON-LD: `Organization`, `LocalBusiness`, `OpeningHoursSpecification`, `WebSite`, `SearchAction`, `Product`, `Offer`, `Brand`, `BreadcrumbList`.
- [x] Meta động khi SPA chuyển trang.
- [x] `relatedProducts` (4 SP, bù theo `group`).
- [x] Disabled variant UX (sửa lại ở PR #59 — size picker lọc theo `set_type`).
- [x] Trang tổng danh mục `/danh-muc.html` + `childCategories` + `build --check` (PR #57).
- [x] `loadShell` (policy chỉ tải site+categories).
- [x] `setNavActive`.
- [x] `childCategories` / `subtreeIds`.
- [x] `prerender --check`.
- [x] `CATEGORY_CARDS = 48` (`/bo-chan-ga/` 48 card / 55 KB).

**Khác:**

- [x] Sync path `data/` → `src/data/` — 16 chỗ (PR #52), sửa tiếp lỗi `src/src/data` (PR #53), gate 12 check chặn tái diễn.
- [x] Pipeline sync mismatch — chọn `src` deterministic; `images.mjs` không ghi đè ảnh dùng chung.
- [x] 437/437 SP có ảnh local; `absAsset()` đường dẫn tuyệt đối.
- [x] Content hash cho mọi JS (PR #48).
- [x] 6 tính năng dreamland đợt đầu: SPA router, catalog split, keep-products, zero-price, sitemap priority, CI check (PR #46).
- [x] Fix CNAME mất domain (PR #45).
- [x] Fix SPA render sai số SP (PR #47).
- [x] Gộp tài liệu kỹ thuật vào `README.md`, bỏ `TECHNICAL.md` (PR #51).
- [x] Dọn 32 branch remote (PR #58) — còn `main` + `sync/catalog`.
- [x] Giải thích 3 con số dữ liệu 743/650/437 — không phải lỗi (PR #58, README §9.3).
- [x] Sửa dải trắng cắt khối navy giữa header và hero (PR #60).

---

### 4.5. Quy ước cho session làm tiếp

1. **Đọc trước:** `README.md` (kỹ thuật, nguồn duy nhất) → mục này → `AGENTS.md` (quy tắc).
2. **Mỗi task = 1 branch = 1 PR.** Base từ `main`.
3. **Bắt buộc** `node scripts/check.mjs` → **0 FAIL** trước commit.
4. **Đo trước khi sửa:** mọi số liệu trong mục này đã kèm bằng chứng; nếu đo lại thấy khác, **tin số đo mới** và cập nhật lại đây.
5. **Cập nhật khi xong:** tick `[x]` + ghi PR number vào đúng mục, và thêm entry `CHANGELOG.md`.
6. **KHÔNG tạo file tài liệu kỹ thuật riêng** — đã bỏ `TECHNICAL.md` vì trùng lặp.
