const root = document.querySelector("#admin-root");
let panel = "overview";
let productPage = 1;
let productQuery = "";
let productCondition = "new";
let productType = "";
let productTypes = [];
let productCategories = [];

async function api(path, options = {}) {
  const isForm = options.body instanceof FormData;
  const body = isForm || options.body == null || typeof options.body !== "object" ? options.body : JSON.stringify(options.body);
  const response = await fetch(path, {
    method: options.method || "GET",
    credentials: "same-origin",
    headers: isForm || body == null ? undefined : { "content-type": "application/json" },
    body,
  });
  const data = await response.json().catch(() => ({}));
  if (data.unavailable) {
    const error = new Error("");
    error.silent = true;
    throw error;
  }
  if (response.status === 401) {
    showGate();
    throw new Error("Login required");
  }
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}

function money(value) {
  const amount = Number(value);
  return Number.isFinite(amount) ? `$${amount.toFixed(2)}` : "";
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}

const TITLES = {
  overview: ["Overview", "Store"],
  products: ["Catalog", "Products"],
  orders: ["Sales", "Orders"],
  customers: ["People", "Customers"],
  content: ["Storefront", "Content"],
};

function showGate(mode) {
  document.querySelector("#admin-app").hidden = true;
  document.querySelector("#admin-gate").hidden = false;
  const blocked = mode === "customer";
  document.querySelector("[data-staff-login]").hidden = blocked;
  document.querySelector("[data-staff-blocked]").hidden = !blocked;
}

function showApp(user) {
  document.querySelector("#admin-gate").hidden = true;
  document.querySelector("#admin-app").hidden = false;
  document.querySelector("[data-staff-name]").textContent = user.name;
}

async function show(next) {
  panel = next || panel;
  const [kicker, title] = TITLES[panel];
  document.querySelector("[data-kicker]").textContent = kicker;
  document.querySelector("[data-title]").textContent = title;
  document.querySelectorAll("[data-panel]").forEach((button) => {
    button.classList.toggle("is-current", button.dataset.panel === panel);
  });
  try {
    if (panel === "overview") await renderOverview();
    else if (panel === "products") await renderProducts();
    else if (panel === "orders") await renderOrders();
    else if (panel === "customers") await renderCustomers();
    else if (panel === "content") await renderContent();
  } catch (error) {
    if (error.silent) return;
    root.innerHTML = `<p class="notice">${escapeHtml(error.message || "Could not load this section.")}</p>`;
  }
}

async function renderOverview() {
  const data = await api("/api/admin/summary");
  root.innerHTML = `<div class="admin-grid">
    <article class="stat"><span>Customers</span><b>${data.users}</b></article>
    <article class="stat"><span>Orders</span><b>${data.orders}</b></article>
    <article class="stat"><span>Sales</span><b>${money(data.revenue)}</b></article>
  </div>
  <div class="admin-tools"><button class="btn" type="button" id="import">Import the current catalog</button><p class="notice" id="import-note"></p></div>`;
  document.querySelector("#import").onclick = async () => {
    const note = document.querySelector("#import-note");
    let done = false;
    while (!done) {
      const step = await api("/api/admin/import", { method: "POST", body: {} });
      note.textContent = step.done ? `Catalog ready. ${step.total} products.` : `Importing ${step.offset} of ${step.total}...`;
      done = step.done;
    }
    show("overview");
  };
}

function categoryField(selected = "") {
  const types = [...productTypes];
  if (selected && !types.includes(selected)) types.unshift(selected);
  const options = [`<option value="">Choose a category</option>`, ...types.map((type) => `<option value="${escapeHtml(type)}"${type === selected ? " selected" : ""}>${escapeHtml(type)}</option>`)];
  return `<label class="field"><span>Category</span><select name="type" required>${options.join("")}</select></label>`;
}

function productImageSrc(image) {
  if (!image) return "";
  if (image.startsWith("http") || image.startsWith("/")) return image;
  return `/${image}`;
}

