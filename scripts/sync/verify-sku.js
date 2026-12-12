// scripts/sync/verify-sku.js — kiểm chứng bug gộp nhầm SKU đã hết chưa.
//
// Chạy:  node scripts/sync/verify-sku.js           (báo cáo)
//        node scripts/sync/verify-sku.js --strict  (exit 1 nếu còn thiếu)
//
// BỐI CẢNH (điều tra 2026-12-05, sửa 2026-12-05 → 2026-12-12):
// Everon đặt .sku dạng <LOẠI><KÍCH THƯỚC><MÃ GỐC>:
//   EBGC1620EPM25028  -> Bộ ga
//   ECBM2022EPM25028  -> Chăn
//   EVG4565EPM25028   -> Vỏ gối
// coreSku() cũ chỉ lấy phần đuôi nên CẢ BA cùng ra "EPM25028" -> gộp theo
// khoá -> 3 sản phẩm tranh 1 khoá, ai cào sau thì thắng. Hậu quả: giá/tên
// lật giữa các lần sync và SẢN PHẨM THẬT BỊ MẤT (khách không tìm thấy).
//
// SỬA: resolveSku() tách khoá "<PREFIX>-<CORE>" cho loại KHÁC với sản phẩm
// đang chiếm core; sản phẩm đang sống giữ nguyên core để URL không gãy.
//
// SCRIPT NÀY ĐO GÌ (sửa 2026-12-12 — bản cũ báo "0 đã tách" SAI):
//   Bản cũ đếm khoá có chứa "-<core>". Nhưng khi sản phẩm đang sống CÙNG
//   loại, resolveSku trả core trần (đúng thiết kế) -> bản cũ luôn thấy 0.
//   Nay đo theo SỐ LOẠI KHÁC NHAU trên mỗi core, so với số sản phẩm thật có
//   trong products.json. Đó mới là "còn gộp" hay "đã tách".
//
// Đây là script CHẨN ĐOÁN, không sửa dữ liệu.

import { readFileSync, existsSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(join(dirname(fileURLToPath(import.meta.url)), "..", ".."));
const SRC = join(root, "src");
const STRICT = process.argv.includes("--strict");

const products = JSON.parse(readFileSync(join(SRC, "data/products.json"), "utf8"));
const statePath = join(SRC, "data/sync-state.json");
const state = existsSync(statePath) ? JSON.parse(readFileSync(statePath, "utf8")) : {};
const urls = Object.keys(state.url_lastmod || {});

/* Cùng danh sách tiền tố loại với scrape-full.mjs. Dài trước để
   "vo-goi-tua-" không bị "vo-goi-" nuốt. */
const TYPE_PREFIXES = [
  "vo-goi-tua", "vo-goi", "chan", "bo-chan-ga", "ga", "ruot-goi",
  "ruot-chan", "goi", "dem", "phu-kien", "khan",
];

/* Trang GỘP nhiều loại — không phải một sản phẩm cụ thể. */
const AGGREGATE_RE = /^(ga-va-vo-goi|bo-chan-ga|bo-ga|set-)/;
const CORE_TAIL_RE = /^[a-z]{2,6}\d{3,5}$/i;

/* Tách URL nguồn -> { type, core }. type = "" nếu không nhận ra. */
function splitUrl(url) {
  const slug = String(url || "").split("/san-pham/").pop() || "";
  const low = slug.toLowerCase();
  if (AGGREGATE_RE.test(low)) return { type: "", core: null };
  if (!CORE_TAIL_RE.test(low.split("-").pop() || "")) return { type: "", core: null };
  const core = (low.split("-").pop() || "").toUpperCase();
  let type = "";
  for (const t of TYPE_PREFIXES) {
    if (low.startsWith(t + "-")) { type = t; break; }
  }
  /* Slug không tiền tố loại (vd "epm22064") vẫn là một loại riêng. */
  if (!type) type = "_BARE";
  return { type, core };
}

/* Nhóm URL nguồn theo mã gốc -> Set các loại khác nhau. */
const coreTypes = new Map();
let skipped = 0;
for (const u of urls) {
  const { type, core } = splitUrl(u);
  if (!core) { skipped++; continue; }
  const set = coreTypes.get(core) || new Set();
  set.add(type);
  coreTypes.set(core, set);
}
const shared = [...coreTypes.entries()].filter(([, set]) => set.size > 1);

/* Mỗi sản phẩm trong data: loại của nó + core của nó. */
const byCore = new Map();
for (const p of products) {
  const { type, core } = splitUrl(p.source && p.source.url);
  if (!core) continue;
  const list = byCore.get(core) || [];
  list.push({ sku: p.sku, type });
  byCore.set(core, list);
}

/* "Đã tách" = số sản phẩm trong data >= số loại khác nhau của nguồn. */
let splitOk = 0;
const merged = [];
for (const [core, types] of shared) {
  const rows = byCore.get(core) || [];
  if (rows.length >= types.size) splitOk++;
  else merged.push({ core, want: types.size, have: rows.length, types: [...types] });
}
merged.sort((a, b) => (b.want - b.have) - (a.want - a.have));

/* SKU trùng — phải luôn bằng 0. */
const dupSku = (() => {
  const seen = new Set();
  const dup = [];
  for (const p of products) {
    const k = String(p.sku || "");
    if (seen.has(k)) dup.push(k);
    seen.add(k);
  }
  return dup;
})();

const missing = merged.reduce((n, m) => n + (m.want - m.have), 0);

console.log("=== KIỂM CHỨNG BUG GỘP NHẦM SKU ===\n");
console.log(`Sản phẩm trong data       : ${products.length}`);
console.log(`URL nguồn (sync-state)    : ${urls.length}  (bỏ qua ${skipped} URL gộp/không mã)`);
console.log(`Nhóm mã gốc dùng chung    : ${shared.length}`);
console.log(`  • đã tách đủ            : ${splitOk}`);
console.log(`  • còn gộp               : ${merged.length}`);
console.log(`Sản phẩm còn THIẾU        : ${missing}`);
console.log(`SKU trùng lặp             : ${dupSku.length}${dupSku.length ? " -> " + dupSku.slice(0, 5).join(", ") : " (tốt)"}`);

if (merged.length) {
  console.log("\n--- 10 nhóm còn thiếu nhiều nhất ---");
  for (const m of merged.slice(0, 10)) {
    console.log(`  ${m.core.padEnd(14)} ${m.have}/${m.want} SP  loại: ${m.types.join(", ")}`);
  }
  console.log("\nCác URL còn lại CHƯA cào — xem src/data/crawl-queue.json.");
  console.log("Khi cào, resolveSku() cho chúng khoá <PREFIX>-<CORE> nên sẽ tự đủ.");
}

if (missing === 0 && merged.length === 0) {
  console.log("\nKhông còn nhóm nào bị gộp — mỗi loại sản phẩm có khoá riêng.");
}

const fail = dupSku.length > 0 || (STRICT && missing > 0);
if (STRICT) {
  console.log(`\n[strict] ${fail ? "THẤT BẠI" : "ĐẠT"} — SKU trùng ${dupSku.length}, còn thiếu ${missing} sản phẩm`);
}
process.exit(fail ? 1 : 0);
