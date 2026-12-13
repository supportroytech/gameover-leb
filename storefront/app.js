const FILES = "../shopify-data/files/";
const DELIVERY_FEE = 5;
let ANNOUNCEMENTS = [
  "🎧 Welcome to Game Over",
  "⌨️ Shop our latest collection",
  "🎧 Welcome to our store",
];
const MENU = [
  { title: "Used Section", children: [["Used PS5 Games", "ps5-games-used"], ["Used PS4 Games", "used-ps4-games"], ["Used Consoles", "used-consoles"]] },
  { title: "PlayStation 5", children: [["Ps5 Games", "ps5-games"], ["Ps5 Consoles", "ps5-consoles"], ["Ps5 Controllers", "ps5-controllers"], ["Ps5 Accessories", "ps5-accessories"]] },
  { title: "PlayStation 4", children: [["Ps4 Games", "ps4-games"], ["Ps4 Controllers", "ps4-controllers"], ["Ps4 Accessories", "ps4-accessories"]] },
  { title: "Nintendo Switch", children: [["Nintendo Games", "nintendo-games"], ["Nintendo Consoles", "nintendo-consoles"], ["Nintendo Controllers", "nintendo-controllers"], ["Nintendo Accessories", "nintendo-accessories"]] },
  { title: "Nintendo Switch 2", children: [["Games", "nintendo-switch-2-games"], ["Consoles", "nintendo-switch-2-consoles"], ["Accessories", "nintendo-switch-2-accessories"]] },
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
  { title: "Trade & Repair", href: "page.html?name=trade" },
  { title: "Collectors", href: "collection.html?handle=collectors_section" },
  { title: "Memory Cards, USB, SSD and Hard Disks", href: "collection.html?handle=memory-cards-usb-ssd-and-hard-disks" },
  { title: "Speakers", href: "collection.html?handle=speakers" },
];
const NEW_RELEASE_HANDLES = [
  "grand-theft-auto-vi",
  "fc27-ps5",
  "marvel-wolverine-ps5",
  "the-blood-of-dawnwalker-playstation-5",
  "onimusha-way-of-the-sword-playstation-5",
];
const FEATURED_PRODUCT_HANDLES = [
  "gta-5",
  "the-witcher-3-wild-hunt",
  "assassins-creed-valhalla",
  "watch-dogs-2",
  "uncharted-collection",
  "ufc-4",
  "ufc-3",
  "titan-fall-2",
  "the-crew-motorfest",
  "call-of-duty-modern-warfare-4",
];
const NINTENDO_SWITCH_HANDLES = [
  "nintendo-switch-oled-neon-console",
  "nintendo-switch-oled-black-white-console",
  "nintendo-switch-oled-pokemon-scarlet-violet-edition",
  "nintendo-switch-lite-console",
  "mario-kart-deluxe",
  "the-legend-of-zelda-breath-of-the-wild",
  "the-legend-of-zelda-tears-of-the-kingdom",
  "mario-super-mario-odyssey",
  "animal-crossing",
  "mario-super-smash-bros-ultimate",
];
const FEATURED_USED_CONSOLE_HANDLES = [
  "ps5-fat-used",
  "ps5-slim-used",
  "ps5-slim-ghost-of-yotei-gold-used",
  "ps4-fat-used",
  "ps4-slim-used",
  "ps4-pro-used",
  "xbox-series-x-1tb-used",
  "xbox-series-s-500gb-used",
  "xbox-series-s-black-1-tb-used",
  "oculus-meta-quest-3-512gb-used",
  "meta-quest-3s-256gb-used",
  "meta-quest-3-s-128-gb-used",
  "meta-quest-3-elite-strap-used",
  "nintendo-switch-oled-neon-console",
];

const TITLES = {
  all: "Shop All",
  "playstation-4": "PlayStation 4",
  "playstation-5": "PlayStation 5",
  "used-consoles": "Used Consoles",
  "nintendo-switch": "Nintendo Switch",
};

let announceIndex = 0;