function productForm(product = {}) {
  const editing = Boolean(product.handle);
  const src = productImageSrc(product.image);
  const photo = editing ? `<div class="edit-photo">
      <div class="edit-photo-frame">${src ? `<img id="edit-photo" src="${escapeHtml(src)}" alt="">` : `<span class="edit-photo-empty">No photo</span>`}</div>
      <span>${src ? "Current photo" : "No photo yet"}</span>
    </div>` : "";
  return `<form class="product-form${editing ? " is-editing" : ""}" id="product-form">
    ${photo}
    <div class="split">
      <label class="field"><span>Title</span><input name="title" value="${escapeHtml(product.title || "")}" required></label>
      <label class="field"><span>Handle</span><input name="handle" value="${escapeHtml(product.handle || "")}" required></label>
    </div>
    <div class="split">
      ${categoryField(product.type || "")}
      <label class="field"><span>Image path or upload</span><input name="image" value="${escapeHtml(product.image || "")}"></label>
    </div>
    <div class="split">
      <label class="field"><span>Price</span><input name="price" type="number" min="0" step="0.01" value="${escapeHtml(product.price ?? "")}" required></label>
      <label class="field"><span>Compare at</span><input name="compare" type="number" min="0" step="0.01" value="${escapeHtml(product.compare || "")}"></label>
    </div>
    <label class="field"><span>Description</span><textarea name="blurb" rows="3">${escapeHtml(product.blurb || "")}</textarea></label>
    <label class="field"><span>Picture</span><input name="file" type="file" accept="image/*"></label>
    <label class="check"><input name="visible" type="checkbox" ${product.visible === 0 ? "" : "checked"}> Visible on the store</label>
    <label class="check"><input name="inStock" type="checkbox" ${Number(product.stock) === 0 ? "" : "checked"}> In stock</label>
    <p class="notice" id="product-note"></p>
    <div class="row-actions"><button class="btn pink" type="submit">Save product</button></div>
  </form>`;
}

function categoryFilters() {
  const options = [`<option value="">All categories</option>`, ...productCategories.map((category) => `<option value="${escapeHtml(category.value)}"${category.value === productType ? " selected" : ""}>${escapeHtml(category.label)}</option>`)];
  return `<label class="category-filter"><span>Category</span><select id="product-type">${options.join("")}</select></label>`;
}

async function renderProducts() {
  const params = new URLSearchParams({ q: productQuery, page: String(productPage), condition: productCondition });
  if (productType) params.set("type", productType);
  const data = await api(`/api/admin/products?${params}`);
  productTypes = data.types || [];
  productCategories = Array.isArray(data.categories) && data.categories.length
    ? data.categories
    : productTypes.map((type) => ({ value: type, label: type }));
  if (productType && !productCategories.some((category) => category.value === productType)) productType = "";
  const emptyLabel = productType ? `${productCondition} products in ${productType}` : `${productCondition} products`;
  root.innerHTML = `<p class="notice">New products use the store frame.</p>${productForm()}
    <div class="admin-tools">
      <div class="condition-switch" role="group" aria-label="Show new or used products">
        <button type="button" data-condition="new" class="${productCondition === "new" ? "is-current" : ""}">New</button>
        <button type="button" data-condition="used" class="${productCondition === "used" ? "is-current" : ""}">Used</button>
      </div>
      <input id="product-search" placeholder="Search products" value="${escapeHtml(productQuery)}">
      <button class="btn" type="button" id="product-find">Search</button>
      <button class="btn" type="button" id="agha-new" title="Shows new games, consoles, and devices Agha has that you do not. Tick to approve, then add.">Find new on Agha</button>
      <button class="btn" type="button" id="agha-ours" title="Shows your new items that Agha does not have. Used items are skipped.">Not on Agha</button>
      <button class="btn" type="button" id="agha-prices" title="For items already on Agha: raises your price to Agha + $5 and lists big drops to approve.">Sync prices (Agha + $5)</button>
      ${categoryFilters()}
    </div>
    <p class="notice" id="agha-note"></p>
    <div id="agha-review"></div>
    <div class="table-wrap"><table class="admin-table"><thead><tr><th></th><th>Product</th><th>Type</th><th>Price</th><th></th></tr></thead><tbody>
      ${data.products.map((product) => `<tr>
        <td>${product.image ? `<img src="${escapeHtml(product.image.startsWith("http") || product.image.startsWith("/") ? product.image : `/${product.image}`)}" alt="">` : ""}</td>
        <td><strong>${escapeHtml(product.title)}</strong><br><span class="notice">${escapeHtml(product.handle)}${product.visible === 0 ? " · hidden" : ""}${Number(product.stock) === 0 ? " · out of stock" : ""}</span></td>
        <td>${escapeHtml(product.type)}</td>
        <td class="num">${money(product.price)}</td>
        <td class="row-actions"><button type="button" data-stock="${escapeHtml(product.handle)}" data-next="${Number(product.stock) === 0 ? "1" : "0"}">${Number(product.stock) === 0 ? "Back in stock" : "Out of stock"}</button><button type="button" data-edit="${escapeHtml(product.handle)}">Edit</button><button class="danger" type="button" data-delete="${escapeHtml(product.handle)}">Delete</button></td>
      </tr>`).join("") || `<tr><td colspan="5"><div class="empty">No ${escapeHtml(emptyLabel)} match that search.</div></td></tr>`}
    </tbody></table></div>
    <div class="admin-tools"><button type="button" id="prev" ${productPage <= 1 ? "disabled" : ""}>Previous</button><span class="notice">Page ${data.page}</span><button type="button" id="next" ${data.more ? "" : "disabled"}>Next</button></div>`;
  bindProductForm(document.querySelector("#product-form"));
  root.querySelectorAll("[data-condition]").forEach((button) => {
    button.onclick = () => {
      if (button.dataset.condition === productCondition) return;
      productCondition = button.dataset.condition === "used" ? "used" : "new";
      productType = "";
      productPage = 1;
      renderProducts();
    };
  });
  const typeSelect = document.querySelector("#product-type");
  if (typeSelect) typeSelect.onchange = () => {
    productType = typeSelect.value;
    productPage = 1;
    renderProducts();
  };
  document.querySelector("#product-find").onclick = () => {
    productQuery = document.querySelector("#product-search").value.trim();
    productPage = 1;
    renderProducts();
  };
  document.querySelector("#prev").onclick = () => { productPage -= 1; renderProducts(); };
  document.querySelector("#next").onclick = () => { productPage += 1; renderProducts(); };
  document.querySelector("#agha-new").onclick = () => runAghaCheck("new");
  document.querySelector("#agha-ours").onclick = () => runAghaCheck("ours");
  document.querySelector("#agha-prices").onclick = () => runAghaCheck("sync");
  root.querySelectorAll("[data-stock]").forEach((button) => button.onclick = async () => {
    const inStock = button.dataset.next === "1";
    button.disabled = true;
    try {
      await api("/api/admin/products/stock", { method: "POST", body: { handle: button.dataset.stock, inStock } });
      renderProducts();
    } catch (error) {
      button.disabled = false;
      const note = document.querySelector("#product-note");
      if (note && !error.silent) note.textContent = error.message;
    }
  });
  root.querySelectorAll("[data-edit]").forEach((button) => button.onclick = () => {
    const product = data.products.find((item) => item.handle === button.dataset.edit);
    root.querySelector("#product-form").outerHTML = productForm(product);
    const form = document.querySelector("#product-form");
    bindProductForm(form);
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  });
  root.querySelectorAll("[data-delete]").forEach((button) => button.onclick = async () => {
    if (!confirm("Delete this product?")) return;
    await api(`/api/admin/products/${encodeURIComponent(button.dataset.delete)}`, { method: "DELETE" });
    renderProducts();
  });
}

