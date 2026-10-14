"""Parse a Shopify product CSV locally and download its images.

Reads the CSV without modifying it. Does not contact the Shopify Admin API
and does not change the store. Writes JSON, a URL manifest, and image files
under shopify-export/.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EXPORT_DIR = ROOT / "shopify-export"
MEDIA_DIR = EXPORT_DIR / "media" / "products"
PRODUCTS_PATH = EXPORT_DIR / "products.json"
MANIFEST_PATH = EXPORT_DIR / "media-manifest.json"

IMAGE_COLUMNS = ("Image Src", "Image Position", "Image Alt Text")
VARIANT_IMAGE_COLUMN = "Variant Image"
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
RETRIES = 4
WORKERS = 8

_write_lock = threading.Lock()


def is_variant_column(name: str) -> bool:
    return name.startswith("Option") or name.startswith("Variant ") or name == "Cost per item"


def clean(value: str | None) -> str:
    return (value or "").strip()


def load_rows(csv_path: Path) -> tuple[list[str], list[dict[str, str]]]:
    # Share the file so an editor can keep the original CSV open.
    with csv_path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        if not reader.fieldnames or "Handle" not in reader.fieldnames:
            raise SystemExit("CSV is missing a Handle column.")
        rows = list(reader)
        return list(reader.fieldnames), rows


def parse_products(fieldnames: list[str], rows: list[dict[str, str]]) -> list[dict]:
    product_columns = [
        name
        for name in fieldnames
        if name not in IMAGE_COLUMNS and name != "Handle" and not is_variant_column(name)
    ]
    variant_columns = [name for name in fieldnames if is_variant_column(name)]
    products: list[dict] = []
    current: dict | None = None

    for row in rows:
        handle = clean(row.get("Handle"))
        if not handle:
            continue
        if current is None or current["handle"] != handle:
            current = {
                "handle": handle,
                "fields": {},
                "images": [],
                "variants": [],
            }
            products.append(current)

        for name in product_columns:
            value = clean(row.get(name))
            if value and not current["fields"].get(name):
                current["fields"][name] = value

        image_src = clean(row.get("Image Src"))
        if image_src and all(image["src"] != image_src for image in current["images"]):
            current["images"].append(
                {
                    "src": image_src,
                    "position": clean(row.get("Image Position")),
                    "alt": clean(row.get("Image Alt Text")),
                    "local_file": "",
                }
            )

        variant_values = {name: clean(row.get(name)) for name in variant_columns}
        has_variant = any(
            variant_values.get(name)
            for name in ("Option1 Value", "Variant SKU", "Variant Price", "Variant Barcodes")
        )
        if has_variant:
            variant_values["local_file"] = ""
            current["variants"].append(variant_values)

    return products


def collect_urls(products: list[dict]) -> list[str]:
    found: list[str] = []
    seen: set[str] = set()
    for product in products:
        for image in product["images"]:
            url = image["src"]
            if url.startswith("http") and url not in seen:
                seen.add(url)
                found.append(url)
        for variant in product["variants"]:
            url = variant.get(VARIANT_IMAGE_COLUMN, "")
            if url.startswith("http") and url not in seen:
                seen.add(url)
                found.append(url)
    return found


def safe_filename(url: str) -> str:
    path = urllib.parse.urlparse(url).path
    name = urllib.parse.unquote(os.path.basename(path)) or "image"
    name = re.sub(r"[^A-Za-z0-9._-]+", "_", name).strip("._") or "image"
    return name[:180]


def assign_paths(urls: list[str], existing: dict[str, dict]) -> dict[str, Path]:
    used: dict[str, str] = {}
    for url, record in existing.items():
        file_name = record.get("file")
        if file_name and record.get("status") == "ok":
            used[Path(file_name).name] = url

    assigned: dict[str, Path] = {}
    for url in urls:
        previous = existing.get(url)
        if previous and previous.get("status") == "ok" and previous.get("file"):
            assigned[url] = MEDIA_DIR / Path(previous["file"]).name
            continue
        name = safe_filename(url)
        owner = used.get(name)
        if owner and owner != url:
            stem, ext = os.path.splitext(name)
            digest = hashlib.sha1(url.encode("utf-8")).hexdigest()[:8]
            name = f"{stem}-{digest}{ext}"
        used[name] = url
        assigned[url] = MEDIA_DIR / name
    return assigned


def load_manifest() -> dict[str, dict]:
    if not MANIFEST_PATH.exists():
        return {}
    try:
        data = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return {}
    return data if isinstance(data, dict) else {}


def save_manifest(manifest: dict[str, dict]) -> None:
    temporary = MANIFEST_PATH.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    os.replace(temporary, MANIFEST_PATH)


def download(url: str, destination: Path) -> tuple[str, str, int]:
    if destination.exists() and destination.stat().st_size > 32:
        return url, "ok", destination.stat().st_size

    partial = destination.with_suffix(destination.suffix + ".part")
    last_error = "download failed"
    for attempt in range(RETRIES):
        try:
            request = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "image/*,*/*"})
            with urllib.request.urlopen(request, timeout=45) as response:
                content_type = response.headers.get("Content-Type", "")
                if "text/html" in content_type:
                    raise RuntimeError("response was html")
                payload = response.read()
            if len(payload) < 32:
                raise RuntimeError("response was empty")
            partial.write_bytes(payload)
            os.replace(partial, destination)
            return url, "ok", len(payload)
        except Exception as error:
            last_error = error.__class__.__name__
            time.sleep(min(8, 2**attempt))
        finally:
            if partial.exists() and not destination.exists():
                partial.unlink(missing_ok=True)
    return url, last_error, 0


def attach_local_files(products: list[dict], manifest: dict[str, dict]) -> None:
    for product in products:
        for image in product["images"]:
            record = manifest.get(image["src"])
            if record and record.get("status") == "ok":
                image["local_file"] = record["file"]
        for variant in product["variants"]:
            record = manifest.get(variant.get(VARIANT_IMAGE_COLUMN, ""))
            if record and record.get("status") == "ok":
                variant["local_file"] = record["file"]


def main() -> None:
    parser = argparse.ArgumentParser(description="Parse a Shopify product CSV and download its images.")
    parser.add_argument("csv_path", type=Path)
    args = parser.parse_args()
    csv_path = args.csv_path.resolve()
    if not csv_path.is_file():
        raise SystemExit(f"CSV not found: {csv_path}")

    MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    fieldnames, rows = load_rows(csv_path)
    products = parse_products(fieldnames, rows)
    urls = collect_urls(products)
    manifest = load_manifest()
    paths = assign_paths(urls, manifest)

    pending = []
    for url in urls:
        destination = paths[url]
        record = manifest.get(url)
        if (
            record
            and record.get("status") == "ok"
            and destination.exists()
            and destination.stat().st_size > 32
        ):
            continue
        pending.append(url)

    completed = 0
    with ThreadPoolExecutor(max_workers=WORKERS) as pool:
        futures = [pool.submit(download, url, paths[url]) for url in pending]
        for future in as_completed(futures):
            url, status, size = future.result()
            relative = paths[url].relative_to(ROOT).as_posix()
            with _write_lock:
                manifest[url] = {"file": relative, "status": status, "bytes": size}
                completed += 1
                if completed % 50 == 0:
                    save_manifest(manifest)

    for url in urls:
        relative = paths[url].relative_to(ROOT).as_posix()
        record = manifest.get(url)
        if record and record.get("status") == "ok":
            record["file"] = relative
        elif url not in manifest:
            manifest[url] = {"file": relative, "status": "not-downloaded", "bytes": 0}

    save_manifest(manifest)
    attach_local_files(products, manifest)
    temporary = PRODUCTS_PATH.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(products, indent=2), encoding="utf-8")
    os.replace(temporary, PRODUCTS_PATH)

    variant_count = sum(len(product["variants"]) for product in products)
    success = sum(1 for url in urls if manifest.get(url, {}).get("status") == "ok")
    failed = len(urls) - success
    print(f"products: {len(products)}")
    print(f"variants: {variant_count}")
    print(f"unique_images: {len(urls)}")
    print(f"successful_downloads: {success}")
    print(f"failures: {failed}")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        sys.exit(130)
