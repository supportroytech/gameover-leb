import fs from "node:fs";

const products = JSON.parse(fs.readFileSync("shopify-export/products.json", "utf8"));
const slim = [];
for (const product of products) {
  const status = (product.fields.Status || "active").toLowerCase();
  const published = (product.fields.Published || "true").toLowerCase();
  if (status === "draft" || published === "false") continue;
  const variant = product.variants[0] || {};
  const html = product.fields["Body (HTML)"] || "";
  const blurb = html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 280);
  slim.push({
    handle: product.handle,
    title: product.fields.Title || product.handle,
    price: variant["Variant Price"] || "",
    compare: variant["Variant Compare At Price"] || "",
    image: product.images[0]?.local_file || variant.local_file || "",
    type: product.fields.Type || "",
    blurb,
  });
}
fs.mkdirSync("site/data", { recursive: true });
fs.writeFileSync("site/data/catalog.json", JSON.stringify(slim));
console.log("catalog", slim.length);
