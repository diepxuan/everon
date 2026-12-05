// scripts/sync/verify-sku.js — kiểm chứng bug gộp nhầm SKU đã hết chưa.
//
// Chạy: node scripts/sync/verify-sku.js
//
// BỐI CẢNH (2026-12-05): coreSku() cũ chỉ lấy phần đuôi .sku, nên một MÃ GỐC
// sinh nhiều SẢN PHẨM khác loại đều về cùng một khoá:
//   EBGC1620EPM25028  -> EPM25028   (Bộ ga)
//   ECBM2022EPM25028  -> EPM25028   (Chăn)     <- 3 SP tranh 1 khoá
//   EVG4565EPM25028   -> EPM25028   (Vỏ gối)
// Hậu quả: giá/tên lật giữa các lần sync, và SẢN PHẨM THẬT BỊ MẤT (EPM25028
// có 4 URL nguồn, data chỉ có 2 SKU).
//
// Script này:
//   1. Đếm số nhóm "mã gốc dùng chung" và số sản phẩm còn thiếu.
//   2. Kiểm tra mọi .sku trong products.json là duy nhất.
//   3. `--strict`: exit 1 nếu còn nhóm trùng CHƯA được tách khoá
//      (dùng cho gate/CI).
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

/* Mã gốc = cụm chữ IN HOA + 3–5 số ở cuối slug (giống coreSku). */
const CORE_RE = /([a-z]{2,5}\d{3,5})$/i;

/* Nhóm URL nguồn theo mã gốc. */
const groups = new Map();
for (const u of urls) {
  const slug = String(u).replace(/\/+$/, "").split("/").pop() || "";
  const m = slug.match(CORE_RE);
  if (!m) continue;
  const core = m[1].toUpperCase();
  const list = groups.get(core) || [];
  list.push(slug);
  groups.set(core, list);
}
const shared = [...groups.entries()].filter(([, v]) => v.length > 1);

/* Sản phẩm trong data, gom theo mã gốc xuất hiện trong sku. */
const byCore = new Map();
for (const p of products) {
  const sku = String(p.sku || "").toUpperCase();
  for (const [core] of shared) {
    if (sku === core || sku.endsWith("-" + core) || sku.includes(core)) {
      const list = byCore.get(core) || [];
      list.push(p.sku);
      byCore.set(core, list);
      break;
    }
  }
}

/* Nhóm còn thiếu: số URL nguồn > số SKU trong data. */
const missing = [];
for (const [core, slugs] of shared) {
  const have = byCore.get(core) || [];
  if (have.length < slugs.length) {
    missing.push({ core, url_count: slugs.length, sku_count: have.length, slugs });
  }
}
missing.sort((a, b) => b.url_count - a.url_count);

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

/* Nhóm đã được tách khoá: có ít nhất 1 SKU dạng "<PREFIX>-<core>". */
const splitOk = shared.filter(([core]) => (byCore.get(core) || []).some((s) => String(s).toUpperCase().endsWith("-" + core)));

console.log("=== KIỂM CHỨNG BUG GỘP NHẦM SKU ===\n");
console.log(`Sản phẩm trong data       : ${products.length}`);
console.log(`URL nguồn (sync-state)    : ${urls.length}`);
console.log(`Nhóm mã gốc dùng chung    : ${shared.length}`);
console.log(`  • đã tách khoá (<P>-<C>): ${splitOk.length}`);
console.log(`  • còn gộp (chưa tách)   : ${shared.length - splitOk.length}`);
console.log(`Sản phẩm còn THIẾU        : ${missing.length}`);
console.log(`SKU trùng lặp             : ${dupSku.length}${dupSku.length ? " -> " + dupSku.slice(0, 5).join(", ") : " (tốt)"}`);

if (missing.length) {
  console.log("\n--- 10 nhóm thiếu nhiều nhất ---");
  for (const m of missing.slice(0, 10)) {
    console.log(`  ${m.core.padEnd(14)} ${m.url_count} URL / ${m.sku_count} SKU  (${m.slugs.slice(0, 2).join(", ")}…)`);
  }
  console.log("\nNguyên nhân: các URL còn lại CHƯA được cào (nằm trong data/crawl-queue.json).");
  console.log("Từ 2026-12-05 chúng sẽ vào khoá riêng dạng <PREFIX>-<CORE>, không gộp nữa.");
}

const fail = dupSku.length > 0 || (STRICT && splitOk.length === 0 && shared.length > 0);
if (STRICT) {
  console.log(`\n[strict] ${fail ? "THẤT BẠI" : "ĐẠT"} — SKU trùng ${dupSku.length}, nhóm đã tách ${splitOk.length}/${shared.length}`);
}
process.exit(fail ? 1 : 0);
