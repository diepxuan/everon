# Đồng bộ catalog + ảnh tự lưu — everon.site

Thư mục này chứa pipeline đồng bộ chạy bằng GitHub Actions
(`.github/workflows/sync.yml`). Chế độ đã chốt: mở PR để duyệt thủ công,
KHÔNG tự merge.

## Luồng chạy

| Bước | Script | Làm gì |
| --- | --- | --- |
| 1. Scrape | `scrape-full.mjs` | Tăng dần theo sitemap lastmod: chỉ cào lại URL mới/đổi, giữ lại phần còn lại từ `data/products.json`. `--full` (chạy tay) thì cào toàn bộ. Chế độ hàng đợi (PR #35): mỗi tick cào 1 chunk 60 SP từ `data/crawl-queue.json`. Ghi bản wrapper ra `data/products-bo-chan-ga.full.json` (chỉ dùng trong lần chạy) |
| 2. Xuất dữ liệu site | `export-site-data.mjs` | Xuất mảng trần `data/products.json` + cập nhật `data/sync-state.json` (gộp lastmod mới từ discovery) |
| 3. Ảnh | `images.mjs` | Tải ảnh mới/thay đổi về `assets/img/products/<sku>/*.webp`, ghi `data/image-manifest.json` |
| 4. Validate + safety gate | `validate.mjs` | Kiểm tra schema, đối chiếu manifest, chặn nếu mất >10% catalog hoặc giá = 0 |
| 5. Diff | `diff.mjs` | Tóm tắt thay đổi (giá, trạng thái, biến thể, ảnh gốc) → `data/sync-diff.json` (chỉ dùng để soạn mô tả PR, không commit) |
| 6. Dọn file trung gian | (bước trong workflow) | Xóa `products-bo-chan-ga.full.json(.jsonl)`, `state.json`, `run-stats.json`, `discovery.json`, `sync-diff.json` trước khi tạo PR |
| 7. Mở PR | `peter-evans/create-pull-request@v6` | Chỉ mở PR khi có thay đổi thật. PR chỉ gồm `products.json`, `sync-state.json`, `image-manifest.json` và ảnh |

## Ảnh tự lưu

- Đường dẫn ảnh đã có sẵn trong dữ liệu: mỗi media entry có trường `src`
  (vd: `assets/img/products/cpm27202/cover.webp`) do scrape sinh ra.
  `images.mjs` chỉ tải file về đúng đường dẫn đó — **không thêm trường
  `local_path` mới** (trường đó đã tồn tại dưới tên `src` theo phương án).
- Chỉ tải ảnh mới/thay đổi: `data/image-manifest.json` ghi
  `source_url → local_path + sha256`. Ảnh đã có trong manifest và file
  còn trên đĩa thì bỏ qua. `--force` để tải lại toàn bộ.
- Chuyển sang WebP bằng **ffmpeg (libwebp)**, chất lượng 80, song song 5 ảnh,
  timeout 30s/ảnh, thử lại 2 lần. Chuyển đổi thất bại với 1 ảnh: giữ nguyên
  định dạng gốc (.jpg/.png), cập nhật lại `src` trong `products.json`, ghi
  cảnh báo — không dừng cả đợt. Tải lỗi >10% ảnh thì fail toàn bộ.
- Giao diện dùng ảnh tự lưu trước; lỗi thì tự đổi sang `source_url`
  (xem `assets/js/app.js`: `imgHTML` / `onImgError` / `bindImageFallbacks`),
  lỗi cả hai thì ẩn ảnh.
- Quy mô hiện tại (29/11/2026): 437 sản phẩm / 12 danh mục; 189 SP đã đủ
  ảnh WebP tự lưu (~29 MB), 248 SP còn fallback `source_url` và sẽ được
  Action tải dần theo hàng đợi. Lần chạy đầu tải toàn bộ (~70 giây);
  các lần sau chỉ tải ảnh mới.

## Lịch chạy

- **Cron mỗi 3 giờ** (`0 */3 * * *` UTC — đổi từ hàng ngày 03:00 VN theo PR #36 ngày 29/11/2026), mỗi tick xử lý 1 chunk 60 SP từ `data/crawl-queue.json`; hết hàng đợi thì chạy last chunk (discovery lại toàn nguồn + reset hàng đợi).
- Job chạy quá 3 tiếng thì job mới xếp hàng chờ (`concurrency`, `cancel-in-progress: false`) — run hiển thị "Cancelled" là hành vi bình thường.
- Chạy tay: Actions → Sync catalog → Run workflow, tick `full_scan`
  nếu muốn quét toàn bộ.

## Chạy tay trên máy (local)

```bash
# Cần ffmpeg có libwebp: Ubuntu `sudo apt-get install -y ffmpeg`, macOS `brew install ffmpeg`
node scripts/sync/scrape-full.mjs --limit 5 --out data/test.json
node scripts/sync/export-site-data.mjs --full data/test.json --out data/test-products.json --state data/test-sync-state.json
node scripts/sync/images.mjs --products data/test-products.json --manifest data/test-manifest.json
node scripts/sync/validate.mjs data/test-products.json --manifest data/test-manifest.json
node scripts/sync/diff.mjs data/products.json data/test-products.json
```

## File dữ liệu liên quan

Giữ lại trên repo (cần cho lần chạy sau hoặc giao diện đọc):

- `data/products.json` — mảng trần 437 sản phẩm (12 danh mục), giao diện đọc file này; đồng thời là nguồn giữ lại sản phẩm không đổi trong lần chạy tăng dần.
- `data/crawl-queue.json` — hàng đợi 735 URL sản phẩm, chunk 60/tick; là cơ chế chia nhỏ từ PR #35.
- `data/image-manifest.json` — manifest ảnh (tự sinh, commit cùng PR). Thiếu file này thì lần sau phải tải lại toàn bộ ảnh.
- `data/sync-state.json` — trạng thái đồng bộ (tổng số, `url_lastmod` cho 755 URL sitemap). Đây là khóa của cơ chế tăng dần: scraper so lastmod mới với lastmod đã lưu ở đây.

Chỉ dùng trong lần chạy, KHÔNG commit (workflow xóa trước bước tạo PR):

- `data/products-bo-chan-ga.full.json` — bản wrapper do scraper ghi, `export-site-data.mjs` đọc để xuất `products.json`.
- `data/products-bo-chan-ga.full.jsonl` — checkpoint từng dòng (phục vụ `--resume` khi chạy tay).
- `data/state.json` — checkpoint của scraper (`{updated_at, count, products}`); nội dung `products` trùng y hệt bản wrapper nên là bản sao thừa, chỉ phục vụ `--resume` khi chạy tay.
- `data/discovery.json` — kết quả discovery lần này (URL + `lastmod_by_url`); `export-site-data.mjs` đã gộp lastmod vào `sync-state.json` trước khi xóa.
- `data/run-stats.json` — báo cáo lần chạy (không script nào đọc lại).
- `data/sync-diff.json` — diff lần chạy này, chỉ dùng để soạn mô tả PR.

## Tăng dần theo lastmod (sửa 23/11/2026)

- Sitemap của everon.com CÓ `<lastmod>` cho mọi URL (đã kiểm chứng trực tiếp ngày 23/11/2026: 1543/1543 URL có lastmod), nhưng regex cũ trong `discover()` chỉ bắt `<lastmod>` khi nó đứng ngay sau `</loc>`, trong khi thứ tự thật là `<loc> → <priority> → <lastmod>`. Hậu quả: `lastmod_by_url` lưu toàn `null`, và code cũ cũng không hề so sánh lastmod — chế độ `--resume` chỉ nạp lại `state.json` rồi bỏ qua mọi URL đã có, nên lần chạy ngày thường thực chất viết lại dữ liệu cũ (giá mới không bao giờ được cập nhật; giá giảm 15% trong PR #8 chỉ xuất hiện vì lần đó chạy full do chưa có `discovery.json` trên main). Đã sửa regex (đọc theo từng khối `<url>`) và triển khai so sánh thật: URL mới, URL thiếu tín hiệu lastmod ở một trong hai bên, hoặc URL đổi lastmod thì cào lại; còn lại giữ nguyên từ `products.json`.
- Lần chạy đầu tiên sau PR #13 sẽ cào lại toàn bộ catalog (lastmod cũ lưu `null`); từ lần sau tăng dần thật sự. Kể từ PR #35 (28/11/2026) quy trình là hàng đợi chunk 60 SP/tick cron 3 giờ, hết hàng đợi thì last chunk discovery lại toàn nguồn — thay cho lịch "Chủ nhật quét toàn bộ" cũ.

## Ảnh dùng chung giữa 2 sản phẩm (sửa 27/11/2026)

Một `source_url` có thể xuất hiện ở 2 sản phẩm (vd bộ EPM25028 và Vỏ
gối tựa EPM25028-TUA dùng chung ảnh; 2 listing Đệm `...-NV` và không
`-NV`; KMP407 và bản copy `18717`). Scraper sinh `media.src` từ SKU
của từng sản phẩm nên cùng 1 ảnh có 2 `src` khác nhau, trong khi
manifest chỉ lưu được 1 `local_path` cho mỗi `source_url` — validate
báo mismatch (làm gãy sync run #9 ngày 26/11/2026: 18 lỗi).

Quy tắc đã chốt: **mỗi `source_url` chỉ có 1 `src` chuẩn** — `src` của
sản phẩm đầu tiên gặp trong thứ tự gộp của `export-site-data.mjs`
(`export-site-data.mjs` chuẩn hóa sau bước gộp UNION; `validate.mjs`
chấp nhận thư mục chuẩn thay vì bắt buộc trùng `id` sản phẩm). Ảnh
chỉ tải 1 lần, manifest chỉ có 1 entry, validate hết lỗi. `images.mjs`
không đổi: nó chỉ tải về đúng `src` đã chuẩn hóa.