function aghaInfoRow(item, detail) {
  return `<div class="agha-row agha-row--info" data-agha-item><span><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.type || "No type")} · ${money(item.from)}${detail ? ` · ${detail}` : ""}</small></span></div>`;
}

function platformLabel(platform) {
  if (platform === "ps5") return "PS5";
  if (platform === "ps4") return "PS4";
  if (platform === "switch") return "Switch";
  if (platform === "xbox") return "Xbox";
  return "";
}

function aghaCategoryOptions() {
  const types = [...productTypes];
  return [`<option value="">Category if Agha has none</option>`, ...types.map((type) => `<option value="${escapeHtml(type)}">${escapeHtml(type)}</option>`)].join("");
}

function aghaMissingRow(item) {
  const bits = [
    item.type || platformLabel(item.platform) || "No category",
    `Agha ${money(item.agha)}`,
    `your price ${money(item.to)}`,
  ].filter(Boolean);
  return `<label class="agha-row" data-agha-item><input type="checkbox" data-agha-add-choice data-title="${escapeHtml(item.title || "")}" data-handle="${escapeHtml(item.handle || "")}" data-type="${escapeHtml(item.type || "")}" data-price="${item.to}" data-image="${escapeHtml(item.image || "")}"><span><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(bits.join(" · "))}</small></span></label>`;
}

function aghaNewReport(preview) {
  const rules = preview.rules || {};
  const unmatched = rules.unmatched || [];
  const extra = Math.max(0, (rules.unmatchedTotal || unmatched.length) - unmatched.length);
  if (!unmatched.length) {
    return `<p class="notice">You already carry every new Agha game, console, and device we could match.</p>`;
  }
  const rows = unmatched.map((item) => aghaMissingRow(item)).join("");
  return `<div class="agha-review">
    <div class="agha-review-bar">
      <input data-agha-filter placeholder="Filter list">
      <select data-agha-fallback-type>${aghaCategoryOptions()}</select>
      <button class="btn pink" type="button" data-agha-add-save>Add chosen</button>
    </div>
    <section class="agha-rule" data-agha-group="missing">
      <header>
        <div>
          <h2>New on Agha (${rules.unmatchedTotal ?? unmatched.length})</h2>
          <p>New games, consoles, and devices only — used skipped. Tick the ones to approve, pick a category if needed, then add.${extra ? ` ${extra} more not shown (newest first).` : ""}</p>
        </div>
        <div class="row-actions"><button type="button" data-agha-all="missing">Select all</button><button type="button" data-agha-none="missing">Select none</button></div>
      </header>
      ${rows}
    </section>
  </div>`;
}

