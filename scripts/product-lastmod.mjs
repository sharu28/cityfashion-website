// Writes data/generated/product-lastmod.json: slug -> date (ISO) of the latest
// commit that changed that product's entry in products.generated.json.
// The catalog has no per-product updated date, so git history is the source.
// Run after `npm run import-products` when products change; the sitemap reads
// the committed JSON, so builds never need git history.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const products = JSON.parse(readFileSync("data/generated/products.generated.json", "utf8"));
const lastmod = {};

for (const product of products) {
  const needle = '"slug": "' + product.slug + '"';
  let date = "";
  try {
    date = execFileSync(
      "git",
      ["log", "-1", "-S", needle, "--format=%cI", "--", "data/generated/products.generated.json"],
      { encoding: "utf8" },
    ).trim();
  } catch {
    date = "";
  }
  if (date) lastmod[product.slug] = date;
}

writeFileSync("data/generated/product-lastmod.json", JSON.stringify(lastmod, Object.keys(lastmod).sort(), 2) + "\n");
console.log("wrote", Object.keys(lastmod).length, "of", products.length, "product dates");
