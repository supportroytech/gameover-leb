import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const themeDir = path.join(
  root,
  "theme_export__gameoverleb-com-game-over__13OCT2026-0944pm",
);
const dataDir = path.join(root, "shopify-data");
const filesDir = path.join(dataDir, "files");
const catalogDir = path.join(dataDir, "catalog");
const previewPath = path.join(root, "local-preview", "index.html");
const storeId = "1/0651/1742/1655";
const storeOrigin = "https://gameoverleb.com";
const ua = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36";

fs.mkdirSync(filesDir, { recursive: true });
fs.mkdirSync(catalogDir, { recursive: true });
fs.mkdirSync(path.dirname(previewPath), { recursive: true });

function walkFiles(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, acc);
    else acc.push(full);
  }
  return acc;
}

function collectRefs() {
  const images = new Set();
  const videos = new Set();
  const cdn = new Set();
  const rawPattern = /shop_images\\?\/([A-Za-z0-9_.\-]+)|files\\?\/videos\\?\/([^"'\\\s]+)|https:\/\/cdn\.shopify\.com\/s\/files\/[^"'\\\s)]+/g;

  for (const file of walkFiles(themeDir)) {
    if (!/\.(json|liquid|css|js)$/.test(file)) continue;
    const text = fs.readFileSync(file, "utf8");
    for (const match of text.matchAll(rawPattern)) {
      if (match[1]) images.add(match[1]);
      else if (match[2]) videos.add(match[2].replace(/\\+$/, ""));
      else if (match[0]) cdn.add(match[0].replace(/\\+$/, ""));
    }
  }
  return { images: [...images], videos: [...videos], cdn: [...cdn] };
}

async function fetchBuffer(url) {
  const response = await fetch(url, { headers: { "User-Agent": ua }, redirect: "follow" });
  if (!response.ok) return null;
  const type = response.headers.get("content-type") || "";
  if (type.includes("text/html")) return null;
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length < 32) return null;
  return bytes;
}

async function downloadFile(name, urls) {
  const dest = path.join(filesDir, name.replace(/[\\/]/g, "_"));
  if (fs.existsSync(dest) && fs.statSync(dest).size > 32) {
    return { name, file: dest, ok: true, cached: true };
  }
  for (const url of urls) {
    try {
      const bytes = await fetchBuffer(url);
      if (!bytes) continue;
      fs.writeFileSync(dest, bytes);
      return { name, file: dest, ok: true, url, bytes: bytes.length };
    } catch {
      // try the next candidate URL
    }
  }
  return { name, file: dest, ok: false, urls };
}

async function mapPool(items, limit, worker) {
  const results = new Array(items.length);
  let index = 0;
  async function run() {
    while (index < items.length) {
      const current = index++;
      results[current] = await worker(items[current], current);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}

async function pullJsonPages(pathname) {
  const rows = [];
  for (let page = 1; page <= 40; page += 1) {
    const url = `${storeOrigin}${pathname}?limit=250&page=${page}`;
    const response = await fetch(url, { headers: { "User-Agent": ua, Accept: "application/json" } });
    if (!response.ok) break;
    const data = await response.json();
    const key = data.products ? "products" : data.collections ? "collections" : null;
    if (!key || !data[key].length) break;
    rows.push(...data[key]);
    if (data[key].length < 250) break;
  }
  return rows;
}

function homepageSections() {
  const index = JSON.parse(
    fs.readFileSync(path.join(themeDir, "templates", "index.json"), "utf8"),
  );
  const imageKey = /image|logo|icon|poster|video/i;
  return (index.order || Object.keys(index.sections)).map((id) => {
    const section = index.sections[id];
    const images = [];
    const texts = [];
    const links = [];
    const visit = (value, key = "") => {
      if (!value || typeof value !== "object") return;
      for (const [childKey, child] of Object.entries(value)) {
        if (typeof child === "string") {
          const imageName = child.match(/shop_images\/([^"\\]+)/)?.[1];
          if (imageName) images.push(imageName);
          else if (child.startsWith("shopify://")) links.push(child);
          else if (
            imageKey.test(childKey) &&
            /<(h\d|p)|^\s*</.test(child) === false &&
            child.length < 180 &&
            childKey === "text"
          ) {
            texts.push(child.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
          } else if (childKey === "text" || childKey === "heading" || childKey === "title") {
            const plain = child.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
            if (plain) texts.push(plain);
          }
        } else visit(child, childKey);
      }
    };
    visit(section);
    return {
      id,
      type: section.type,
      disabled: Boolean(section.disabled),
      collection: section.settings?.collection || "",
      images: [...new Set(images)],
      texts: [...new Set(texts)].slice(0, 6),
      links: [...new Set(links)].slice(0, 8),
    };
  });
}

function esc(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function writePreview(sections, downloaded) {
  const ok = new Set(downloaded.filter((item) => item.ok).map((item) => item.name));
  const cards = sections
    .map((section) => {
      const shots = section.images
        .map((name) => {
          if (!ok.has(name)) {
            return `<figure class="missing"><figcaption>${esc(name)}</figcaption><p>Still only on Shopify</p></figure>`;
          }
          return `<figure><img src="../shopify-data/files/${esc(name)}" alt=""><figcaption>${esc(name)}</figcaption></figure>`;
        })
        .join("");
      const copy = section.texts.map((text) => `<p>${esc(text)}</p>`).join("");
      const productNote = section.type.includes("product")
        ? `<div class="slot">Product cards are store catalog data. They are saved under shopify-data/catalog and are not rendered here.${section.collection ? ` Collection: ${esc(section.collection)}.` : ""}</div>`
        : "";
      return `<section class="${section.disabled ? "off" : ""}">
        <header><span>${esc(section.type)}</span>${section.disabled ? "<em>disabled in theme</em>" : ""}</header>
        ${copy}
        <div class="grid">${shots}</div>
        ${productNote}
      </section>`;
    })
    .join("\n");

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Game Over local design preview</title>
  <style>
    :root { color-scheme: dark; }
    body { margin: 0; font: 16px/1.45 system-ui, sans-serif; background: #0e1014; color: #f4f4f5; }
    main { width: min(1100px, calc(100% - 32px)); margin: 0 auto; padding: 32px 0 64px; }
    h1 { font-size: 28px; margin: 0 0 8px; }
    .note { color: #c4c4c8; max-width: 70ch; }
    section { margin-top: 28px; padding: 16px; border: 1px solid #2a2e36; border-radius: 12px; background: #16191f; }
    section.off { opacity: 0.55; }
    header { display: flex; justify-content: space-between; gap: 12px; color: #9aa0aa; font-size: 13px; text-transform: uppercase; letter-spacing: 0.04em; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 12px; }
    figure { margin: 0; background: #0e1014; border-radius: 8px; overflow: hidden; }
    img { width: 100%; height: 160px; object-fit: contain; background: #fff; display: block; }
    figcaption { padding: 8px; font-size: 12px; color: #b8bdc7; word-break: break-all; }
    .missing { min-height: 160px; display: grid; place-items: center; text-align: center; padding: 12px; border: 1px dashed #8a4b4b; }
    .slot { margin-top: 12px; padding: 18px; border: 1px dashed #6d7380; border-radius: 8px; color: #c4c4c8; }
  </style>
</head>
<body>
  <main>
    <h1>Local design preview</h1>
    <p class="note">This page uses only files downloaded into this project. It does not call Shopify. Product grids are left empty so you can see the design artwork separately from the catalog.</p>
    ${cards}
  </main>
</body>
</html>`;
  fs.writeFileSync(previewPath, html);
}

const refs = collectRefs();
const homepage = await fetch(`${storeOrigin}/`, { headers: { "User-Agent": ua } }).then((response) => response.text());
const homepageUrls = [...homepage.matchAll(/https:\/\/[^"'\s>]+\.(?:png|jpe?g|webp|svg|gif|woff2|mp4)[^"'\s>]*/gi)].map((match) =>
  match[0].replace(/&amp;/g, "&"),
);

const imageResults = await mapPool(refs.images, 6, (name) => {
  const known = homepageUrls.filter((url) => url.includes(name));
  return downloadFile(name, [
    ...known,
    `https://cdn.shopify.com/s/files/${storeId}/files/${encodeURIComponent(name)}`,
    `${storeOrigin}/cdn/shop/files/${encodeURIComponent(name)}`,
  ]);
});

const cdnResults = await mapPool(refs.cdn, 4, (url) => {
  const name = decodeURIComponent(url.split("/").pop().split("?")[0]);
  return downloadFile(name, [url]);
});

const videoResults = await mapPool(refs.videos, 2, (name) => {
  const known = homepageUrls.filter((url) => url.includes(name.split(".mp4")[0].slice(0, 24)));
  return downloadFile(name, [
    ...known,
    `https://cdn.shopify.com/s/files/${storeId}/files/${encodeURIComponent(name)}`,
    `${storeOrigin}/cdn/shop/videos/${encodeURIComponent(name)}`,
  ]);
});

const products = await pullJsonPages("/products.json");
const collections = await pullJsonPages("/collections.json");
fs.writeFileSync(path.join(catalogDir, "products.json"), JSON.stringify(products, null, 2));
fs.writeFileSync(path.join(catalogDir, "collections.json"), JSON.stringify(collections, null, 2));

const downloaded = [...imageResults, ...cdnResults, ...videoResults];
const manifest = {
  images: imageResults.filter((item) => item.ok).length,
  imagesMissing: imageResults.filter((item) => !item.ok).map((item) => item.name),
  videos: videoResults.filter((item) => item.ok).length,
  videosMissing: videoResults.filter((item) => !item.ok).map((item) => item.name),
  cdnFiles: cdnResults.filter((item) => item.ok).map((item) => item.name),
  products: products.length,
  collections: collections.length,
};
fs.writeFileSync(path.join(dataDir, "manifest.json"), JSON.stringify(manifest, null, 2));
writePreview(homepageSections(), downloaded);
console.log(JSON.stringify(manifest, null, 2));
