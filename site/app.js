const FILES = "../shopify-data/files/";
const ANNOUNCEMENTS = [
  "🎧 Welcome to Game Over",
  "🖱 Free Delivery on orders over $100",
  "⌨️ Shop our latest collection",
  "🎧 Welcome to our store",
];
const MENU = [
  { title: "Used Section", children: [["Used Consoles", "used-consoles"], ["Used PS5 Games", "ps5-games-used"], ["Used PS4 Games", "used-ps4-games"]] },
  { title: "Trade & Repair", href: "page.html?name=trade" },
  { title: "PlayStation 5", children: [["Ps5 Games", "ps5-games"], ["Ps5 Controllers", "ps5-controllers"], ["Ps5 Consoles", "ps5-consoles"], ["Ps5 Accessories", "ps5-accessories"]] },
  { title: "PlayStation 4", children: [["Ps4 Games", "ps4-games"], ["Ps4 Controllers", "ps4-controllers"], ["Ps4 Accessories", "ps4-accessories"]] },
  { title: "Nintendo Switch", children: [["Nintendo Accessories", "nintendo-accessories"], ["Nintendo Consoles", "nintendo-consoles"], ["Nintendo Controllers", "nintendo-controllers"], ["Nintendo Games", "nintendo-games"]] },
  { title: "Nintendo Switch 2", children: [["Consoles", "nintendo-switch-2-consoles"], ["Accessories", "nintendo-switch-2-accessories"], ["Games", "nintendo-switch-2-games"]] },
  { title: "Xbox", children: [["Xbox Accessories", "xbox-accessories"], ["Xbox Controllers", "xbox-controllers"], ["Xbox Consoles", "xbox-consoles"]] },
  { title: "Oculus Quest", children: [["Accessories", "oculus-quest-accessories"], ["Consoles", "oculus-quest-consoles"]] },
  { title: "Steam Deck", children: [["Steam Deck", "steam-deck"], ["Accessories", "steam-deck-accessories"]] },
  { title: "Gaming Section", children: [["Gaming Accessories", "gaming-accessories"], ["Gaming Bundles", "gaming-bundles"], ["Gaming Chairs and Desks", "gaming-chairs-and-desks"], ["Gaming Headsets", "gaming-headsets"], ["Gaming Keyboards", "gaming-keyboards"], ["Gaming Mice", "gaming-mice"], ["Microphones and Webcams", "gaming-microphones-and-webcams"], ["Gaming Screens", "gaming-screens"], ["All Gaming", "gaming-section"]] },
  { title: "Steering Wheels and Gears", href: "collection.html?handle=steering-wheels-and-gears" },
  { title: "UPS and Power banks", href: "collection.html?handle=ups-and-power-banks" },
  { title: "Tp link Routers", href: "collection.html?handle=tp-link-routers" },
  { title: "Govee Lighting and More", href: "collection.html?handle=govee-lighting-and-more" },
  { title: "Electronics and More", href: "collection.html?handle=electronics-and-more" },
  { title: "Icon Lights", href: "collection.html?handle=icon-lights" },
  { title: "Collectors", href: "collection.html?handle=collectors_section" },
  { title: "Memory Cards, USB, SSD and Hard Disks", href: "collection.html?handle=memory-cards-usb-ssd-and-hard-disks" },
  { title: "Speakers", href: "collection.html?handle=speakers" },
];
const GROUPS = {
  "ps4-games": ["Ps4 Games"],
  "used-ps4-games": ["ps4 games used"],
  "ps5-games": ["Ps5 Games"],
  "ps5-games-used": ["ps5 games used"],
  "ps4-controllers": ["Ps4 Controllers"],
  "ps4-accessories": ["Ps4 Accessories"],
  "ps5-controllers": ["Ps5 Controllers"],
  "ps5-consoles": ["Ps5 Consoles"],
  "ps5-accessories": ["Ps5 Accessories"],
  "nintendo-games": ["Nintendo Games"],
  "nintendo-accessories": ["Nintendo Accessories"],
  "nintendo-consoles": ["Nintendo Consoles"],
  "nintendo-controllers": ["Nintendo Controllers"],
  "nintendo-switch-2-games": ["Nintendo Switch 2 Games"],
  "nintendo-switch-2-accessories": ["Nintendo Switch 2 Accessories"],
  "nintendo-switch-2-consoles": ["Nintendo switch 2"],
  "xbox-accessories": ["Xbox Accessories"],
  "xbox-controllers": ["Xbox Controllers"],
  "xbox-consoles": ["Xbox Consoles"],
  "oculus-quest-accessories": ["Oculus Quest Accessories"],
  "oculus-quest-consoles": ["Oculus Quest Consoles"],
  "steam-deck": ["Steam Deck"],
  "steam-deck-accessories": ["Steam Deck Accessories"],
  "gaming-accessories": ["Gaming Accessories"],
  "gaming-bundles": ["Gaming Bundles"],
  "gaming-chairs-and-desks": ["Gaming Chairs and DesksGaming Chairs and Desks"],
  "gaming-headsets": ["Gaming Headsets"],
  "gaming-keyboards": ["Gaming Keyboards"],
  "gaming-mice": ["Gaming Mice"],
  "gaming-microphones-and-webcams": ["Gaming Microphones and Webcams"],
  "gaming-screens": ["Gaming screens"],
  "steering-wheels-and-gears": ["Steering Wheels and Gears"],
  "ups-and-power-banks": ["UPS and Power banks"],
  "tp-link-routers": ["Tp link Routers"],
  "govee-lighting-and-more": ["Govee Lighting and More"],
  "electronics-and-more": ["Electronics and More"],
  "icon-lights": ["Icon Lights"],
  collectors_section: ["Collector’s Section"],
  "memory-cards-usb-ssd-and-hard-disks": ["Memory Cards, Usb, SSD and Hard Disks"],
  speakers: ["Speakers"],
};
GROUPS["playstation-4"] = ["Ps4 Games", "ps4 games used", "Ps4 Controllers", "Ps4 Accessories"];
GROUPS["playstation-5"] = ["Ps5 Games", "ps5 games used", "Ps5 Controllers", "Ps5 Consoles", "Ps5 Accessories"];
GROUPS["nintendo-switch"] = ["Nintendo Games", "Nintendo Accessories", "Nintendo Consoles", "Nintendo Controllers"];
GROUPS["xbox"] = ["Xbox Accessories", "Xbox Controllers", "Xbox Consoles"];
GROUPS["oculus-quest"] = ["Oculus Quest Accessories", "Oculus Quest Consoles"];
GROUPS["gaming-section"] = ["Gaming Accessories", "Gaming Bundles", "Gaming Chairs and DesksGaming Chairs and Desks", "Gaming Headsets", "Gaming Keyboards", "Gaming Mice", "Gaming Microphones and Webcams", "Gaming screens"];
GROUPS["used-consoles"] = ["Ps5 Consoles", "Xbox Consoles", "Nintendo Consoles"];