function aghaOursRow(item) {
  return `<label class="agha-row" data-agha-item><input type="checkbox" data-agha-delete-choice data-handle="${escapeHtml(item.handle || "")}"><span><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.type || "No type")} · ${money(item.from)} · ${escapeHtml(item.handle || "")}</small></span></label>`;
}

function aghaOursReport(preview) {
  const rules = preview.rules || {};
  const unmatched = rules.unmatched || [];
  const extra = Math.max(0, (rules.unmatchedTotal || unmatched.length) - unmatched.length);
  if (!unmatched.length) {
    return `<p class="notice">Every new catalog item matched something on Agha Station.</p>`;
  }
  const rows = unmatched.map((item) => aghaOursRow(item)).join("");
  return `<div class="agha-review">
    <div class="agha-review-bar">
      <input data-agha-filter placeholder="Filter list">
      <button class="btn danger" type="button" data-agha-delete-save>Delete chosen</button>
    </div>
    <section class="agha-rule" data-agha-group="ours">
      <header>
        <div>
          <h2>Not on Agha (${rules.unmatchedTotal ?? unmatched.length})</h2>
          <p>Your new items Agha does not have. Used games and consoles are skipped. Tick items, or Select all, then delete them from your catalog.${extra ? ` ${extra} more not shown (newest first).` : ""}</p>
        </div>
        <div class="row-actions"><button type="button" data-agha-all="ours">Select all</button><button type="button" data-agha-none="ours">Select none</button></div>
      </header>
      ${rows}
    </section>
  </div>`;
}

function aghaSyncReport(preview) {
  const rules = preview.rules || {};
  const drops = rules.drops || [];
  const raised = rules.raised || [];
  const dropRows = drops.map((item) => {
    const price = item.to ?? item.offers?.[0]?.to;
    return `<label class="agha-row" data-agha-item><input type="checkbox" data-agha-choice data-handle="${escapeHtml(item.handle)}" data-price="${price}"><span><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.type || "No type")} · ${money(item.from)} → ${money(price)}</small></span></label>`;
  }).join("");
  const raisedRows = raised.map((item) => aghaInfoRow(item, `${money(item.from)} → ${money(item.to)} (saved)`)).join("");
  const sections = [];
  if (raised.length) {
    sections.push(`<section class="agha-rule" data-agha-group="raised"><header><div><h2>Raised to Agha + $5 (${raised.length})</h2><p>These were below Agha + $5 and were updated automatically.</p></div></header>${raisedRows}</section>`);
  }
  if (drops.length) {
    sections.push(`<section class="agha-rule" data-agha-group="drops"><header><div><h2>Lower price ($4+ drop) (${drops.length})</h2><p>Tick the ones you want to lower, then save.</p></div><div class="row-actions"><button type="button" data-agha-all="drops">Select all</button><button type="button" data-agha-none="drops">Select none</button></div></header>${dropRows}</section>`);
  }
  if (!sections.length) {
    return `<p class="notice">No price needed raising or lowering for matched items.</p>`;
  }
  const saveBar = drops.length
    ? `<div class="agha-review-bar"><input data-agha-filter placeholder="Filter lists"><button class="btn pink" type="button" data-agha-save>Save chosen drops</button></div>`
    : `<div class="agha-review-bar"><input data-agha-filter placeholder="Filter lists"></div>`;
  return `<div class="agha-review">${saveBar}${sections.join("")}</div>`;
}

function bindAghaReview(review) {
  const save = review.querySelector("[data-agha-save]");
  if (save) save.onclick = () => saveAghaChoices(review);
  const addSave = review.querySelector("[data-agha-add-save]");
  if (addSave) addSave.onclick = () => saveAghaAdds(review);
  const deleteSave = review.querySelector("[data-agha-delete-save]");
  if (deleteSave) deleteSave.onclick = () => saveAghaDeletes(review);
  review.querySelectorAll("[data-agha-all]").forEach((control) => {
    control.onclick = () => {
      const group = review.querySelector(`[data-agha-group="${control.dataset.aghaAll}"]`);
      group?.querySelectorAll('input[type="checkbox"]').forEach((box) => { box.checked = true; });
    };
  });
  review.querySelectorAll("[data-agha-none]").forEach((control) => {
    control.onclick = () => review.querySelectorAll(`[data-agha-group="${control.dataset.aghaNone}"] input[type="checkbox"]`).forEach((box) => {
      box.checked = false;
    });
  });
  const filter = review.querySelector("[data-agha-filter]");
  if (filter) filter.oninput = () => {
    const query = filter.value.trim().toLowerCase();
    review.querySelectorAll("[data-agha-item]").forEach((row) => {
      row.hidden = query.length > 0 && !row.textContent.toLowerCase().includes(query);
    });
  };
}

function aghaBusy(busy) {
  ["#agha-new", "#agha-ours", "#agha-prices"].forEach((selector) => {
    const button = document.querySelector(selector);
    if (button) button.disabled = busy;
  });
}

