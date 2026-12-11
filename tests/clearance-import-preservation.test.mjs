import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import sharp from "sharp";

test("regular catalog import preserves the separate clearance collection and still removes stale SKUs", async () => {
  const testRoot = fs.mkdtempSync(path.join(os.tmpdir(), "city-fashion-clearance-import-"));
  const website = path.join(testRoot, "website");
  const source = path.join(testRoot, "products", "123");
  const product = { id: "123", sourceFolder: "123", slug: "style-123", title: "Style 123", category: "frocks", startingPrice: "Ask price", unitPriceLkr: null, moq: "6 pcs", description: "Frock", colors: [], images: [], merchandisingLane: "standard" };
  try {
    for (const dir of [source, path.join(website, "data/generated"), path.join(website, "public/products/clearance"), path.join(website, "public/products/stale-sku")]) fs.mkdirSync(dir, { recursive: true });
    await sharp({ create: { width: 20, height: 30, channels: 3, background: "red" } }).png().toFile(path.join(source, "front.png"));
    fs.writeFileSync(path.join(website, "data/generated/products.generated.json"), JSON.stringify([product]));
    fs.writeFileSync(path.join(website, "data/product-overrides.json"), JSON.stringify({ "123": { title: "Style 123", slug: "style-123", category: "frocks", startingPrice: "Ask price", moq: "6 pcs", description: "Frock", colors: [], publicationStatus: "published", odooSyncMode: "website-only" } }));
    fs.writeFileSync(path.join(website, "public/products/clearance/checked-frock-1.webp"), "preserve-approved-photo");
    fs.writeFileSync(path.join(website, "public/products/stale-sku/old.webp"), "stale");
    const importer = fileURLToPath(new URL("../scripts/import-products.mjs", import.meta.url));
    const result = spawnSync(process.execPath, [importer], { cwd: website, encoding: "utf8", env: { ...process.env, CLOUDINARY_CLOUD_NAME: "", CLOUDINARY_API_KEY: "", CLOUDINARY_API_SECRET: "" } });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(fs.readFileSync(path.join(website, "public/products/clearance/checked-frock-1.webp"), "utf8"), "preserve-approved-photo");
    assert.equal(fs.existsSync(path.join(website, "public/products/stale-sku")), false);
    assert.equal(JSON.parse(fs.readFileSync(path.join(website, "data/generated/products.generated.json"), "utf8"))[0].id, "123");
  } finally {
    const relative = path.relative(os.tmpdir(), testRoot);
    assert.ok(relative.startsWith("city-fashion-clearance-import-") && !relative.includes(path.sep));
    fs.rmSync(testRoot, { recursive: true, force: true });
  }
});
