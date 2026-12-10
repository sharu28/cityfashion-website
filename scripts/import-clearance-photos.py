"""Export approved clearance photos without changing originals or inventing product facts."""
import argparse
import hashlib
import json
from pathlib import Path

from PIL import Image, ImageOps, ImageStat, UnidentifiedImageError


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, required=True)
    parser.add_argument("--known-matches", type=Path)
    parser.add_argument("--audit", type=Path, required=True, help="Private source-to-export audit outside public/")
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    destination = root / "public/products/clearance-tv"
    destination.mkdir(parents=True, exist_ok=True)
    catalog = json.loads((root / "data/generated/products.generated.json").read_text(encoding="utf-8"))
    names = json.loads((root / "data/clearance-photo-names.json").read_text(encoding="utf-8"))
    by_code = {str(p["id"]): p for p in catalog}
    known = {}
    if args.known_matches:
        for match in json.loads(args.known_matches.read_text(encoding="utf-8")):
            parts = Path(match["match"]).parts
            index = parts.index("products")
            product = by_code.get(parts[index + 1])
            if product:
                known[Path(match["tv"]).name] = product
    seen = set()
    prior = json.loads(args.audit.read_text(encoding="utf-8")) if args.audit.exists() else []
    prior_refs = {p["pixel_sha256"]: p["reference"] for p in prior}
    next_ref = max((int(p["reference"].removeprefix("TV")) for p in prior), default=0)
    exported, audit = [], []
    for source in sorted(args.source.iterdir(), key=lambda f: f.name.lower()):
        if source.suffix.lower() not in {".png", ".jpg", ".jpeg", ".webp", ".avif"}:
            continue
        try:
            opened = Image.open(source)
            opened.load()
        except (UnidentifiedImageError, OSError):
            print(f"Skipped unreadable photo: {source.name}")
            continue
        with opened as original:
            image = ImageOps.exif_transpose(original).convert("RGB")
            digest = hashlib.sha256(str(image.size).encode() + image.tobytes()).hexdigest()
            if digest in seen:
                continue
            seen.add(digest)
            if max(ImageStat.Stat(image.resize((64, 64))).stddev) < 2:
                continue
            ref = prior_refs.get(digest)
            if ref is None:
                next_ref += 1
                ref = f"TV{next_ref:03}"
            image.thumbnail((1200, 1600), Image.Resampling.LANCZOS)
            target = destination / f"{ref.lower()}.webp"
            image.save(target, "WEBP", quality=82, method=5)
            entry = {"reference": ref, "image": f"/products/clearance-tv/{target.name}", "width": image.width, "height": image.height}
            product = known.get(source.name)
            if product:
                entry.update(productTitle=product["title"], productUrl=f"/products/{product['slug']}")
            if ref not in names:
                raise ValueError(f"Review the garment name for {ref} before publishing")
            entry["displayName"] = names[ref]
            exported.append(entry)
            audit.append({"reference": ref, "source": str(source.resolve()), "pixel_sha256": digest, "export": entry["image"], "confirmedProductUrl": entry.get("productUrl")})
    exported.sort(key=lambda p: int(p["reference"].removeprefix("TV")))
    data = root / "data/clearance-photos.json"
    data.write_text(json.dumps(exported, indent=2) + "\n", encoding="utf-8")
    args.audit.parent.mkdir(parents=True, exist_ok=True)
    args.audit.write_text(json.dumps(audit, indent=2), encoding="utf-8")
    print(f"Exported {len(exported)} photos; {sum(bool(p.get('productUrl')) for p in exported)} matched to catalog pictures. Originals preserved.")


if __name__ == "__main__":
    main()