const TITLES = {
  all: "Shop All",
  "playstation-4": "PlayStation 4",
  "playstation-5": "PlayStation 5",
};

let catalogPromise;
let announceIndex = 0;

function file(name) { return FILES + encodeURIComponent(name).replaceAll("%2F", "/"); }
function media(path) {
  if (!path) return "assets/mark.png";
  const relative = path.startsWith("../") || path.startsWith("assets/") || path.startsWith("media/") ? path : `../${path}`;
  return relative.split("/").map((part) => part === ".." ? part : encodeURIComponent(part)).join("/");
}
function money(value) {
  const amount = Number(value);
  return Number.isFinite(amount) && value !== "" ? `$${amount.toFixed(2)}` : "";
}
function loadCatalog() {
  catalogPromise ||= fetch("data/catalog.json").then((response) => response.json());
  return catalogPromise;
}
function cart() { return JSON.parse(localStorage.getItem("gameover-cart") || "[]"); }
function saveCart(items) {
  localStorage.setItem("gameover-cart", JSON.stringify(items));
  paintCart();
}
function addProduct(product) {
  const items = cart();
  const existing = items.find((item) => item.handle === product.handle);
  if (existing) existing.qty += 1;
  else items.push({ handle: product.handle, title: product.title, price: product.price, image: product.image, qty: 1 });
  saveCart(items);
}
function collectionProducts(all, handle) {
  if (!handle || handle === "all") return all;
  const types = GROUPS[handle];
  if (!types) return all.filter((product) => product.type.toLowerCase() === decodeURIComponent(handle).toLowerCase());
  const wanted = new Set(types.map((type) => type.toLowerCase()));
  return all.filter((product) => wanted.has(product.type.toLowerCase()));
}
function card(product) {
  const compare = Number(product.compare);
  const price = Number(product.price);
  const onSale = compare > price;
  return `<article class="card">
    ${onSale ? '<span class="sale">Sale</span>' : ""}
    <a href="product.html?handle=${encodeURIComponent(product.handle)}">
      <img src="${media(product.image)}" alt="">
      <h3>${escapeHtml(product.title)}</h3>
    </a>
    <div class="price">${onSale ? `<s>${money(product.compare)}</s>` : ""}<b>${money(product.price)}</b></div>
    <button class="add" data-add="${escapeHtml(product.handle)}">Add</button>
  </article>`;
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}
function paintCards(selector, products) {
  const node = document.querySelector(selector);
  if (node) node.innerHTML = products.map(card).join("");
}
function paintCart() {
  const items = cart();
  const count = items.reduce((sum, item) => sum + item.qty, 0);
  document.querySelectorAll("[data-cart-count]").forEach((node) => { node.textContent = String(count); });
  const list = document.querySelector("[data-cart-lines]");
  if (!list) return;
  const total = items.reduce((sum, item) => sum + Number(item.price || 0) * item.qty, 0);
  list.innerHTML = items.length
    ? items.map((item) => `<div class="cart-line"><img src="${media(item.image)}" alt=""><div><strong>${escapeHtml(item.title)}</strong><p>${money(item.price)} × ${item.qty}</p></div><button data-remove="${escapeHtml(item.handle)}">Remove</button></div>`).join("")
    : "<p>Your cart is empty</p>";
  const totalNode = document.querySelector("[data-cart-total]");
  if (totalNode) totalNode.textContent = money(total);
}
function bindAdds(root = document) {
  root.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-add]");
    if (!button) return;
    const all = await loadCatalog();
    const product = all.find((item) => item.handle === button.dataset.add);
    if (!product) return;
    addProduct(product);
    button.textContent = "Added";
    button.classList.add("is-added");
  });
}
function fillMenu() {
  const menu = document.querySelector("[data-menu]");
  if (!menu) return;
  menu.innerHTML = MENU.map((item) => {
    if (item.href) return `<a href="${item.href}">${item.title}</a>`;
    const links = item.children.map(([label, handle]) => `<a href="collection.html?handle=${handle}">${label}</a>`).join("");
    return `<details><summary>${item.title}</summary>${links}</details>`;
  }).join("");
}
function showAnnounce() {
  const node = document.querySelector("[data-announce]");
  if (node) node.textContent = ANNOUNCEMENTS[announceIndex % ANNOUNCEMENTS.length];
}
function initChrome() {
  fillMenu();
  paintCart();
  showAnnounce();
  setInterval(() => { announceIndex += 1; showAnnounce(); }, 3500);
  document.querySelectorAll("[data-announce-prev]").forEach((button) => button.addEventListener("click", () => { announceIndex -= 1; showAnnounce(); }));
  document.querySelectorAll("[data-announce-next]").forEach((button) => button.addEventListener("click", () => { announceIndex += 1; showAnnounce(); }));
  const toggle = (selector) => document.querySelector(selector)?.classList.toggle("open");
  document.querySelector("[data-open-menu]")?.addEventListener("click", () => toggle("[data-drawer-menu]"));
  document.querySelector("[data-open-cart]")?.addEventListener("click", () => toggle("[data-drawer-cart]"));
  document.querySelectorAll("[data-open-search]").forEach((button) => button.addEventListener("click", () => toggle("[data-search]")));
  document.querySelectorAll("[data-close]").forEach((node) => node.addEventListener("click", (event) => {
    if (event.target === node || event.target.closest("[data-close-button]")) node.classList.remove("open");
  }));
  document.addEventListener("click", (event) => {
    const remove = event.target.closest("[data-remove]");
    if (!remove) return;
    saveCart(cart().filter((item) => item.handle !== remove.dataset.remove));
  });
  const search = document.querySelector("[data-search-input]");
  search?.addEventListener("input", async () => {
    const query = search.value.trim().toLowerCase();
    const results = document.querySelector("[data-search-results]");
    if (!results) return;
    if (query.length < 2) { results.innerHTML = ""; return; }
    const matches = (await loadCatalog()).filter((product) => product.title.toLowerCase().includes(query)).slice(0, 8);
    results.innerHTML = matches.map((product) => `<a href="product.html?handle=${encodeURIComponent(product.handle)}">${escapeHtml(product.title)} — ${money(product.price)}</a>`).join("") || "<p>No matches</p>";
  });
  const header = document.querySelector(".site-header");
  if (header && document.body.dataset.page === "home") {
    const onScroll = () => header.classList.toggle("is-stuck", window.scrollY > 80);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }
  document.querySelector("[data-scroll]")?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-dir]");
    const row = document.querySelector(button?.dataset.row || "");
    if (!button || !row) return;
    row.scrollBy({ left: Number(button.dataset.dir) * 460, behavior: "smooth" });
  });
  const compare = document.querySelector("[data-compare]");
  compare?.addEventListener("input", () => {
    document.querySelector(".compare .after").style.clipPath = `inset(0 0 0 ${compare.value}%)`;
  });
  setTimeout(() => document.querySelector(".loader")?.classList.add("hide"), 900);
}
async function initHome() {
  const home = await fetch("data/home-products.json").then((response) => response.json());
  paintCards("[data-ps4]", home.ps4);
  paintCards("[data-ps5]", home.ps5);
}
async function initCollection() {
  const params = new URLSearchParams(location.search);
  const handle = params.get("handle") || "all";
  const page = Math.max(1, Number(params.get("page") || 1));
  const all = collectionProducts(await loadCatalog(), handle);
  const size = 24;
  const slice = all.slice((page - 1) * size, page * size);
  const rawTitle = TITLES[handle] || handle.replaceAll("-", " ").replaceAll("_", " ");
  const title = rawTitle.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
  document.querySelector("[data-collection-title]").textContent = title;
  document.querySelector("[data-collection-count]").textContent = `${all.length} products`;
  paintCards("[data-catalog]", slice);
  const pages = Math.ceil(all.length / size);
  const pager = document.querySelector("[data-pager]");
  pager.innerHTML = Array.from({ length: pages }, (_, index) => {
    const number = index + 1;
    return `<a class="btn" href="collection.html?handle=${encodeURIComponent(handle)}&page=${number}">${number}</a>`;
  }).slice(0, 12).join("");
}
async function initProduct() {
  const handle = new URLSearchParams(location.search).get("handle");
  const product = (await loadCatalog()).find((item) => item.handle === handle);
  const root = document.querySelector("[data-product]");
  if (!product) { root.innerHTML = "<p>This product is not in the local catalog.</p>"; return; }
  document.title = `${product.title} · Game Over`;
  const onSale = Number(product.compare) > Number(product.price);
  root.innerHTML = `<img src="${media(product.image)}" alt=""><div><p>${escapeHtml(product.type)}</p><h1>${escapeHtml(product.title)}</h1><div class="price">${onSale ? `<s>${money(product.compare)}</s>` : ""}<b>${money(product.price)}</b></div><p>${escapeHtml(product.blurb || "")}</p><button class="btn pink" data-add="${escapeHtml(product.handle)}">Add to cart</button></div>`;
}
async function initPage() {
  const name = new URLSearchParams(location.search).get("name");
  const pages = {
    trade: ["Trade & Repair", "Bring your console or controller to Game Over in Hamra. Call 03 44 03 87 or email info@gameoverleb.com."],
    contact: ["Contact", "info@gameoverleb.com · 03 44 03 87 · Hamra Street, Nehme Yafet, Beirut, Lebanon."],
    privacy: ["Privacy Policy", "This is a local replica of the store. It keeps the cart in this browser only and does not send orders anywhere."],
  };
  const [title, body] = pages[name] || ["Game Over", "Page not found in the local replica."];
  document.querySelector("[data-page-title]").textContent = title;
  document.querySelector("[data-page-body]").textContent = body;
}

bindAdds();
initChrome();
const page = document.body.dataset.page;
if (page === "home") initHome();
if (page === "collection") initCollection();
if (page === "product") initProduct();
if (page === "page") initPage();
