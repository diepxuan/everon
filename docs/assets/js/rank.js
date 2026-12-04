/* everon.site — xếp hạng + xoay vòng sản phẩm (CLIENT-ONLY).
 *
 * Mục đích: danh mục không hiển thị theo thứ tự ngẫu nhiên vô nghĩa, cũng
 * không cố định mãi. Mỗi khách thấy thứ tự "hợp lý" và thay đổi theo thời
 * gian, nhưng:
 *   - CÙNG một khung giờ → mọi khách thấy GIỐNG NHAU (cache CDN được).
 *   - Sang giờ khác → đổi thứ tự (nội dung "tươi", khách quay lại thấy mới).
 *   - Không random mỗi lần F5 — random thuần phá cache và làm khách mất
 *     niềm tin (không tìm lại được SP vừa thấy).
 *
 * Toàn bộ xử lý phía client theo yêu cầu của Sếp. KHÔNG đụng build, KHÔNG
 * đụng HTML tĩnh — nên SEO không đổi (bot vẫn đọc 48 card trong HTML tĩnh).
 */
(function () {
  "use strict";

  /* ---------- 1. Mã năm từ SKU ----------
     Nhiều SKU Everon có mã năm 2 số đứng trước 3 số cuối:
       ASHM27101 (2027), CPC26203 (2026), EPC25047 (2025), OL2310 (2023)…
     Sếp yêu cầu: chăn ga gối ưu tiên mã NĂM MỚI trước (27 → 26 → 25…).
     Chỉ nhận 20–29 (năm 2020–2029); ghép 2 số khác có thể là size
     (EGO3860, EG80100) nên phải chặn khoảng. */
  var YEAR_RE = /(2[0-9])(\d{3})/;
  function skuYear(sku) {
    var m = YEAR_RE.exec(String(sku || "").toUpperCase());
    return m ? Number(m[1]) : 0;
  }

  /* Danh mục nào ưu tiên mã năm ("chăn ga gối" theo chỉ đạo của Sếp).
     Các danh mục còn lại (đệm, phụ kiện, k-bedding, gối, ruột) xoay theo
     thời gian vì mã không mang thông tin năm. */
  var YEAR_FIRST_CATS = [
    "bo-chan-ga", "bo-chan-ga-artemis", "ga", "vo-goi",
    "chan-va-vo-chan", "tre-em",
  ];

  /* ---------- 2. Điểm ưu tiên ----------
     Sếp duyệt thứ tự: còn hàng > mới > giảm giá > đủ ảnh > đủ thông tin. */
  function scoreOf(p, nowMs) {
    var s = 0;
    /* còn hàng: 3.0 */
    if (p.status !== "out_of_stock") s += 3.0;
    /* mới cập nhật trong 7 ngày: 2.0 */
    var t = p.synced_at ? Date.parse(p.synced_at) : 0;
    if (t && nowMs - t < 7 * 86400000) s += 2.0;
    /* đang giảm giá: 1.5 */
    var sale = p.price && p.price.amount;
    var orig = p.compare_at_price && p.compare_at_price.amount;
    if (orig && sale && orig > sale) s += 1.5;
    /* đủ ảnh (>= 3): 1.0 */
    if ((p.media || []).length >= 3) s += 1.0;
    /* đủ thông tin (chất liệu + màu + họa tiết): 0.5 */
    var a = p.attributes || {};
    if (a.material && (a.colors || []).length && a.pattern_type) s += 0.5;
    return s;
  }

  /* ---------- 3. Hash nhẹ để xoay vòng ----------
     XorShift 32-bit: nhanh, không cần thư viện, kết quả ổn định với cùng
     seed (điều kiện để mọi khách cùng khung giờ thấy giống nhau). */
  function hash32(str) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  /* Seed xoay vòng theo THỜI GIAN (giờ). Cùng giờ → cùng seed → cùng thứ
     tự cho mọi khách. Sang giờ mới → đổi.
     EVERON_ROTATE_SEED: đặt qua query/console để test tất định. */
  function rotationSeed() {
    if (typeof window !== "undefined" && window.EVERON_ROTATE_SEED != null) {
      return String(window.EVERON_ROTATE_SEED);
    }
    var d = new Date();
    return "y" + d.getUTCFullYear() + "m" + d.getUTCMonth() + "d" + d.getUTCDate() +
      "h" + d.getUTCHours();
  }

  /* ---------- 4. Xếp hạng một danh mục ----------
     Trả MẢNG MỚI, không sửa mảng gốc (data.products dùng lại nhiều nơi). */
  function rank(products, catId, opts) {
    opts = opts || {};
    var nowMs = opts.now != null ? opts.now : Date.now();
    var seed = opts.seed != null ? String(opts.seed) : rotationSeed();
    var yearFirst = YEAR_FIRST_CATS.indexOf(catId) !== -1;

    var rows = products.map(function (p, i) {
      return {
        p: p,
        i: i,
        score: scoreOf(p, nowMs),
        year: skuYear(p.sku),
        /* jitter 0..999 — CHỈ dùng để phá thế hoà, xác định theo seed nên
           mọi khách cùng khung giờ giống nhau. */
        jit: hash32(seed + "|" + (p.sku || p.id || i)) % 1000,
      };
    });

    rows.sort(function (a, b) {
      /* Chăn ga gối: mã năm MỚI lên trước (27 → 26 → 25 → … → 0 = không mã).
         SP không có mã năm xếp sau, tránh đẩy SP cũ lên đầu. */
      if (yearFirst && a.year !== b.year) {
        if (a.year === 0) return 1;
        if (b.year === 0) return -1;
        return b.year - a.year;
      }
      if (a.score !== b.score) return b.score - a.score;
      if (a.jit !== b.jit) return a.jit - b.jit;
      return a.i - b.i; /* tie-break cuối: giữ thứ tự catalog, ổn định */
    });

    /* ---------- 5. Đa dạng họa tiết ----------
       Tránh 10 SP cùng họa tiết nằm liền nhau. Chia nhóm theo pattern_type
       rồi round-robin. Chỉ áp cho 60 vị trí đầu — sau đó khách đã cuộn sâu,
       ưu tiên điểm cao quan trọng hơn đa dạng. */
    if (opts.diversify !== false) {
      var DIVERSIFY_N = Math.min(60, rows.length);
      var head = rows.slice(0, DIVERSIFY_N);
      var tail = rows.slice(DIVERSIFY_N);
      var buckets = {};
      var order = [];
      head.forEach(function (r) {
        var k = (r.p.attributes && r.p.attributes.pattern_type) || "_";
        if (!buckets[k]) { buckets[k] = []; order.push(k); }
        buckets[k].push(r);
      });
      var mixed = [];
      var guard = 0;
      while (mixed.length < head.length && guard++ < head.length * 4) {
        var pushed = false;
        for (var i = 0; i < order.length; i++) {
          var b = buckets[order[i]];
          if (b && b.length) { mixed.push(b.shift()); pushed = true; }
        }
        if (!pushed) break;
      }
      rows = mixed.concat(tail);
    }

    return rows.map(function (r) { return r.p; });
  }

  window.EveronRank = {
    rank: rank,
    scoreOf: scoreOf,
    skuYear: skuYear,
    hash32: hash32,
    rotationSeed: rotationSeed,
    YEAR_FIRST_CATS: YEAR_FIRST_CATS,
  };
})();