async function runAghaCheck(scope) {
  const note = document.querySelector("#agha-note");
  const review = document.querySelector("#agha-review");
  aghaBusy(true);
  review.innerHTML = "";
  note.textContent = scope === "new"
    ? "Checking Agha for new games, consoles, and devices you do not have..."
    : scope === "ours"
      ? "Checking your new catalog for items Agha does not have..."
      : "Syncing matched items with Agha + $5...";
  try {
    const preview = await api("/api/admin/prices/agha", { method: "POST", body: { scope } });
    if (scope === "new") {
      const total = preview.rules?.unmatchedTotal ?? 0;
      const shown = (preview.rules?.unmatched || []).length;
      note.textContent = total
        ? `${total} Agha item${total === 1 ? "" : "s"} missing from your store${total > shown ? ` (showing ${shown} newest)` : ""}. Tick to approve, then add.`
        : "You already carry every new Agha item we could match.";
      review.innerHTML = aghaNewReport(preview);
    } else if (scope === "ours") {
      const total = preview.rules?.unmatchedTotal ?? 0;
      const shown = (preview.rules?.unmatched || []).length;
      note.textContent = total
        ? `${total} of your new item${total === 1 ? "" : "s"} not on Agha${total > shown ? ` (showing ${shown} newest)` : ""}.`
        : "All your new catalog items appear on Agha Station.";
      review.innerHTML = aghaOursReport(preview);
    } else {
      const drops = (preview.rules?.drops || []).length;
      const raised = preview.raised ?? (preview.rules?.raised || []).length;
      note.textContent = `Raised ${raised} price${raised === 1 ? "" : "s"}. ${drops} waiting to lower (if you choose).`;
      review.innerHTML = aghaSyncReport(preview);
    }
    bindAghaReview(review);
  } catch (error) {
    if (!error.silent) note.textContent = error.message;
  } finally {
    aghaBusy(false);
  }
}

async function saveAghaChoices(review) {
  const updates = [...review.querySelectorAll("[data-agha-choice]:checked")].map((input) => ({
    handle: input.dataset.handle,
    price: Number(input.dataset.price),
  }));
  const note = document.querySelector("#agha-note");
  if (!updates.length) {
    note.textContent = "Choose at least one price before saving.";
    return;
  }
  if (!confirm(`Save ${updates.length} chosen prices?`)) return;
  const button = review.querySelector("[data-agha-save]");
  button.disabled = true;
  try {
    const result = await api("/api/admin/prices/agha", { method: "POST", body: { apply: true, updates } });
    await renderProducts();
    const done = document.querySelector("#agha-note");
    if (done) done.textContent = `Saved ${result.updated} prices.`;
  } catch (error) {
    if (!error.silent) note.textContent = error.message;
    button.disabled = false;
  }
}

async function saveAghaAdds(review) {
  const fallback = review.querySelector("[data-agha-fallback-type]")?.value || "";
  const knownTypes = new Set(productTypes);
  const items = [...review.querySelectorAll("[data-agha-add-choice]:checked")].map((input) => {
    const typed = input.dataset.type || "";
    return {
      title: input.dataset.title || "",
      handle: input.dataset.handle || "",
      type: typed && knownTypes.has(typed) ? typed : "",
      price: Number(input.dataset.price),
      image: input.dataset.image || "",
    };
  });
  const note = document.querySelector("#agha-note");
  if (!items.length) {
    note.textContent = "Tick at least one item to approve before adding.";
    return;
  }
  if (!fallback && items.some((item) => !item.type)) {
    note.textContent = "Pick a category for items Agha listed without one.";
    return;
  }
  if (!confirm(`Add ${items.length} approved item${items.length === 1 ? "" : "s"} to your store?`)) return;
  const button = review.querySelector("[data-agha-add-save]");
  button.disabled = true;
  try {
    const result = await api("/api/admin/prices/agha", {
      method: "POST",
      body: { apply: true, action: "add", type: fallback, items },
    });
    productPage = 1;
    productQuery = "";
    productType = "";
    productCondition = "new";
    await renderProducts();
    const done = document.querySelector("#agha-note");
    if (done) done.textContent = `Added ${result.added} item${result.added === 1 ? "" : "s"} from Agha.`;
  } catch (error) {
    if (!error.silent) note.textContent = error.message;
    button.disabled = false;
  }
}

