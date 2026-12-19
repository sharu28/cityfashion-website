// Makes one share.jpg per product, for WhatsApp and Facebook link previews.
// WhatsApp often shows no picture for WebP, so each style gets a 1200x630 JPEG:
// the cover photo whole in the middle, on a soft blurred copy of itself.
// Runs after the importer (npm run import-products). Skips files that are already up to date.

import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = path.join(root, "public");
const generatedPath = path.join(root, "data/generated/products.generated.json");

export const SHARE_WIDTH = 1200;
export const SHARE_HEIGHT = 630;
export const SHARE_FILE = "share.jpg";

async function mtime(file) {
  try {
    return (await stat(file)).mtimeMs;
  } catch {
    return null;
  }
}

async function makeShareImage(source, target) {
  const background = await sharp(source)
    .resize(SHARE_WIDTH, SHARE_HEIGHT, { fit: "cover" })
    .blur(40)
    .modulate({ brightness: 1.05, saturation: 0.8 })
    .toBuffer();

  const photo = await sharp(source)
    .resize({ height: SHARE_HEIGHT, width: SHARE_WIDTH, fit: "inside" })
    .toBuffer();

  await sharp(background)
    .composite([{ input: photo, gravity: "center" }])
    .jpeg({ quality: 80, mozjpeg: true })
    .toFile(target);
}

async function main() {
  const data = JSON.parse(await readFile(generatedPath, "utf8"));
  const products = Array.isArray(data) ? data : data.products;
  let made = 0;
  let skipped = 0;

  for (const product of products) {
    const cover = product.images?.[0];
    if (!cover || !cover.startsWith("/products/")) continue;

    const source = path.join(publicDir, cover);
    const target = path.join(publicDir, "products", product.slug, SHARE_FILE);
    const sourceTime = await mtime(source);
    if (sourceTime === null) {
      console.warn(`share image: missing cover ${cover}`);
      continue;
    }
    const targetTime = await mtime(target);
    if (targetTime !== null && targetTime >= sourceTime) {
      skipped += 1;
      continue;
    }

    await makeShareImage(source, target);
    made += 1;
  }

  console.log(`share images: ${made} made, ${skipped} already up to date`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