function file(name) { return FILES + encodeURIComponent(name).replaceAll("%2F", "/"); }
function media(path) {
  if (!path) return "assets/mark.webp";
  if (/^https?:\/\//.test(path) || path.startsWith("/")) return path;
  const relative = path.startsWith("../") || path.startsWith("assets/") || path.startsWith("media/") ? path : `../${path}`;
  return relative.split("/").map((part) => part === ".." ? part : encodeURIComponent(part)).join("/");
}
function money(value) {
  const amount = Number(value);
  return Number.isFinite(amount) && value !== "" ? `$${amount.toFixed(2)}` : "";
}
function sectionQuery(options) {
  const params = new URLSearchParams();
  params.set("handle", options.handle || "all");
  params.set("page", String(options.page || 1));
  if (options.q) params.set("q", options.q);
  if (options.min) params.set("min", options.min);
  if (options.max) params.set("max", options.max);
  if (options.released) params.set("released", options.released);
  return params;
}
async function loadHandles(handles, pair = false) {
  const unique = [...new Set(handles.filter(Boolean))];
  if (!unique.length) return [];
  const chunks = [];
  for (let index = 0; index < unique.length; index += 40) chunks.push(unique.slice(index, index + 40));
  try {
    const lists = await Promise.all(chunks.map(async (chunk) => {
      const params = new URLSearchParams({ handles: chunk.join(",") });
      if (pair) params.set("pair", "1");
      const response = await fetch(`/api/catalog?${params}`, { cache: "no-store" });
      if (!response.ok) throw new Error("catalog");
      const data = await response.json();
      if (!Array.isArray(data.products)) throw new Error("catalog");
      return data.products;
    }));
    return lists.flat();
  } catch {
    return [];
  }
}
async function loadSection(options) {
  const params = sectionQuery(options);
  try {
    const response = await fetch(`/api/catalog?${params}`, { cache: "no-store" });
    if (!response.ok) throw new Error("catalog");
    const data = await response.json();
    if (!Array.isArray(data.products)) throw new Error("catalog");
    return {
      products: data.products,
      total: data.total == null ? null : Number(data.total) || 0,
      page: Number(data.page) || 1,
      pages: Number(data.pages) || 0,
      more: Boolean(data.more),
    };
  } catch {
    return { products: [], total: null, page: Math.max(1, Number(options.page || 1)), pages: 0, more: false };
  }
}
let settingsPromise;
function loadSettings() {
  settingsPromise ||= fetch("/api/settings").then((response) => response.ok ? response.json() : { settings: {} }).then((data) => data.settings || {}).catch(() => ({}));
  return settingsPromise;
}
async function currentUser() {
  const response = await fetch("/api/auth/me");
  if (!response.ok) return null;
  const data = await response.json();
  return data.user;
}
function cart() { return JSON.parse(localStorage.getItem("gameover-cart") || "[]"); }
function saveCart(items) {
  localStorage.setItem("gameover-cart", JSON.stringify(items));
  paintCart();
}
function addProduct(product) {
  const items = cart();
  const existing = items.find((item) => item.handle === product.handle);
  if (existing) {
    existing.qty += 1;
    existing.price = product.price;
    existing.title = product.title;
    existing.image = product.image;
  } else items.push({ handle: product.handle, title: product.title, price: product.price, image: product.image, qty: 1 });
  saveCart(items);
}
async function syncCartPrices() {
  const items = cart();
  if (!items.length) return;
  const products = await loadHandles(items.map((item) => item.handle));
  const byHandle = new Map(products.map((product) => [product.handle, product]));
  let changed = false;
  for (const item of items) {
    const product = byHandle.get(item.handle);
    if (!product || String(item.price) === String(product.price)) continue;
    item.price = product.price;
    item.title = product.title;
    item.image = product.image;
    changed = true;
  }
  if (changed) saveCart(items);
}
function handleList(value, fallback) {
  const handles = String(value || "").split(/[\s,]+/).filter(Boolean);
  return handles.length ? handles : fallback;
}
function listingKey(product) {
  return String(product.title || "")
    .toLowerCase()
    .replace(/used/g, " ")
    .replace(/\b(ps4|ps5|playstation)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
function isUsedListing(product) {
  const type = String(product.type || "").toLowerCase();
  const title = String(product.title || "").toLowerCase();
  const handle = String(product.handle || "").toLowerCase();
  return type.includes("used") || /\bused\b/.test(title) || /-used(?:-\d+)?$/.test(handle);
}
function pairIndex(catalog) {
  const map = new Map();
  for (const product of catalog) {
    const key = listingKey(product);
    if (!key) continue;
    const entry = map.get(key) || { fresh: null, used: null };
    const slot = isUsedListing(product) ? "used" : "fresh";
    if (!entry[slot]) entry[slot] = product;
    map.set(key, entry);
  }
  return map;
}
function displayTitle(product) {
  return String(product.title || "").replace(/\s*[-–]?\s*used\s*$/i, "").trim();
}
function mergedFromHandle(catalog, pairs, handle) {
  const product = catalog.find((item) => item.handle === handle);
  if (!product) return null;
  const entry = pairs.get(listingKey(product)) || { fresh: isUsedListing(product) ? null : product, used: isUsedListing(product) ? product : null };
  const primary = entry.fresh || entry.used;
  if (!primary) return null;
  return { title: displayTitle(primary), image: primary.image, fresh: entry.fresh, used: entry.used };
}
function canBuy(product) {
  return Boolean(product) && Number(product.stock) !== 0;
}
function stockLast(products) {
  const available = [];
  const gone = [];
  for (const product of products) (canBuy(product) ? available : gone).push(product);
  return available.concat(gone);
}
function stockLastListings(items) {
  const available = [];
  const gone = [];
  for (const item of items) {
    const buyable = item.fresh || item.used ? canBuy(item.fresh) || canBuy(item.used) : canBuy(item);
    (buyable ? available : gone).push(item);
  }
  return available.concat(gone);
}
function addControl(product, label, className = "add") {
  if (!product) return "";
  if (!canBuy(product)) return `<button class="${className}" type="button" disabled>Out of stock</button>`;
  return `<button class="${className}" type="button" data-add="${escapeHtml(product.handle)}">${label}</button>`;
}
function mergedCard(item) {
  const primary = item.fresh || item.used;
  const href = `product.html?handle=${encodeURIComponent(primary.handle)}`;
  const choice = (product, label) => addControl(product, `${label} ${money(product.price)}`);
  const both = item.fresh && item.used;
  return `<article class="card">
    <a class="card-media" href="${href}">${item.image ? `<img src="${media(item.image)}" alt="">` : ""}</a>
    <div class="card-meta">
      <a href="${href}"><h3>${escapeHtml(item.title)}</h3></a>
      ${both
        ? `<div class="price-choices" data-price-choices hidden>${choice(item.fresh, "New")}${choice(item.used, "Used")}</div><button class="add add-ghost" type="button" data-prices-label data-prices>Prices</button>`
        : `${choice(item.fresh, "New")}${choice(item.used, "Used")}`}
    </div>
  </article>`;
}
function card(product) {
  const compare = Number(product.compare);
  const price = Number(product.price);
  const onSale = compare > price;
  const href = `product.html?handle=${encodeURIComponent(product.handle)}`;
  return `<article class="card">
    ${onSale ? '<span class="sale">Sale</span>' : ""}
    <a class="card-media" href="${href}">
      ${product.image ? `<img src="${media(product.image)}" alt="">` : ""}
    </a>
    <div class="card-meta">
      <a href="${href}"><h3>${escapeHtml(product.title)}</h3></a>
      <div class="price">${onSale ? `<s>${money(product.compare)}</s>` : ""}<b>${money(product.price)}</b></div>
      ${addControl(product, "Add to cart")}
    </div>
  </article>`;
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}
function paintCards(selector, products) {
  const node = document.querySelector(selector);
  if (node) node.innerHTML = stockLast(products).map(card).join("");
}
function paintMerged(selector, items) {
  const node = document.querySelector(selector);
  if (node) node.innerHTML = stockLastListings(items).map(mergedCard).join("");
}
function paintCart() {
  const items = cart();
  const count = items.reduce((sum, item) => sum + item.qty, 0);
  document.querySelectorAll("[data-cart-count]").forEach((node) => {
    node.textContent = String(count);
    node.classList.toggle("is-empty", count === 0);
  });
  const list = document.querySelector("[data-cart-lines]");
  if (!list) return;
  const subtotal = items.reduce((sum, item) => sum + Number(item.price || 0) * item.qty, 0);
  const delivery = items.length ? DELIVERY_FEE : 0;
  const total = subtotal + delivery;
  list.innerHTML = items.length
    ? items.map((item) => `<div class="cart-line"><img src="${media(item.image)}" alt=""><div><strong>${escapeHtml(item.title)}</strong><p>${money(item.price)} × ${item.qty}</p></div><button data-remove="${escapeHtml(item.handle)}">Remove</button></div>`).join("")
    : "<p class=\"cart-empty\">Your cart is empty</p>";
  const subtotalNode = document.querySelector("[data-cart-subtotal]");
  if (subtotalNode) subtotalNode.textContent = money(subtotal);
  const deliveryNode = document.querySelector("[data-cart-delivery]");
  if (deliveryNode) deliveryNode.textContent = money(delivery);
  document.querySelectorAll("[data-cart-delivery-row]").forEach((node) => {
    node.hidden = !items.length;
  });
  const totalNode = document.querySelector("[data-cart-total]");
  if (totalNode) totalNode.textContent = money(total);
}
function bindAdds(root = document) {
  root.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-add]");
    if (!button) return;
    const [product] = await loadHandles([button.dataset.add]);
    if (!product) return;
    if (!canBuy(product)) {
      button.textContent = "Out of stock";
      button.disabled = true;
      return;
    }
    addProduct(product);
    button.textContent = "Added";
    button.classList.add("is-added");
    if (button.dataset.order) document.querySelector("[data-drawer-cart]")?.classList.add("open");
  });
}
function mountShopSearch() {
  const actions = document.querySelector(".header-actions");
  if (actions && !actions.querySelector(".header-search")) {
    const form = document.createElement("form");
    form.className = "header-search";
    form.action = "collection.html";
    form.method = "get";
    const current = new URLSearchParams(location.search).get("q") || "";
    form.innerHTML = `<input type="hidden" name="handle" value="all"><input name="q" value="${escapeHtml(current)}" placeholder="Search items" aria-label="Search items" autocomplete="off"><button class="header-search-close" type="button" data-close-search aria-label="Close search">×</button><div class="header-search-results" data-header-results hidden></div>`;
    actions.prepend(form);
  }
  const headerSearch = document.querySelector(".header-search");
  if (headerSearch && !headerSearch.querySelector("[data-header-results]")) {
    const results = document.createElement("div");
    results.className = "header-search-results";
    results.hidden = true;
    results.setAttribute("data-header-results", "");
    headerSearch.append(results);
  }
  const box = document.querySelector("[data-search] .search-box");
  const field = box?.querySelector("[data-search-input]");
  if (box && field && !box.querySelector("[data-search-min]")) {
    const filters = document.createElement("div");
    filters.className = "search-filters";
    filters.innerHTML = `<input data-search-min type="number" min="0" step="1" placeholder="Min $" aria-label="Minimum price"><input data-search-max type="number" min="0" step="1" placeholder="Max $" aria-label="Maximum price"><select data-search-released aria-label="Released"><option value="">Released</option><option value="newest">Newest</option><option value="oldest">Oldest</option></select>`;
    field.after(filters);
  }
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
function hideCheckoutField(form, name, value) {
  const input = form.elements[name];
  if (!input) return;
  if (value) input.value = value;
  input.hidden = true;
  input.required = false;
}
async function prepareCheckout() {
  const form = document.querySelector("[data-checkout]");
  if (!form) return;
  const user = await currentUser();
  if (!user) return;
  hideCheckoutField(form, "name", user.name);
  hideCheckoutField(form, "email", user.email);
  if (user.address) hideCheckoutField(form, "address", user.address);
  if (user.phone) hideCheckoutField(form, "phone", user.phone);
  const summary = form.querySelector("[data-checkout-summary]");
  if (summary && (user.address || user.email)) {
    summary.hidden = false;
    summary.textContent = user.address
      ? `Delivering to ${user.address}.`
      : "Add your delivery address once. We will keep it on your account.";
  }
  const note = form.querySelector("[data-checkout-note]");
  if (note) note.textContent = "This order opens in WhatsApp.";
}
function showAnnounce() {
  const node = document.querySelector("[data-announce]");
  if (node) node.textContent = ANNOUNCEMENTS[announceIndex % ANNOUNCEMENTS.length];
}
function initChrome() {
  fillMenu();
  paintCart();
  loadSettings().then(applySettings);
  showAnnounce();
  setInterval(() => { announceIndex += 1; showAnnounce(); }, 3500);
  document.querySelectorAll("[data-announce-prev]").forEach((button) => button.addEventListener("click", () => { announceIndex -= 1; showAnnounce(); }));
  document.querySelectorAll("[data-announce-next]").forEach((button) => button.addEventListener("click", () => { announceIndex += 1; showAnnounce(); }));
  const toggle = (selector) => document.querySelector(selector)?.classList.toggle("open");
  document.querySelector("[data-open-menu]")?.addEventListener("click", () => toggle("[data-drawer-menu]"));
  document.querySelector("[data-open-cart]")?.addEventListener("click", () => {
    const drawer = document.querySelector("[data-drawer-cart]");
    const opening = drawer && !drawer.classList.contains("open");
    toggle("[data-drawer-cart]");
    if (opening) syncCartPrices();
  });
  let closeHeaderSearch = () => {};
  let ignoreSearchScrollUntil = 0;
  document.querySelectorAll("[data-open-search]").forEach((button) => button.addEventListener("click", () => {
    const form = document.querySelector(".header-search");
    if (!form) return;
    const phone = window.matchMedia("(max-width: 640px)").matches;
    if (phone && form.classList.contains("is-open")) {
      closeHeaderSearch();
      return;
    }
    form.classList.add("is-open");
    ignoreSearchScrollUntil = Date.now() + 700;
    const input = form.querySelector("input[name=q]");
    input?.focus();
    input?.dispatchEvent(new Event("input"));
  }));
  document.querySelectorAll("[data-close]").forEach((node) => node.addEventListener("click", (event) => {
    if (event.target === node || event.target.closest("[data-close-button]")) node.classList.remove("open");
  }));
  document.addEventListener("click", (event) => {
    const remove = event.target.closest("[data-remove]");
    if (remove) {
      saveCart(cart().filter((item) => item.handle !== remove.dataset.remove));
      return;
    }
    const prices = event.target.closest("[data-prices]");
    if (!prices || event.target.closest("[data-add]")) return;
    const cardNode = prices.closest(".card");
    const choices = cardNode?.querySelector("[data-price-choices]");
    if (!choices) return;
    choices.hidden = !choices.hidden;
    const label = cardNode.querySelector("[data-prices-label]");
    if (label) label.textContent = choices.hidden ? "Prices" : "Hide prices";
  });
  mountShopSearch();
  const search = document.querySelector(".header-search input[name=q]");
  const hideSuggestions = () => {
    const results = document.querySelector("[data-header-results]");
    if (!results) return;
    results.innerHTML = "";
    results.hidden = true;
  };
  const runSearch = async () => {
    if (!search) return;
    const query = search.value.trim().toLowerCase();
    const results = document.querySelector("[data-header-results]");
    if (!results) return;
    if (query.length < 2) { hideSuggestions(); return; }
    const params = new URLSearchParams({ q: query, handle: "all" });
    const data = await loadSection({ handle: "all", page: 1, q: query });
    const matches = stockLast(data.products).slice(0, 8);
    const more = `<a href="collection.html?${params}">See all matches</a>`;
    results.hidden = false;
    results.innerHTML = matches.length
      ? `${matches.map((product) => `<a class="search-hit" href="product.html?handle=${encodeURIComponent(product.handle)}"><img src="${media(product.image)}" alt="">${escapeHtml(product.title)} — ${money(product.price)}${canBuy(product) ? "" : " · Out of stock"}</a>`).join("")}${more}`
      : `<p>No matches</p>${more}`;
  };
  let searchTimer = 0;
  const scheduleSearch = () => {
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(runSearch, 400);
  };
  search?.addEventListener("input", scheduleSearch);
  search?.setAttribute("autocomplete", "off");
  closeHeaderSearch = () => {
    document.querySelector(".header-search")?.classList.remove("is-open");
    hideSuggestions();
    search?.blur();
  };
  document.querySelector("[data-close-search]")?.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    closeHeaderSearch();
  });
  document.addEventListener("click", (event) => {
    const form = document.querySelector(".header-search");
    if (!form || form.contains(event.target) || event.target.closest("[data-open-search]")) return;
    closeHeaderSearch();
  });
  window.addEventListener("scroll", () => {
    if (Date.now() < ignoreSearchScrollUntil) return;
    if (!window.matchMedia("(max-width: 640px)").matches) return;
    const form = document.querySelector(".header-search");
    if (!form?.classList.contains("is-open")) return;
    closeHeaderSearch();
  }, { passive: true });
  const restoreSearchAfterBack = () => {
    const params = new URLSearchParams(location.search);
    const query = params.get("q") || "";
    document.querySelectorAll(".header-search input[name=q]").forEach((input) => { input.value = query; });
    const form = document.querySelector("[data-shop-filters]");
    if (form) {
      if (form.q) form.q.value = query;
      if (form.min) form.min.value = params.get("min") || "";
      if (form.max) form.max.value = params.get("max") || "";
      if (form.released) form.released.value = params.get("released") || "";
    }
    document.querySelector(".header-search")?.classList.remove("is-open");
    hideSuggestions();
    document.querySelector("[data-search]")?.classList.remove("open");
  };
  window.addEventListener("pageshow", (event) => {
    const nav = performance.getEntriesByType("navigation")[0];
    if (!(event.persisted || (nav && nav.type === "back_forward"))) return;
    restoreSearchAfterBack();
    requestAnimationFrame(restoreSearchAfterBack);
    setTimeout(restoreSearchAfterBack, 0);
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
  prepareCheckout();
  document.querySelector("[data-checkout]")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const note = form.querySelector("[data-checkout-note]");
    const items = cart();
    if (!items.length) { note.textContent = "Your cart is empty."; return; }
    const response = await fetch("/api/orders", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: form.name.value,
        email: form.email.value,
        phone: form.phone.value,
        address: form.address.value,
        items,
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (data.unavailable) return;
    if (!response.ok) { note.textContent = data.error || "Could not place the order."; return; }
    saveCart([]);
    const settings = await loadSettings();
    const digits = String(settings.whatsapp || "9613440387").replace(/\D/g, "") || "9613440387";
    const order = data.order;
    const lines = (order.items || []).map((item) => `• ${item.title} x${item.qty} — $${(Number(item.price) * item.qty).toFixed(2)}`);
    const delivery = Number(order.delivery ?? DELIVERY_FEE);
    const subtotal = Number(order.subtotal ?? Math.max(0, Number(order.total) - delivery));
    const text = [
      "Hello Game Over, I want to place this order:",
      ...lines,
      `Subtotal: $${subtotal.toFixed(2)}`,
      `Delivery: $${delivery.toFixed(2)}`,
      `Total: $${Number(order.total).toFixed(2)}`,
      `Name: ${order.name}`,
      `Phone: ${order.phone}`,
      `Email: ${order.email}`,
      `Address: ${order.address}`,
      `Ref: ${String(order.id).slice(0, 8)}`,
    ].join("\n");
    note.textContent = "Opening WhatsApp…";
    location.href = `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
  });
  const loader = document.querySelector(".loader");
  if (loader) {
    setTimeout(() => {
      document.documentElement.classList.remove("is-booting");
      loader.classList.add("hide");
      setTimeout(() => loader.remove(), 280);
    }, 1050);
  }
}
function applySettings(settings) {
  if (Array.isArray(settings.announcements) && settings.announcements.length) ANNOUNCEMENTS = settings.announcements;
  showAnnounce();
  const hero = document.querySelector("[data-hero]");
  if (hero && settings.hero_title) hero.textContent = settings.hero_title;
  document.querySelectorAll('a[href^="mailto:"]').forEach((link) => {
    if (!settings.contact_email) return;
    link.href = `mailto:${settings.contact_email}`;
    link.textContent = settings.contact_email;
  });
  document.querySelectorAll('a[href^="tel:"]').forEach((link) => {
    if (!settings.contact_phone) return;
    link.textContent = settings.contact_phone;
  });
  const whatsapp = String(settings.whatsapp || "").replace(/\D/g, "");
  if (whatsapp) {
    document.querySelectorAll('a[href*="wa.me"]').forEach((link) => {
      const query = new URL(link.href).search;
      link.href = `https://wa.me/${whatsapp}${query}`;
    });
  }
  const address = document.querySelector(".footer-location");
  if (address && settings.address) {
    address.textContent = settings.address;
    address.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings.address)}`;
  }
  document.querySelectorAll("[data-setting]").forEach((node) => {
    const value = settings[node.dataset.setting];
    if (!value) return;
    if (node.dataset.settingMode === "background") {
      const image = media(value);
      node.style.backgroundImage = node.dataset.settingOverlay
        ? `linear-gradient(rgba(0,0,0,.35),rgba(0,0,0,.45)),url("${image}")`
        : `url("${image}")`;
      return;
    }
    if (node.tagName === "IMG") node.src = media(value);
    else node.textContent = value;
  });
}
async function initHome() {
  const settings = await loadSettings();
  const releaseHandles = handleList(settings.new_release_handles, NEW_RELEASE_HANDLES);
  const featuredHandles = handleList(settings.featured_handles, FEATURED_PRODUCT_HANDLES);
  const featuredTwins = featuredHandles.flatMap((handle) => {
    const base = String(handle).replace(/-used(?:-\d+)?$/, "");
    return [base, `${base}-used`];
  });
  const catalog = await loadHandles([...releaseHandles, ...featuredTwins, ...FEATURED_USED_CONSOLE_HANDLES, ...NINTENDO_SWITCH_HANDLES]);
  const productsByHandle = new Map(catalog.map((product) => [product.handle, product]));
  const pairs = pairIndex(catalog);
  const usedConsoles = FEATURED_USED_CONSOLE_HANDLES.map((handle) => productsByHandle.get(handle)).filter(Boolean);
  const releases = releaseHandles.map((handle) => productsByHandle.get(handle)).filter(Boolean);
  const featured = featuredHandles.map((handle) => mergedFromHandle(catalog, pairs, handle)).filter(Boolean);
  paintCards("[data-new-releases]", releases);
  paintMerged("[data-featured-products]", featured);
  const nintendo = NINTENDO_SWITCH_HANDLES.map((handle) => productsByHandle.get(handle)).filter(Boolean);
  paintCards("[data-used-consoles]", usedConsoles);
  paintCards("[data-nintendo-switch]", nintendo);
}
async function initCollection() {
  const params = new URLSearchParams(location.search);
  const handle = params.get("handle") || "all";
  const page = Math.max(1, Number(params.get("page") || 1));
  const data = await loadSection({
    handle,
    page,
    q: params.get("q") || "",
    min: params.get("min") || "",
    max: params.get("max") || "",
    released: params.get("released") || "",
  });
  const slice = data.products;
  const rawTitle = TITLES[handle] || handle.replaceAll("-", " ").replaceAll("_", " ");
  const title = rawTitle.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
  document.querySelector("[data-collection-title]").textContent = title;
  document.querySelector("[data-collection-count]").textContent = data.total == null ? "" : `${data.total} products`;
  const catalogNode = document.querySelector("[data-catalog]");
  if (!slice.length) catalogNode.innerHTML = `<p class="lede">No items match those filters.</p>`;
  else paintCards("[data-catalog]", slice);
  const pager = document.querySelector("[data-pager]");
  const hrefFor = (number) => {
    const next = new URLSearchParams();
    next.set("handle", handle);
    if (number > 1) next.set("page", String(number));
    for (const key of ["q", "min", "max", "released"]) {
      const value = params.get(key);
      if (value) next.set(key, value);
    }
    return `collection.html?${next}`;
  };
  const links = [];
  if (page > 1) links.push(`<a class="btn" href="${hrefFor(page - 1)}">Previous</a>`);
  if (data.more) links.push(`<a class="btn" href="${hrefFor(page + 1)}">Next</a>`);
  pager.innerHTML = links.join("");
  const form = document.querySelector("[data-shop-filters]");
  if (!form) return;
  form.q.value = params.get("q") || "";
  form.min.value = params.get("min") || "";
  form.max.value = params.get("max") || "";
  form.released.value = params.get("released") || "";
  form.onsubmit = (event) => {
    event.preventDefault();
    const next = new URLSearchParams();
    next.set("handle", handle);
    if (form.q.value.trim()) next.set("q", form.q.value.trim());
    if (form.min.value.trim()) next.set("min", form.min.value.trim());
    if (form.max.value.trim()) next.set("max", form.max.value.trim());
    if (form.released.value) next.set("released", form.released.value);
    location.href = `collection.html?${next}`;
  };
}
async function initProduct() {
  const handle = new URLSearchParams(location.search).get("handle");
  const catalog = handle ? await loadHandles([handle], true) : [];
  const product = catalog.find((item) => item.handle === handle);
  const root = document.querySelector("[data-product]");
  if (!product) { root.innerHTML = "<p>This product is not in the local catalog.</p>"; return; }
  const entry = pairIndex(catalog).get(listingKey(product));
  const fresh = entry?.fresh;
  const used = entry?.used;
  document.title = `${displayTitle(product)} · Game Over`;
  const onSale = Number(product.compare) > Number(product.price);
  const buy = fresh && used
    ? `<div class="price-choices">${addControl(fresh, `New ${money(fresh.price)}`, "btn pink")}${addControl(used, `Used ${money(used.price)}`, "btn")}</div>`
    : `<div class="price">${onSale ? `<s>${money(product.compare)}</s>` : ""}<b>${money(product.price)}</b></div>${addControl(product, "Add to cart", "btn pink")}`;
  root.innerHTML = `<div class="card-photo">${product.image ? `<img src="${media(product.image)}" alt="${escapeHtml(displayTitle(product))}">` : ""}</div><div class="product-buy"><p class="eyebrow">${escapeHtml(product.type)}</p><h1>${escapeHtml(displayTitle(product))}</h1>${buy}${product.blurb ? `<p class="blurb">${escapeHtml(product.blurb)}</p>` : ""}</div>`;
}
function serviceCopy(kind) {
  return kind === "Repair"
    ? ["What needs repair?", "What's wrong with it?"]
    : ["What do you want to trade?", "Condition, and what you want instead"];
}
async function initPage() {
  const name = new URLSearchParams(location.search).get("name");
  const response = await fetch(`/api/pages?slug=${encodeURIComponent(name || "")}`);
  const data = response.ok ? await response.json() : null;
  const page = data?.page || { title: "Game Over", body: "Page not found." };
  document.querySelector("[data-page-title]").textContent = page.title;
  document.querySelector("[data-page-body]").textContent = page.body;
  const form = document.querySelector("[data-service]");
  if (name !== "trade" || !form) return;
  form.hidden = false;
  document.title = `${page.title} · Game Over`;
  const user = await currentUser();
  if (user) {
    hideCheckoutField(form, "name", user.name);
    if (user.phone) hideCheckoutField(form, "phone", user.phone);
  }
  const applyKind = () => {
    const [item, details] = serviceCopy(form.kind.value);
    form.item.placeholder = item;
    form.details.placeholder = details;
  };
  form.addEventListener("change", applyKind);
  applyKind();
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const note = form.querySelector("[data-service-note]");
    const kind = form.kind.value === "Repair" ? "Repair" : "Trade";
    const item = form.item.value.trim();
    const details = form.details.value.trim();
    const person = form.name.value.trim();
    const phone = form.phone.value.trim();
    if (item.length < 2 || details.length < 4 || person.length < 2 || phone.replace(/\D/g, "").length < 6) {
      note.textContent = "Add the item, a short description, your name, and phone.";
      return;
    }
    const settings = await loadSettings();
    const digits = String(settings.whatsapp || "9613440387").replace(/\D/g, "") || "9613440387";
    const text = [
      `Hello Game Over, I want a ${kind.toLowerCase()}:`,
      `Item: ${item}`,
      `Details: ${details}`,
      `Name: ${person}`,
      `Phone: ${phone}`,
    ].join("\n");
    note.textContent = "Opening WhatsApp…";
    location.href = `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
  });
}
let authConfigPromise;
function loadAuthConfig() {
  authConfigPromise ||= fetch("/api/auth/config").then((response) => response.ok ? response.json() : {}).catch(() => ({}));
  return authConfigPromise;
}
function loadScript(src, attributes = {}) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.crossOrigin = "anonymous";
    for (const [name, value] of Object.entries(attributes)) script.setAttribute(name, value);
    script.onload = resolve;
    script.onerror = () => reject(new Error("script"));
    document.head.appendChild(script);
  });
}
let clerkPromise;
function loadClerk(publishableKey) {
  clerkPromise ||= (async () => {
    const encoded = String(publishableKey).split("_").slice(2).join("_");
    const normalized = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
    const domain = atob(padded).replace(/\$+$/, "");
    await loadScript(`https://${domain}/npm/@clerk/clerk-js@6/dist/clerk.browser.js`, { "data-clerk-publishable-key": publishableKey });
    await window.Clerk.load();
    return window.Clerk;
  })();
  return clerkPromise;
}
function clerkMessage(error) {
  return error?.errors?.[0]?.longMessage || error?.errors?.[0]?.message || "";
}
async function openStoreSession(clerk) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (await adoptClerkSession(clerk)) {
      location.href = "account.html";
      return true;
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  return false;
}
async function activateClerkSession(clerk, sessionId) {
  if (!sessionId) return false;
  await clerk.setActive({ session: sessionId });
  return openStoreSession(clerk);
}
async function signInWithPassword(clerk, email, password) {
  const attempt = await clerk.client.signIn.create({ identifier: email, password });
  const sessionId = attempt.createdSessionId || clerk.client.signIn.createdSessionId;
  const status = attempt.status || clerk.client.signIn.status;
  if (status === "complete" && sessionId) return (await activateClerkSession(clerk, sessionId)) ? "ok" : "store";
  if (status === "needs_second_factor" || status === "needs_client_trust" || status === "needs_new_password") return status;
  return "invalid";
}
function signInResultMessage(result) {
  if (result === "store") return "The account did not open. Try again.";
  if (result === "needs_new_password") return "Reset your password to finish signing in.";
  if (result === "needs_second_factor" || result === "needs_client_trust") return "Sign-in did not finish. Try again.";
  return "Email or password is incorrect.";
}
async function clerkSessionToken(clerk) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const token = await clerk.session?.getToken({ skipCache: true });
      if (token) return token;
    } catch { /* the session token is not ready yet */ }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  return "";
}
async function quietClerkSignOut(clerk) {
  try { await clerk.signOut(); }
  catch { /* already signed out */ }
}
async function adoptClerkSession(clerk) {
  let token = "";
  try { token = (await clerk.session?.getToken({ skipCache: true })) || ""; }
  catch { token = ""; }
  if (!token) return false;
  const response = await fetch("/api/auth/clerk", { method: "POST", headers: { authorization: `Bearer ${token}` } });
  return response.ok;
}
async function continueWithGoogle(clerk) {
  const back = `${location.origin}${location.pathname}`;
  await clerk.client.signIn.authenticateWithRedirect({
    strategy: "oauth_google",
    redirectUrl: back,
    redirectUrlComplete: back,
  });
}
async function sendSignInCode(clerk, email) {
  const signIn = await clerk.client.signIn.create({ identifier: email });
  const factor = (signIn.supportedFirstFactors || []).find((item) => item.strategy === "email_code");
  if (!factor) return false;
  const target = typeof signIn.prepareFirstFactor === "function" ? signIn : clerk.client.signIn;
  await target.prepareFirstFactor({ strategy: "email_code", emailAddressId: factor.emailAddressId });
  return true;
}
function passwordStrategyRejected(error) {
  return /strategy is not valid|not valid for this account/i.test(clerkMessage(error));
}
async function sendResetMail(clerk, email) {
  const signIn = await clerk.client.signIn.create({ identifier: email });
  const factor = (signIn.supportedFirstFactors || []).find((item) => item.strategy === "reset_password_email_code");
  if (!factor) return false;
  const target = typeof signIn.prepareFirstFactor === "function" ? signIn : clerk.client.signIn;
  await target.prepareFirstFactor({ strategy: "reset_password_email_code", emailAddressId: factor.emailAddressId });
  return true;
}
async function bindAuthScreen(root) {
  const stage = root.querySelector("[data-auth-stage]");
  const loginForm = root.querySelector("[data-auth-login]");
  const signupForm = root.querySelector("[data-auth-signup]");
  const loginMessage = root.querySelector("[data-login-message]");
  const signupMessage = root.querySelector("[data-signup-message]");
  document.body.classList.add("is-auth");
  sessionStorage.removeItem("gameover-mail");
  if (location.hash === "#sign-up") stage.classList.add("is-signup");
  root.querySelector("[data-show-signup]").onclick = () => {
    stage.classList.add("is-swiped", "is-signup");
    history.replaceState(null, "", "account.html#sign-up");
  };
  root.querySelector("[data-show-login]").onclick = () => {
    stage.classList.add("is-swiped");
    stage.classList.remove("is-signup");
    history.replaceState(null, "", "account.html");
  };
  const config = await loadAuthConfig();
  if (!config.clerkPublishableKey) {
    loginMessage.textContent = "Sign-in is not available yet.";
    return;
  }
  let clerk;
  try { clerk = await loadClerk(config.clerkPublishableKey); }
  catch { loginMessage.textContent = "Sign-in could not load. Refresh the page and try again."; return; }
  if (sessionStorage.getItem("gameover-signed-out") === "1") {
    if (clerk.session) await quietClerkSignOut(clerk);
  } else if (clerk.session) {
    const google = (clerk.user?.externalAccounts || []).some((account) => /google/i.test(`${account.provider || ""} ${account.verification?.strategy || ""}`));
    if (clerk.user && !clerk.user.passwordEnabled && !google) await quietClerkSignOut(clerk);
    else if (await openStoreSession(clerk)) return;
  }
  root.querySelectorAll("[data-auth-google]").forEach((button) => {
    button.onclick = async () => {
      sessionStorage.removeItem("gameover-signed-out");
      loginMessage.textContent = "";
      try { await continueWithGoogle(clerk); }
      catch { loginMessage.textContent = "Google sign-in could not start."; }
    };
  });
  const loginPassword = loginForm.querySelector("[data-login-password]");
  const loginReset = loginForm.querySelector("[data-login-reset]");
  const loginCode = loginForm.querySelector("[data-login-code]");
  const loginTitle = loginForm.querySelector("[data-login-title]");
  let pendingPassword = "";
  const showReset = (on) => {
    loginPassword.hidden = on;
    loginReset.hidden = !on;
    loginCode.hidden = true;
    loginForm.querySelector("[data-auth-google]").hidden = on;
    loginForm.password.required = !on;
    loginForm.code.required = on;
    loginForm.newPassword.required = on;
    loginForm.signInCode.required = false;
    loginTitle.textContent = on ? "Reset password" : "Sign in";
  };
  const showCode = (on) => {
    loginPassword.hidden = on;
    loginReset.hidden = true;
    loginCode.hidden = !on;
    loginForm.querySelector("[data-auth-google]").hidden = on;
    loginForm.password.required = !on;
    loginForm.code.required = false;
    loginForm.newPassword.required = false;
    loginForm.signInCode.required = on;
    loginTitle.textContent = on ? "Confirm your email" : "Sign in";
  };
  const forgot = loginForm.querySelector("[data-forgot]");
  forgot.onclick = async () => {
    const email = loginForm.email.value.trim().toLowerCase();
    loginMessage.textContent = "";
    if (!email) {
      loginMessage.textContent = "Enter your email.";
      loginForm.email.focus();
      return;
    }
    if (forgot.disabled) return;
    forgot.disabled = true;
    try {
      const sent = await sendResetMail(clerk, email);
      if (!sent) {
        loginMessage.textContent = "This account has no password to reset.";
        return;
      }
      showReset(true);
      loginMessage.textContent = "Check your email for the reset code.";
      loginForm.code.focus();
    } catch (error) {
      loginMessage.textContent = clerkMessage(error) || "We could not send the reset email. Try again.";
    } finally {
      forgot.disabled = false;
    }
  };
  loginForm.querySelector("[data-reset-back]").onclick = () => {
    showReset(false);
    loginMessage.textContent = "";
  };
  const codeBack = loginForm.querySelector("[data-code-back]");
  if (codeBack) codeBack.onclick = () => {
    showCode(false);
    pendingPassword = "";
    loginMessage.textContent = "";
  };
  loginForm.onsubmit = async (event) => {
    event.preventDefault();
    sessionStorage.removeItem("gameover-signed-out");
    if (loginForm.dataset.busy === "1") return;
    loginForm.dataset.busy = "1";
    const email = loginForm.email.value.trim().toLowerCase();
    const password = loginForm.password.value;
    loginMessage.textContent = "";
    try {
    if (!loginReset.hidden) {
      const code = loginForm.code.value.trim();
      const nextPassword = loginForm.newPassword.value;
      if (!code) { loginMessage.textContent = "Enter the code from your email."; return; }
      if (nextPassword.length < 8) { loginMessage.textContent = "Use at least 8 characters."; return; }
      try {
        const attempt = await clerk.client.signIn.attemptFirstFactor({ strategy: "reset_password_email_code", code });
        if (attempt.status !== "needs_new_password") {
          loginMessage.textContent = "That code did not work. Check the email and try it again.";
          return;
        }
        const reset = await clerk.client.signIn.resetPassword({ password: nextPassword });
        const sessionId = reset.createdSessionId || attempt.createdSessionId;
        if (reset.status !== "complete" || !sessionId) {
          loginMessage.textContent = "The password was not reset. Try again.";
          return;
        }
        await clerk.setActive({ session: sessionId });
        if (await openStoreSession(clerk)) return;
        loginMessage.textContent = "Your password is reset. Sign in with it.";
      } catch (error) {
        loginMessage.textContent = clerkMessage(error) || "That code did not work. Check the email and try it again.";
      }
      return;
    }
    if (!loginCode.hidden) {
      const code = loginForm.signInCode.value.trim();
      const chosen = loginForm.password.value || pendingPassword;
      if (!code) { loginMessage.textContent = "Enter the code from your email."; return; }
      if (chosen.length < 8) {
        showCode(false);
        loginMessage.textContent = "Enter your password again, then the code.";
        return;
      }
      try {
        const attempt = await clerk.client.signIn.attemptFirstFactor({ strategy: "email_code", code });
        const sessionId = attempt.createdSessionId || clerk.client.signIn.createdSessionId;
        if (attempt.status !== "complete" || !sessionId) {
          loginMessage.textContent = "That code did not work.";
          return;
        }
        await clerk.setActive({ session: sessionId });
        const token = await clerkSessionToken(clerk);
        if (!token) {
          await quietClerkSignOut(clerk);
          showCode(false);
          loginMessage.textContent = "The account did not open. Sign in again.";
          return;
        }
        const response = await fetch("/api/auth/clerk-password", {
          method: "POST",
          headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
          body: JSON.stringify({ password: chosen }),
        });
        const data = await response.json().catch(() => ({}));
        if (response.ok) {
          pendingPassword = "";
          location.href = "account.html";
          return;
        }
        await quietClerkSignOut(clerk);
        showCode(false);
        if (data.unavailable) return;
        loginMessage.textContent = data.passwordSaved
          ? "Your password is saved. Sign in with it."
          : (response.status === 401 ? "The account did not open. Sign in again." : (data.error || "The password could not be saved. Sign in again."));
      } catch (error) {
        loginMessage.textContent = clerkMessage(error) || "That code did not work.";
      }
      return;
    }
    try {
      const result = await signInWithPassword(clerk, email, password);
      if (result === "ok") return;
      loginMessage.textContent = signInResultMessage(result);
    } catch (error) {
      if (!passwordStrategyRejected(error)) {
        loginMessage.textContent = clerkMessage(error) || "Email or password is incorrect.";
        return;
      }
      pendingPassword = password;
      try {
        const sent = await sendSignInCode(clerk, email);
        if (!sent) {
          loginMessage.textContent = "This account cannot use a password yet.";
          return;
        }
        showCode(true);
        loginMessage.textContent = "Enter the code from your email. This is only once, then your password signs you in.";
        loginForm.signInCode.focus();
      } catch (sendError) {
        loginMessage.textContent = clerkMessage(sendError) || "We could not send the code. Try again.";
      }
    }
    } finally {
      delete loginForm.dataset.busy;
    }
  };
  signupForm.onsubmit = async (event) => {
    event.preventDefault();
    sessionStorage.removeItem("gameover-signed-out");
    if (signupForm.dataset.busy === "1") return;
    signupForm.dataset.busy = "1";
    const codeWrap = signupForm.querySelector("[data-signup-code]");
    signupMessage.textContent = "";
    try {
      if (!codeWrap.hidden) {
        const code = signupForm.code.value.trim();
        if (!code) { signupMessage.textContent = "Enter the code from your email."; return; }
        const email = signupForm.email.value.trim().toLowerCase();
        const password = signupForm.password.value;
        try {
          const verified = await clerk.client.signUp.attemptEmailAddressVerification({ code });
          const sessionId = verified.createdSessionId || clerk.client.signUp.createdSessionId;
          if (sessionId) {
            if (await activateClerkSession(clerk, sessionId)) return;
            signupMessage.textContent = "The account did not open. Try again.";
            return;
          }
        } catch (error) {
          const text = clerkMessage(error);
          if (!/already verified|already been verified/i.test(text)) {
            signupMessage.textContent = text || "That code did not work.";
            return;
          }
        }
        try {
          const result = await signInWithPassword(clerk, email, password);
          if (result === "ok") return;
          if (result !== "invalid") {
            signupMessage.textContent = signInResultMessage(result);
            return;
          }
        } catch (error) {
          if (passwordStrategyRejected(error)) {
            signupMessage.textContent = "Your email is verified. Press Sign in and use the same password.";
            return;
          }
          signupMessage.textContent = clerkMessage(error) || "That code did not work.";
          return;
        }
        signupMessage.textContent = "That code did not work.";
        return;
      }
      await clerk.client.signUp.create({
        emailAddress: signupForm.email.value.trim().toLowerCase(),
        password: signupForm.password.value,
        firstName: signupForm.name.value.trim(),
      });
      await clerk.client.signUp.prepareEmailAddressVerification({ strategy: "email_code" });
      signupForm.querySelector("[data-signup-fields]").hidden = true;
      codeWrap.hidden = false;
      signupMessage.textContent = "Check your email.";
    } catch (error) {
      const text = clerkMessage(error);
      signupMessage.textContent = /already|exists|taken/i.test(text) ? "That email already has an account. Sign in with your password." : (text || "Could not create the account.");
    } finally {
      delete signupForm.dataset.busy;
    }
  };
}
async function initAccount() {
  const root = document.querySelector("[data-account]");
  const user = await currentUser();
  if (!user) {
    try { await bindAuthScreen(root); }
    catch { const note = root.querySelector("[data-login-message]"); if (note) note.textContent = "Sign-in could not load. Refresh the page and try again."; }
    return;
  }
  document.body.classList.remove("is-auth");
  const orders = await fetch("/api/orders/mine").then((response) => response.json()).catch(() => ({ orders: [] }));
  root.innerHTML = `<div class="account-copy">
      <p class="eyebrow">Customer account</p>
      <h1>Hello, ${escapeHtml(user.name)}</h1>
      <p class="lede">${escapeHtml(user.email)}</p>
      <button class="btn" type="button" data-logout>Log out</button>
    </div>
    <div class="account-stack">
      <form class="account-panel" data-profile>
        <h2>Delivery details</h2>
        <label class="field"><span>Phone</span><input name="phone" autocomplete="tel" value="${escapeHtml(user.phone || "")}" required></label>
        <label class="field"><span>Delivery address</span><input name="address" autocomplete="street-address" value="${escapeHtml(user.address || "")}" required></label>
        <button class="btn pink" type="submit">Save</button>
        <p class="notice" data-profile-note></p>
      </form>
      <section class="account-panel">
        <h2>Orders</h2>
        <div class="account-orders">
          ${(orders.orders || []).map((order) => `<div class="order-row"><span>${escapeHtml(order.status)}</span><span>$${Number(order.total).toFixed(2)}</span><span>${escapeHtml(String(order.created_at).slice(0, 10))}</span></div>`).join("") || "<p>No orders yet.</p>"}
        </div>
      </section>
    </div>`;
  root.querySelector("[data-logout]").onclick = async () => {
    const button = root.querySelector("[data-logout]");
    button.disabled = true;
    sessionStorage.setItem("gameover-signed-out", "1");
    try {
      const config = await loadAuthConfig();
      if (config.clerkPublishableKey) {
        const clerk = window.Clerk || await loadClerk(config.clerkPublishableKey);
        await clerk.signOut();
      }
    } catch { /* the store session still ends below */ }
    await fetch("/api/auth/logout", { method: "POST" });
    location.reload();
  };
  root.querySelector("[data-profile]").onsubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const response = await fetch("/api/auth/profile", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ phone: form.phone.value, address: form.address.value }),
    });
    const data = await response.json().catch(() => ({}));
    if (data.unavailable) return;
    form.querySelector("[data-profile-note]").textContent = response.ok ? "Saved. Checkout will use these details." : (data.error || "Could not save.");
  };
}

bindAdds();
initChrome();
const page = document.body.dataset.page;
if (page === "home") initHome();
if (page === "collection") initCollection();
if (page === "product") initProduct();
if (page === "page") initPage();
if (page === "account") initAccount();