async function saveAghaDeletes(review) {
  const handles = [...review.querySelectorAll("[data-agha-delete-choice]:checked")]
    .map((input) => input.dataset.handle || "")
    .filter(Boolean);
  const note = document.querySelector("#agha-note");
  if (!handles.length) {
    note.textContent = "Tick at least one item before deleting.";
    return;
  }
  if (!confirm(`Delete ${handles.length} item${handles.length === 1 ? "" : "s"} from your catalog? This cannot be undone.`)) return;
  const button = review.querySelector("[data-agha-delete-save]");
  button.disabled = true;
  try {
    const result = await api("/api/admin/prices/agha", {
      method: "POST",
      body: { apply: true, action: "delete", handles },
    });
    productPage = 1;
    await renderProducts();
    const done = document.querySelector("#agha-note");
    if (done) done.textContent = `Deleted ${result.deleted} item${result.deleted === 1 ? "" : "s"} not found on Agha.`;
  } catch (error) {
    if (!error.silent) note.textContent = error.message;
    button.disabled = false;
  }
}

function bindProductForm(form) {
  if (!form) return;
  form.onsubmit = saveProduct;
  const file = form.querySelector('input[name="file"]');
  const frame = form.querySelector(".edit-photo-frame");
  if (!file || !frame) return;
  file.onchange = () => {
    const chosen = file.files && file.files[0];
    if (!chosen) return;
    const empty = frame.querySelector(".edit-photo-empty");
    if (empty) empty.remove();
    let img = frame.querySelector("img");
    if (!img) {
      img = document.createElement("img");
      img.alt = "";
      frame.append(img);
    }
    img.src = URL.createObjectURL(chosen);
    const caption = form.querySelector(".edit-photo > span");
    if (caption) caption.textContent = "New photo";
  };
}

function productCountsAsUsed(handle, type) {
  const h = String(handle || "").toLowerCase();
  const t = String(type || "").toLowerCase();
  return h.includes("-used") || t.includes("used");
}

async function saveProduct(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const file = form.file.files[0];
  let image = form.image.value.trim();
  if (file) {
    const body = new FormData();
    body.append("file", file);
    const uploaded = await api("/api/admin/upload", { method: "POST", body });
    image = uploaded.image;
  }
  const payload = {
    handle: form.handle.value,
    title: form.title.value,
    type: form.type.value,
    price: form.price.value,
    compare: form.compare.value,
    image,
    blurb: form.blurb.value,
    visible: form.visible.checked,
    inStock: form.inStock.checked,
  };
  let savedHandle = "";
  try {
    const result = await api("/api/admin/products", { method: "POST", body: payload });
    savedHandle = result.handle || payload.handle;
  } catch (error) {
    const note = document.querySelector("#product-note");
    if (note && !error.silent) note.textContent = error.message;
    return;
  }
  const savedAsUsed = productCountsAsUsed(savedHandle, payload.type);
  productPage = 1;
  productQuery = savedHandle;
  productType = "";
  productCondition = savedAsUsed ? "used" : "new";
  await renderProducts();
  const note = document.querySelector("#product-note");
  if (!note) return;
  note.textContent = savedAsUsed
    ? `Saved “${savedHandle}”. It is under Used below (handle or category contains “used”).`
    : `Saved “${savedHandle}”. It is at the top of the New list below.`;
}

