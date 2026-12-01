/* everon.site — view templates cho shell SPA (Phase 1).
   Sinh markup giống hệt trang tĩnh hiện có (cùng class/id) để tái dùng
   100% initCategory / initDetail trong app.js — không viết lại logic render.

   Chỉ dùng khi truy cập route chưa có file tĩnh tương ứng (404.html shell):
     /<slug>/            -> categoryView(slug, category)
     /san-pham/<sku>/    -> detailView(sku)
*/
(function (global) {
  "use strict";

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function showroomHTML() {
    return [
      '<section class="showroom" id="showroom" aria-labelledby="showroom-title">',
      '<h2 id="showroom-title">Showroom Điệp Xuân — Đồng Hới</h2>',
      '<div class="loc-grid" data-locations></div>',
      "</section>"
    ].join("\n");
  }

  function filterSelectsHTML() {
    return [
      '<div class="filters" role="search">',
      '<div><label for="filter-q">Tìm theo tên hoặc mã sản phẩm</label>',
      '<input type="search" id="filter-q" placeholder="Ví dụ: EPM22064, Beech, hoa…" autocomplete="off"></div>',
      '<div><label for="filter-collection">Bộ sưu tập</label>',
      '<select id="filter-collection"><option value="">Tất cả bộ sưu tập</option></select></div>',
      '<div id="filter-type-wrap" style="display:none"><label for="filter-type">Loại sản phẩm</label>',
      '<select id="filter-type"><option value="">Tất cả</option></select></div>',
      '<div><label for="filter-stock">Tình trạng</label>',
      '<select id="filter-stock"><option value="">Tất cả</option><option value="in">Còn hàng</option><option value="out">Hết hàng</option></select></div>',
      '<div><label for="filter-sort">Sắp xếp</label>',
      '<select id="filter-sort"><option value="default">Mặc định</option><option value="price-asc">Giá tăng dần</option><option value="price-desc">Giá giảm dần</option><option value="name-asc">Tên A–Z</option></select></div>',
      "</div>"
    ].join("\n");
  }

  /* Trang danh mục. `category` là object trong data/categories.json. */
  function categoryView(slug, category) {
    var name = category && category.name ? category.name : slug;
    var count = category && category.product_count_on_source ? category.product_count_on_source : 0;
    var title = name + " Everon";
    return [
      '<div class="wrap">',
      '<p class="breadcrumb"><a href="./">Trang chủ</a> / ' + esc(title) + "</p>",
      '<h1 class="page-title">' + esc(title) + "</h1>",
      '<p class="lead">Đầy đủ ' + count + " mẫu " + esc(title) + ', giá niêm yết theo hãng. Bấm vào ảnh hoặc tên sản phẩm để xem chi tiết và bảng giá theo kích thước. Sản phẩm hết hàng vẫn hiển thị kèm nhãn “Hết hàng”.</p>',
      '<p id="load-error" class="empty" style="display:none"></p>',
      filterSelectsHTML(),
      '<p class="result-count" id="result-count">Đang tải sản phẩm…</p>',
      '<div class="grid" id="product-grid"></div>',
      '<div class="empty" id="empty-state" style="display:none">',
      "<p><b>Không tìm thấy sản phẩm nào phù hợp.</b></p>",
      "<p>Thử bỏ bớt bộ lọc hoặc tìm bằng mã sản phẩm khác. Cần tư vấn thêm, nhắn Zalo cho showroom nhé.</p>",
      "<p><span data-zalo-buttons></span></p>",
      "</div>",
      showroomHTML(),
      "</div>"
    ].join("\n");
  }

  /* Trang chi tiết. initDetail tự tìm sản phẩm theo window.__SKU__. */
  function detailView() {
    return [
      '<div class="wrap">',
      '<p class="breadcrumb"><a href="./">Trang chủ</a> / <a href="./bo-chan-ga/">Bộ chăn ga</a> / Chi tiết sản phẩm</p>',
      '<p id="load-error" class="empty" style="display:none"></p>',
      '<div id="product-detail" class="detail"></div>',
      /* Sản phẩm liên quan nằm NGOÀI .detail (grid 2 cột) — xem ghi chú
         trong app.js: nếu để trong grid, section thành item thứ 3 và bị
         .gallery sticky đè lên. */
      '<div id="related-mount"></div>',
      '<div class="empty" id="not-found" style="display:none">',
      "<p><b>Không tìm thấy sản phẩm <span data-missing-sku></span>.</b></p>",
      "<p>Mã sản phẩm có thể đã thay đổi. Quay lại danh mục để chọn mẫu khác, hoặc nhắn Zalo để nhân viên kiểm tra giúp.</p>",
      '<p><a class="btn btn-ghost" href="./bo-chan-ga/">Quay lại danh mục Bộ chăn ga</a></p>',
      "<p><span data-zalo-buttons></span></p>",
      "</div>",
      showroomHTML(),
      "</div>"
    ].join("\n");
  }

  function notFoundView(label) {
    return [
      '<div class="wrap">',
      '<p class="breadcrumb"><a href="./">Trang chủ</a> / Không tìm thấy</p>',
      '<h1 class="page-title">Không tìm thấy trang</h1>',
      "<p class=\"lead\">Đường dẫn <code>" + esc(label || "") + "</code> không tồn tại hoặc đã đổi.</p>",
      '<p><a class="btn btn-ghost" href="./">Về trang chủ</a> <a class="btn btn-ghost" href="./bo-chan-ga/">Xem Bộ chăn ga</a></p>',
      "<p><span data-zalo-buttons></span></p>",
      "</div>"
    ].join("\n");
  }

  var api = {
    categoryView: categoryView,
    detailView: detailView,
    notFoundView: notFoundView,
    showroomHTML: showroomHTML,
    filterSelectsHTML: filterSelectsHTML
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.EveronViews = api;
})(typeof window !== "undefined" ? window : this);
