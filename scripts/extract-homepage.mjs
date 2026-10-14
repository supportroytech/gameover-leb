import fs from "node:fs";

const html = await (
  await fetch("https://gameoverleb.com/", { headers: { "User-Agent": "Mozilla/5.0" } })
).text();
const urls = [
  ...new Set(
    [...html.matchAll(/https:[^"'\\\s>]+\.(?:mp4|webm|jpg|jpeg|png|webp)[^"'\\\s>]*/gi)].map((match) =>
      match[0].replaceAll("&amp;", "&"),
    ),
  ),
];
fs.writeFileSync(
  "scripts/live-media-urls.txt",
  urls.filter((url) => /mp4|video|files\//i.test(url)).slice(0, 80).join("\n"),
);

const products = JSON.parse(fs.readFileSync("shopify-export/products.json", "utf8"));
const byHandle = new Map(products.map((product) => [product.handle, product]));

async function collectionProducts(handle, limit) {
  const response = await fetch(
    `https://gameoverleb.com/collections/${handle}/products.json?limit=${limit}`,
    { headers: { "User-Agent": "Mozilla/5.0" } },
  );
  const data = await response.json();
  return data.products.map((product) => {
    const local = byHandle.get(product.handle);
    const image =
      local?.images?.[0]?.local_file ||
      local?.variants?.[0]?.local_file ||
      "";
    const variant = product.variants?.[0] || {};
    return {
      handle: product.handle,
      title: product.title,
      price: variant.price,
      compare: variant.compare_at_price,
      image,
      available: variant.available,
    };
  });
}

const home = {
  ps4: await collectionProducts("playstation-4", 6),
  ps5: await collectionProducts("playstation-5", 12),
};
fs.writeFileSync("site/data/home-products.json", JSON.stringify(home, null, 2));
console.log(
  "ps4",
  home.ps4.length,
  "with-image",
  home.ps4.filter((item) => item.image).length,
  "ps5",
  home.ps5.length,
  "with-image",
  home.ps5.filter((item) => item.image).length,
);