function orderItems(order) {
  const raw = order.items;
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function renderOrders() {
  const data = await api("/api/admin/orders");
  root.innerHTML = data.orders.length ? `<div class="table-wrap"><table class="admin-table orders"><thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Status</th></tr></thead><tbody>
    ${data.orders.map((order) => {
      const lines = orderItems(order).map((item) => {
        const qty = Number(item.qty) || 1;
        const price = Number(item.price) || 0;
        return `<span>${escapeHtml(item.title || "Item")} × ${qty} · ${money(price * qty)}</span>`;
      }).join("");
      const phone = String(order.phone || "").trim();
      return `<tr>
      <td><span class="num">${escapeHtml(order.id.slice(0, 8))}</span><br><span class="notice">${escapeHtml(order.created_at.slice(0, 16).replace("T", " "))}</span></td>
      <td>${escapeHtml(order.name)}<div class="order-meta">${phone ? `<a href="tel:${escapeHtml(phone)}">${escapeHtml(phone)}</a>` : "<span>No phone saved</span>"}<span class="notice">${escapeHtml(order.email)}</span><span class="notice">${escapeHtml(order.address)}</span></div></td>
      <td><div class="order-lines">${lines || "<span class=\"notice\">No items stored</span>"}</div></td>
      <td class="num">${money(order.total)}</td>
      <td><select data-status="${escapeHtml(order.id)}">${["new", "confirmed", "shipped", "cancelled"].map((status) => `<option ${status === order.status ? "selected" : ""}>${status}</option>`).join("")}</select></td>
    </tr>`;
    }).join("")}
  </tbody></table></div>` : `<div class="panel-card empty">No orders yet. <a href="index.html">They show up after a customer checks out.</a></div>`;
  root.querySelectorAll("[data-status]").forEach((select) => select.onchange = () => {
    api("/api/admin/orders", { method: "POST", body: { id: select.dataset.status, status: select.value } });
  });
}

async function renderCustomers() {
  const data = await api("/api/admin/users");
  root.innerHTML = `<div class="table-wrap"><table class="admin-table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th></th></tr></thead><tbody>
    ${data.users.map((user) => `<tr>
      <td>${escapeHtml(user.name)}</td>
      <td>${escapeHtml(user.email)}</td>
      <td><select data-role="${escapeHtml(user.id)}"><option ${user.role === "customer" ? "selected" : ""}>customer</option><option ${user.role === "admin" ? "selected" : ""}>admin</option></select></td>
      <td><button class="danger" type="button" data-remove="${escapeHtml(user.id)}">Delete</button></td>
    </tr>`).join("")}
  </tbody></table></div>`;
  root.querySelectorAll("[data-role]").forEach((select) => select.onchange = () => {
    api("/api/admin/users", { method: "POST", body: { id: select.dataset.role, role: select.value } });
  });
  root.querySelectorAll("[data-remove]").forEach((button) => button.onclick = async () => {
    if (!confirm("Delete this account?")) return;
    await api("/api/admin/users", { method: "POST", body: { id: button.dataset.remove, delete: true } });
    renderCustomers();
  });
}

async function renderContent() {
  const [settingsData, pagesData] = await Promise.all([api("/api/admin/settings"), api("/api/admin/pages")]);
  const settings = settingsData.settings;
  const announcements = Array.isArray(settings.announcements) ? settings.announcements.join("\n") : "";
  root.innerHTML = `<form class="content-form" id="settings-form">
    <h2 class="section-label">Store text</h2>
    <label class="field"><span>Hero title</span><input name="hero_title" value="${escapeHtml(settings.hero_title || "")}"></label>
    <label class="field"><span>Announcements, one per line</span><textarea name="announcements" rows="4">${escapeHtml(announcements)}</textarea></label>
    <div class="split">
      <label class="field"><span>Email</span><input name="contact_email" value="${escapeHtml(settings.contact_email || "")}"></label>
      <label class="field"><span>Phone</span><input name="contact_phone" value="${escapeHtml(settings.contact_phone || "")}"></label>
    </div>
    <div class="split">
      <label class="field"><span>WhatsApp number</span><input name="whatsapp" value="${escapeHtml(settings.whatsapp || "")}"></label>
      <label class="field"><span>Address</span><input name="address" value="${escapeHtml(settings.address || "")}"></label>
    </div>
    <label class="field"><span>New release handles, separated by commas. Grand Theft Auto VI stays first unless you change this.</span><textarea name="new_release_handles" rows="3">${escapeHtml(settings.new_release_handles || "")}</textarea></label>
    <label class="field"><span>Featured product handles, separated by commas. Each game can show a new price and a used price.</span><textarea name="featured_handles" rows="3">${escapeHtml(settings.featured_handles || "")}</textarea></label>
    <label class="field"><span>Footer line</span><input name="footer_blurb" value="${escapeHtml(settings.footer_blurb || "")}"></label>
    <label class="field"><span>Google sign-in client ID</span><input name="google_client_id" value="${escapeHtml(settings.google_client_id || "")}" placeholder="xxxx.apps.googleusercontent.com"></label>
    <div class="split">
      <label class="field"><span>Favorites title</span><input name="favorites_title" value="${escapeHtml(settings.favorites_title || "")}"></label>
      <label class="field"><span>Favorites text</span><input name="favorites_text" value="${escapeHtml(settings.favorites_text || "")}"></label>
    </div>
    <h2 class="section-label">Pictures</h2>
    ${["category_ps4", "category_ps5", "category_used_ps4", "category_used_ps5", "category_gaming", "category_consoles", "spotlight_image", "champions_image"].map((key) => `<label class="field"><span>${escapeHtml(key.replaceAll("_", " "))}</span><input name="${key}" value="${escapeHtml(settings[key] || "")}" placeholder="Leave blank to keep the current picture"></label>`).join("")}
    <h2 class="section-label">Reviews</h2>
    <div class="split">
      <label class="field"><span>Spotlight kicker</span><input name="spotlight_kicker" value="${escapeHtml(settings.spotlight_kicker || "")}"></label>
      <label class="field"><span>Spotlight title</span><input name="spotlight_title" value="${escapeHtml(settings.spotlight_title || "")}"></label>
    </div>
    <label class="field"><span>Spotlight text</span><input name="spotlight_text" value="${escapeHtml(settings.spotlight_text || "")}"></label>
    <div class="split">
      <label class="field"><span>Champions title</span><input name="champions_title" value="${escapeHtml(settings.champions_title || "")}"></label>
      <label class="field"><span>Champions text</span><input name="champions_text" value="${escapeHtml(settings.champions_text || "")}"></label>
    </div>
    ${[1, 2, 3, 4, 5].map((n) => `<div class="split"><label class="field"><span>Review ${n}</span><input name="review_${n}_text" value="${escapeHtml(settings[`review_${n}_text`] || "")}"></label><label class="field"><span>Name</span><input name="review_${n}_name" value="${escapeHtml(settings[`review_${n}_name`] || "")}"></label></div>`).join("")}
    <h2 class="section-label">Video</h2>
    <label class="field"><span>Replace homepage video</span><input name="hero" type="file" accept="video/webm"></label>
    <label class="field"><span>Replace the lower homepage video</span><input name="begin" type="file" accept="video/webm"></label>
    <label class="field"><span>Upload a picture and copy its path into an image field</span><input name="picture" type="file" accept="image/*"></label>
    <button class="btn pink" type="submit">Save store content</button>
    <p class="notice" id="content-note"></p>
  </form>
  <h2 class="section-label">Pages</h2>
  ${pagesData.pages.map((page) => `<form class="content-form" data-page-form>
    <input type="hidden" name="slug" value="${escapeHtml(page.slug)}">
    <label class="field"><span>${escapeHtml(page.slug)} title</span><input name="title" value="${escapeHtml(page.title)}"></label>
    <label class="field"><span>Text</span><textarea name="body" rows="4">${escapeHtml(page.body)}</textarea></label>
    <button class="btn" type="submit">Save page</button>
  </form>`).join("")}`;
  document.querySelector("#settings-form").onsubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (form.hero.files[0]) {
      const body = new FormData();
      body.append("file", form.hero.files[0]);
      body.append("kind", "hero");
      await api("/api/admin/upload", { method: "POST", body });
    }
    if (form.begin.files[0]) {
      const body = new FormData();
      body.append("file", form.begin.files[0]);
      body.append("kind", "begin");
      await api("/api/admin/upload", { method: "POST", body });
    }
    const payload = {
      hero_title: form.hero_title.value,
      announcements: form.announcements.value.split("\n"),
      contact_email: form.contact_email.value,
      contact_phone: form.contact_phone.value,
      whatsapp: form.whatsapp.value,
      address: form.address.value,
      google_client_id: form.google_client_id.value,
      featured_handles: form.featured_handles.value,
      new_release_handles: form.new_release_handles.value,
    };
    ["footer_blurb", "favorites_title", "favorites_text", "category_ps4", "category_ps5", "category_used_ps4", "category_used_ps5", "category_gaming", "category_consoles", "spotlight_image", "spotlight_kicker", "spotlight_title", "spotlight_text", "champions_image", "champions_title", "champions_text", "review_1_text", "review_1_name", "review_2_text", "review_2_name", "review_3_text", "review_3_name", "review_4_text", "review_4_name", "review_5_text", "review_5_name"].forEach((key) => {
      payload[key] = form.elements[key].value;
    });
    let uploadedPath = "";
    if (form.picture.files[0]) {
      const body = new FormData();
      body.append("file", form.picture.files[0]);
      const uploaded = await api("/api/admin/upload", { method: "POST", body });
      uploadedPath = uploaded.image;
    }
    await api("/api/admin/settings", { method: "POST", body: payload });
    document.querySelector("#content-note").textContent = uploadedPath ? `Saved. Picture path: ${uploadedPath}` : "Saved.";
  };
  root.querySelectorAll("[data-page-form]").forEach((form) => form.onsubmit = async (event) => {
    event.preventDefault();
    await api("/api/admin/pages", {
      method: "POST",
      body: { slug: form.slug.value, title: form.title.value, body: form.body.value },
    });
    form.querySelector("button").textContent = "Saved";
  });
}

document.querySelectorAll("[data-panel]").forEach((button) => button.onclick = () => show(button.dataset.panel));
document.querySelectorAll("[data-staff-logout]").forEach((button) => button.onclick = async () => {
  await fetch("/api/auth/logout", { method: "POST" });
  location.reload();
});
document.querySelector("[data-staff-login]").onsubmit = async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const note = form.querySelector("[data-gate-error]");
  const response = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: form.email.value, password: form.password.value }),
  });
  const data = await response.json().catch(() => ({}));
  if (data.unavailable) return;
  if (!response.ok) { note.textContent = data.error || "Could not sign in."; return; }
  if (data.user.role !== "admin") {
    note.textContent = "That account is a customer. Use the store sign in.";
    await fetch("/api/auth/logout", { method: "POST" });
    return;
  }
  showApp(data.user);
  show("overview");
};
api("/api/auth/me").then((data) => {
  if (!data.user) showGate();
  else if (data.user.role !== "admin") showGate("customer");
  else { showApp(data.user); show("overview"); }
}).catch((error) => {
  showGate();
  if (error.silent) return;
  const note = document.querySelector("[data-gate-error]");
  if (note) note.textContent = error.message || "Could not open the staff desk.";
});
