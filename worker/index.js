var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker/api.ts
var SESSION_DAYS = 14;
var PBKDF2_ITERATIONS = 1e5;
async function handleApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (request.method === "POST" && !sameOrigin(request)) {
    return json({ error: "Request blocked" }, 403);
  }
  try {
    return await (async () => {
      if (request.method === "POST" && path === "/api/auth/register") return register(request, env);
      if (request.method === "POST" && path === "/api/auth/login") return login(request, env);
      if (request.method === "POST" && path === "/api/auth/issue-password") {
        return json({ error: "Create your account on the account page, then sign in with your password." }, 400);
      }
      if (request.method === "POST" && path === "/api/auth/google") return googleLogin(request, env);
      if (request.method === "POST" && path === "/api/auth/clerk") return clerkLogin(request, env);
      if (request.method === "POST" && path === "/api/auth/clerk-password") return clerkSetPassword(request, env);
      if (request.method === "GET" && path === "/api/auth/config") return authConfig(env);
      if (request.method === "POST" && path === "/api/auth/logout") return logout(request, env);
      if (request.method === "POST" && path === "/api/auth/password") return changePassword(request, env);
      if (request.method === "POST" && path === "/api/auth/profile") return updateProfile(request, env);
      if (request.method === "GET" && path === "/api/auth/me") return me(request, env);
      if (request.method === "GET" && path === "/api/catalog") return catalog(request, env);
      if (request.method === "GET" && path === "/api/settings") return publicSettings(env);
      if (request.method === "GET" && path === "/api/pages") return publicPage(url, env);
      if (request.method === "POST" && path === "/api/orders") return placeOrder(request, env);
      if (request.method === "GET" && path === "/api/orders/mine") return myOrders(request, env);
      const user = await currentUser(request, env);
      if (!user || user.role !== "admin") return json({ error: "Admin login required" }, 401);
      if (request.method === "GET" && path === "/api/admin/summary") return summary(env);
      if (request.method === "GET" && path === "/api/admin/products") return adminProducts(url, env);
      if (request.method === "POST" && path === "/api/admin/products") return saveProduct(request, env);
      if (request.method === "POST" && path === "/api/admin/products/stock") return setProductStock(request, env);
      if (request.method === "DELETE" && path.startsWith("/api/admin/products/")) return deleteProduct(path, env);
      if (request.method === "POST" && path === "/api/admin/prices/agha") return matchAghaPrices(request, env);
      if (request.method === "POST" && path === "/api/admin/import") return importCatalog(request, env);
      if (request.method === "POST" && path === "/api/admin/upload") return uploadMedia(request, env);
      if (request.method === "GET" && path === "/api/admin/settings") return publicSettings(env);
      if (request.method === "POST" && path === "/api/admin/settings") return saveSettings(request, env);
      if (request.method === "GET" && path === "/api/admin/pages") return allPages(env);
      if (request.method === "POST" && path === "/api/admin/pages") return savePage(request, env);
      if (request.method === "GET" && path === "/api/admin/orders") return allOrders(env);
      if (request.method === "POST" && path === "/api/admin/orders") return updateOrder(request, env);
      if (request.method === "GET" && path === "/api/admin/users") return allUsers(env);
      if (request.method === "POST" && path === "/api/admin/users") return updateUser(request, env, user);
      return json({ error: "Not found" }, 404);
    })();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(JSON.stringify({ message: "api failed", path, error: message }));
    if (message.includes("daily row read limit")) return json({ unavailable: true }, 503);
    return json({ error: "Something went wrong" }, 500);
  }
}
__name(handleApi, "handleApi");
function json(data, status = 200, extra) {
  const headers = new Headers(extra);
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("cache-control", "no-store");
  return new Response(JSON.stringify(data), { status, headers });
}
__name(json, "json");
function sameOrigin(request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  return origin === new URL(request.url).origin;
}
__name(sameOrigin, "sameOrigin");
function cookieToken(request) {
  const header = request.headers.get("cookie") || "";
  const match = header.match(/(?:^|;\s*)session=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}
__name(cookieToken, "cookieToken");
function sessionCookie(token, maxAge) {
  const secure = "HttpOnly; Secure; SameSite=Lax; Path=/";
  return maxAge > 0 ? `session=${encodeURIComponent(token)}; ${secure}; Max-Age=${maxAge}` : `session=; ${secure}; Max-Age=0`;
}
__name(sessionCookie, "sessionCookie");
async function currentUser(request, env) {
  const token = cookieToken(request);
  if (!token) return null;
  const now = Math.floor(Date.now() / 1e3);
  const row = await env.DB.prepare(
    `SELECT users.id, users.email, users.name, users.password_hash, users.role, users.created_at,
            users.phone, users.address, users.google_sub
     FROM sessions JOIN users ON users.id = sessions.user_id
     WHERE sessions.token = ? AND sessions.expires_at > ?`
  ).bind(token, now).first();
  return row ?? null;
}
__name(currentUser, "currentUser");
function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    phone: user.phone || "",
    address: user.address || "",
    hasPassword: String(user.password_hash || "").startsWith("pbkdf2$")
  };
}
__name(publicUser, "publicUser");
async function hashPassword(password, salt = crypto.getRandomValues(new Uint8Array(16))) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: PBKDF2_ITERATIONS },
    key,
    256
  );
  return `pbkdf2$${PBKDF2_ITERATIONS}$${bytesToBase64(salt)}$${bytesToBase64(new Uint8Array(bits))}`;
}
__name(hashPassword, "hashPassword");
async function verifyPassword(password, stored) {
  const [scheme, rounds, saltB64, hashB64] = stored.split("$");
  if (scheme !== "pbkdf2" || !saltB64 || !hashB64) return false;
  const salt = base64ToBytes(saltB64);
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: Number(rounds) || PBKDF2_ITERATIONS },
    key,
    256
  );
  return bytesToBase64(new Uint8Array(bits)) === hashB64;
}
__name(verifyPassword, "verifyPassword");
function bytesToBase64(bytes) {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text);
}
__name(bytesToBase64, "bytesToBase64");
function base64ToBytes(value) {
  const text = atob(value);
  const bytes = new Uint8Array(text.length);
  for (let index = 0; index < text.length; index += 1) bytes[index] = text.charCodeAt(index);
  return bytes;
}
__name(base64ToBytes, "base64ToBytes");
async function readJson(request) {
  const data = await request.json();
  return data && typeof data === "object" ? data : {};
}
__name(readJson, "readJson");
function clean(value, max = 200) {
  return String(value ?? "").trim().slice(0, max);
}
__name(clean, "clean");
async function register(_request, _env) {
  return json({ error: "Create your account on the account page." }, 400);
}
__name(register, "register");
async function login(request, env) {
  const body = await readJson(request);
  const email = clean(body.email, 160).toLowerCase();
  const password = String(body.password ?? "");
  const user = await env.DB.prepare("SELECT * FROM users WHERE email = ?").bind(email).first();
  if (clerkCanUseEmail(email) && user?.role !== "admin") {
    return json({ error: "Sign in on the account page with your email and password. Your orders stay on this email." }, 400);
  }
  const ok = user ? await verifyPassword(password, user.password_hash) : await verifyPassword(password, "pbkdf2$100000$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=");
  if (!user || !ok) return json({ error: "Email or password is incorrect" }, 401);
  return startSession(user, env);
}
__name(login, "login");
function clerkEnv(env) {
  const source = env;
  return {
    publishableKey: clean(source.CLERK_PUBLISHABLE_KEY, 2e3),
    secretKey: clean(source.CLERK_SECRET_KEY, 2e3)
  };
}
__name(clerkEnv, "clerkEnv");
function clerkFrontendApi(publishableKey) {
  const encoded = publishableKey.split("_").slice(2).join("_");
  if (!encoded) return "";
  try {
    const domain = new TextDecoder().decode(decodeBase64Url(encoded)).replace(/\$+$/, "");
    return /^[a-z0-9.-]+$/i.test(domain) ? domain : "";
  } catch {
    return "";
  }
}
__name(clerkFrontendApi, "clerkFrontendApi");
function decodeBase64Url(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - value.length % 4) % 4);
  return base64ToBytes(padded);
}
__name(decodeBase64Url, "decodeBase64Url");
async function authConfig(env) {
  let google = "";
  try {
    google = await googleClientId(env);
  } catch {
    google = "";
  }
  return json({ googleClientId: google, clerkPublishableKey: clerkEnv(env).publishableKey });
}
__name(authConfig, "authConfig");
async function clerkLogin(request, env) {
  const { publishableKey, secretKey } = clerkEnv(env);
  const issuer = `https://${clerkFrontendApi(publishableKey)}`;
  if (!secretKey || issuer === "https://") return json({ error: "Clerk sign-in is not set up yet" }, 503);
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const payload = await verifyClerkToken(token, issuer);
  if (!payload) return json({ error: "Clerk sign-in failed" }, 401);
  const info = await fetch(`https://api.clerk.com/v1/users/${encodeURIComponent(payload.sub)}`, {
    headers: { Authorization: `Bearer ${secretKey}` }
  });
  const clerkUser = await info.json().catch(() => null);
  const emailRow = clerkUser?.email_addresses?.find((item) => item.id === clerkUser.primary_email_address_id) || clerkUser?.email_addresses?.[0];
  const email = clean(emailRow?.email_address, 160).toLowerCase();
  const verified = !emailRow?.verification || emailRow.verification.status === "verified";
  if (!info.ok || clerkUser?.id !== payload.sub || !email.includes("@") || !verified) {
    return json({ error: "Clerk sign-in failed" }, 401);
  }
  const name = clean(`${clerkUser?.first_name || ""} ${clerkUser?.last_name || ""}`.trim() || email.split("@")[0], 80);
  let user = await env.DB.prepare("SELECT * FROM users WHERE email = ?").bind(email).first();
  if (!user) {
    const admins = await env.DB.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'").first();
    const role = Number(admins?.n || 0) === 0 ? "admin" : "customer";
    const id = crypto.randomUUID();
    await env.DB.prepare(
      "INSERT INTO users (id, email, name, password_hash, role, created_at, phone, address) VALUES (?, ?, ?, 'clerk', ?, ?, '', '')"
    ).bind(id, email, name, role, (/* @__PURE__ */ new Date()).toISOString()).run();
    user = await env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(id).first();
  }
  if (!user) return json({ error: "Could not sign in with Clerk" }, 500);
  if (user.role !== "admin" && user.password_hash !== "clerk" && clerkUser?.password_enabled) {
    await env.DB.prepare("UPDATE users SET password_hash = 'clerk' WHERE id = ?").bind(user.id).run();
    user = { ...user, password_hash: "clerk" };
  }
  return startSession(user, env);
}
__name(clerkLogin, "clerkLogin");
async function clerkSetPassword(request, env) {
  const { publishableKey, secretKey } = clerkEnv(env);
  const issuer = `https://${clerkFrontendApi(publishableKey)}`;
  if (!secretKey || issuer === "https://") return json({ error: "Clerk sign-in is not set up yet" }, 503);
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const identity = await verifyClerkToken(token, issuer);
  if (!identity) return json({ error: "Clerk sign-in failed" }, 401);
  const body = await readJson(request);
  const password = String(body.password ?? "");
  if (password.length < 8) return json({ error: "Use at least 8 characters." }, 400);
  const updated = await fetch(`https://api.clerk.com/v1/users/${encodeURIComponent(identity.sub)}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${secretKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ password, sign_out_of_other_sessions: false })
  });
  const result = await updated.json().catch(() => null);
  if (!updated.ok || !result?.password_enabled) {
    const raw = result?.errors?.[0]?.long_message || result?.errors?.[0]?.message || "";
    const error = raw && !raw.includes(password) ? clean(raw, 180) : "The password could not be saved.";
    return json({ error }, 400);
  }
  const session = await clerkLogin(request, env);
  if (session.ok) return session;
  return json({ error: "Your password is saved. Sign in with it.", passwordSaved: true }, 409);
}
__name(clerkSetPassword, "clerkSetPassword");
async function verifyClerkToken(token, issuer) {
  const [headerPart, payloadPart, signaturePart] = token.split(".");
  if (!headerPart || !payloadPart || !signaturePart) return null;
  let header;
  let payload;
  try {
    header = JSON.parse(new TextDecoder().decode(decodeBase64Url(headerPart)));
    payload = JSON.parse(new TextDecoder().decode(decodeBase64Url(payloadPart)));
  } catch {
    return null;
  }
  const now = Math.floor(Date.now() / 1e3);
  if (header.alg !== "RS256" || !header.kid || payload.iss !== issuer || !payload.sub?.startsWith("user_")) return null;
  if (!payload.exp || payload.exp < now || payload.nbf && payload.nbf > now + 60) return null;
  const keys = await fetch(`${issuer}/.well-known/jwks.json`).then((response) => response.json()).catch(() => null);
  const jwk = keys?.keys?.find((key2) => key2.kid === header.kid && key2.kty === "RSA" && key2.n && key2.e);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey(
    "jwk",
    { kty: "RSA", n: jwk.n, e: jwk.e, alg: "RS256" },
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"]
  );
  const valid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    key,
    decodeBase64Url(signaturePart),
    new TextEncoder().encode(`${headerPart}.${payloadPart}`)
  );
  return valid ? { sub: payload.sub } : null;
}
__name(verifyClerkToken, "verifyClerkToken");
async function googleClientId(env) {
  const fromEnv = clean(env.GOOGLE_CLIENT_ID, 200);
  if (fromEnv) return fromEnv;
  const row = await env.DB.prepare("SELECT value FROM settings WHERE key = 'google_client_id'").first();
  return clean(row?.value, 200);
}
__name(googleClientId, "googleClientId");
async function googleLogin(_request, _env) {
  return json({ error: "Continue with Google from the account page." }, 400);
}
__name(googleLogin, "googleLogin");
async function updateProfile(request, env) {
  const user = await currentUser(request, env);
  if (!user) return json({ error: "Login required" }, 401);
  const body = await readJson(request);
  const name = clean(body.name, 80) || user.name;
  const phone = clean(body.phone, 40);
  const address = clean(body.address, 240);
  if (name.length < 2) return json({ error: "Enter your name" }, 400);
  if (phone.length < 6) return json({ error: "Enter your phone number" }, 400);
  if (address.length < 4) return json({ error: "Enter your delivery address" }, 400);
  await env.DB.prepare("UPDATE users SET name = ?, phone = ?, address = ? WHERE id = ?").bind(name, phone, address, user.id).run();
  const next = await env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(user.id).first();
  if (!next) return json({ error: "Could not save your details" }, 500);
  return json({ user: publicUser(next) });
}
__name(updateProfile, "updateProfile");
function clerkCanUseEmail(email) {
  const domain = email.split("@")[1] || "";
  return domain.includes(".") && !domain.endsWith(".local") && !domain.endsWith(".invalid");
}
__name(clerkCanUseEmail, "clerkCanUseEmail");
async function startSession(user, env, status = 200, extra = {}) {
  const token = bytesToBase64(crypto.getRandomValues(new Uint8Array(32))).replaceAll("+", "-").replaceAll("/", "_");
  const expires = Math.floor(Date.now() / 1e3) + SESSION_DAYS * 86400;
  await env.DB.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)").bind(token, user.id, expires).run();
  return json({ user: publicUser(user), ...extra }, status, { "set-cookie": sessionCookie(token, SESSION_DAYS * 86400) });
}
__name(startSession, "startSession");
async function logout(request, env) {
  const token = cookieToken(request);
  if (token) await env.DB.prepare("DELETE FROM sessions WHERE token = ?").bind(token).run();
  return json({ ok: true }, 200, { "set-cookie": sessionCookie("", 0) });
}
__name(logout, "logout");
async function changePassword(request, env) {
  const user = await currentUser(request, env);
  if (!user) return json({ error: "Login required" }, 401);
  const body = await readJson(request);
  const next = String(body.password ?? "");
  if (next.length < 8) return json({ error: "Use at least 8 characters" }, 400);
  const social = !String(user.password_hash || "").startsWith("pbkdf2$");
  if (!social && !await verifyPassword(String(body.current ?? ""), user.password_hash)) {
    return json({ error: "Current password is incorrect" }, 401);
  }
  await env.DB.prepare("UPDATE users SET password_hash = ? WHERE id = ?").bind(await hashPassword(next), user.id).run();
  return json({ ok: true });
}
__name(changePassword, "changePassword");
async function me(request, env) {
  const user = await currentUser(request, env);
  return json({ user: user ? publicUser(user) : null });
}
__name(me, "me");
function asProduct(row) {
  return {
    handle: row.handle,
    title: row.title,
    type: row.type || "",
    price: row.price,
    compare: row.compare_at ?? "",
    image: row.image || "",
    blurb: row.blurb || "",
    visible: row.visible,
    stock: row.in_stock == null || row.in_stock === "" ? 1 : Number(row.in_stock) === 0 ? 0 : 1,
    released: row.updated_at || ""
  };
}
__name(asProduct, "asProduct");
var CATALOG_PAGE = 20;
var CATALOG_GROUPS = {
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
  collectors_section: ["Collector\u2019s Section"],
  "memory-cards-usb-ssd-and-hard-disks": ["Memory Cards, Usb, SSD and Hard Disks"],
  speakers: ["Speakers"],
  "playstation-4": ["Ps4 Games", "ps4 games used", "Ps4 Controllers", "Ps4 Accessories"],
  "playstation-5": ["Ps5 Games", "ps5 games used", "Ps5 Controllers", "Ps5 Consoles", "Ps5 Accessories"],
  "nintendo-switch": ["Nintendo Games", "Nintendo Accessories", "Nintendo Consoles", "Nintendo Controllers"],
  xbox: ["Xbox Accessories", "Xbox Controllers", "Xbox Consoles"],
  "oculus-quest": ["Oculus Quest Accessories", "Oculus Quest Consoles"],
  "gaming-section": ["Gaming Accessories", "Gaming Bundles", "Gaming Chairs and DesksGaming Chairs and Desks", "Gaming Headsets", "Gaming Keyboards", "Gaming Mice", "Gaming Microphones and Webcams", "Gaming screens"]
};
var USED_PLAYSTATION_HANDLES = [
  "ps5-slim-ghost-of-yotei-gold-used",
  "ps5-fat-used",
  "ps5-slim-used",
  "ps4-fat-used",
  "ps4-slim-used",
  "ps4-pro-used"
];
function catalogHandle(value) {
  return clean(value, 180).toLowerCase().replace(/[^a-z0-9_-]/g, "");
}
__name(catalogHandle, "catalogHandle");
function catalogWhere(handle, url) {
  const clauses = ["visible = 1"];
  const binds = [];
  if (handle === "used-consoles") {
    const types = ["Nintendo Consoles", "Used Consoles"];
    clauses.push(`(handle IN (${USED_PLAYSTATION_HANDLES.map(() => "?").join(",")}) OR type IN (${types.map(() => "?").join(",")}))`);
    binds.push(...USED_PLAYSTATION_HANDLES, ...types);
  } else if (handle && handle !== "all") {
    const types = CATALOG_GROUPS[handle];
    if (types) {
      clauses.push(`type IN (${types.map(() => "?").join(",")})`);
      binds.push(...types);
    } else {
      clauses.push("type = ?");
      binds.push(decodeURIComponent(handle));
    }
  }
  const min = Number(url.searchParams.get("min"));
  const max = Number(url.searchParams.get("max"));
  if (url.searchParams.get("min") && Number.isFinite(min)) {
    clauses.push("price >= ?");
    binds.push(min);
  }
  if (url.searchParams.get("max") && Number.isFinite(max)) {
    clauses.push("price <= ?");
    binds.push(max);
  }
  const released = url.searchParams.get("released");
  const order = "(in_stock = 0), " + (released === "newest" ? "updated_at DESC" : released === "oldest" ? "updated_at ASC" : "title ASC");
  return { where: clauses.join(" AND "), binds, order };
}
__name(catalogWhere, "catalogWhere");
var catalogImported = null;
async function catalogIsReady(env) {
  if (catalogImported === true) return true;
  const ready = await env.DB.prepare("SELECT value FROM settings WHERE key = 'import_done'").first();
  catalogImported = ready?.value === "1";
  return catalogImported;
}
__name(catalogIsReady, "catalogIsReady");
async function catalog(request, env) {
  const url = new URL(request.url);
  if (!await catalogIsReady(env)) return json({ products: [], page: 1, more: false });
  const requested = url.searchParams.get("handles");
  if (requested != null) return catalogByHandles(env, requested, url.searchParams.get("pair") === "1");
  if ((url.searchParams.get("q") || "").trim()) {
    try {
      return await searchCatalog(env, url);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (message.includes("no such table")) return json({ products: [], page: 1, more: false });
      throw error;
    }
  }
  return catalogPage(env, url);
}
__name(catalog, "catalog");
function searchMatch(value) {
  const tokens = value.toLowerCase().split(/[^a-z0-9]+/).filter((token) => token.length >= 2).slice(0, 6);
  return tokens.map((token) => `"${token}"*`).join(" ");
}
__name(searchMatch, "searchMatch");
function qualifyColumns(where) {
  return where.replace(/\b(visible|type|price|handle)\b/g, "p.$1");
}
__name(qualifyColumns, "qualifyColumns");
async function searchCatalog(env, url) {
  const page = Math.max(1, Number(url.searchParams.get("page") || 1));
  const match = searchMatch(url.searchParams.get("q") || "");
  if (!match) return json({ products: [], page, more: false });
  const bare = new URL(url);
  bare.searchParams.delete("q");
  const { where, binds } = catalogWhere(url.searchParams.get("handle") || "all", bare);
  const released = url.searchParams.get("released");
  const order = "(p.in_stock = 0), " + (released === "newest" ? "p.updated_at DESC" : released === "oldest" ? "p.updated_at ASC" : "product_search.rank");
  const { results } = await env.DB.prepare(
    `SELECT p.handle, p.title, p.type, p.price, p.compare_at, p.image, p.in_stock, p.updated_at
     FROM product_search JOIN products p ON p.handle = product_search.handle
     WHERE product_search MATCH ? AND ${qualifyColumns(where)}
     ORDER BY ${order} LIMIT ? OFFSET ?`
  ).bind(match, ...binds, CATALOG_PAGE + 1, (page - 1) * CATALOG_PAGE).all();
  const rows = results || [];
  return json({
    products: rows.slice(0, CATALOG_PAGE).map(asProduct),
    page,
    more: rows.length > CATALOG_PAGE
  });
}
__name(searchCatalog, "searchCatalog");
async function catalogByHandles(env, requested, pair) {
  const handles = [...new Set(requested.split(/[\s,]+/).map(catalogHandle).filter(Boolean))].slice(0, 40);
  if (!handles.length) return json({ products: [], total: 0, page: 1, pages: 0 });
  const wanted = pair ? [...new Set(handles.flatMap((handle) => {
    const base = handle.replace(/-used(?:-\d+)?$/, "");
    return [base, `${base}-used`];
  }))] : handles;
  const { results } = await env.DB.prepare(
    `SELECT handle, title, type, price, compare_at, image, blurb, in_stock, updated_at FROM products WHERE visible = 1 AND handle IN (${wanted.map(() => "?").join(",")}) LIMIT 80`
  ).bind(...wanted).all();
  const products = (results || []).map(asProduct);
  return json({ products, total: products.length, page: 1, pages: 1 });
}
__name(catalogByHandles, "catalogByHandles");
async function catalogPage(env, url) {
  const page = Math.max(1, Number(url.searchParams.get("page") || 1));
  const { where, binds, order } = catalogWhere(url.searchParams.get("handle") || "all", url);
  const { results } = await env.DB.prepare(
    `SELECT handle, title, type, price, compare_at, image, in_stock, updated_at FROM products WHERE ${where} ORDER BY ${order} LIMIT ? OFFSET ?`
  ).bind(...binds, CATALOG_PAGE + 1, (page - 1) * CATALOG_PAGE).all();
  const rows = results || [];
  const more = rows.length > CATALOG_PAGE;
  return json({
    products: rows.slice(0, CATALOG_PAGE).map(asProduct),
    page,
    more
  });
}
__name(catalogPage, "catalogPage");
async function publicSettings(env) {
  const { results } = await env.DB.prepare("SELECT key, value FROM settings").all();
  const settings = {};
  for (const row of results || []) settings[row.key] = row.value;
  if (settings.announcements) {
    try {
      settings.announcements = JSON.parse(settings.announcements);
    } catch {
    }
  }
  return json({ settings });
}
__name(publicSettings, "publicSettings");
async function publicPage(url, env) {
  const slug = clean(url.searchParams.get("slug"), 40);
  const page = await env.DB.prepare("SELECT slug, title, body FROM pages WHERE slug = ?").bind(slug).first();
  if (!page) return json({ error: "Page not found" }, 404);
  return json({ page });
}
__name(publicPage, "publicPage");
async function placeOrder(request, env) {
  const body = await readJson(request);
  const sessionUser = await currentUser(request, env);
  let name = clean(body.name, 80);
  let email = clean(body.email, 160).toLowerCase();
  let phone = clean(body.phone, 40);
  let address = clean(body.address, 240);
  if (sessionUser) {
    name = sessionUser.name || name;
    email = sessionUser.email;
    if (sessionUser.address) address = sessionUser.address;
    if (!phone) phone = sessionUser.phone || "";
  }
  const requested = Array.isArray(body.items) ? body.items : [];
  if (name.length < 2 || !email.includes("@")) return json({ error: "Name and email are required" }, 400);
  if (phone.length < 6) return json({ error: "Enter your phone number" }, 400);
  if (address.length < 4) return json({ error: "Enter your delivery address" }, 400);
  if (!requested.length) return json({ error: "Your cart is empty" }, 400);
  const handles = [...new Set(requested.map((item) => clean(item.handle, 180)).filter(Boolean))];
  const placeholders = handles.map(() => "?").join(",");
  const { results } = await env.DB.prepare(
    `SELECT handle, title, price, image, in_stock FROM products WHERE visible = 1 AND handle IN (${placeholders})`
  ).bind(...handles).all();
  const byHandle = new Map((results || []).map((row) => [String(row.handle), row]));
  const items = [];
  let subtotal = 0;
  for (const entry of requested) {
    const handle = clean(entry.handle, 180);
    const product = byHandle.get(handle);
    const qty = Math.min(20, Math.max(1, Number(entry.qty) || 1));
    if (!product) continue;
    if (Number(product.in_stock) === 0) return json({ error: `${product.title} is out of stock.` }, 400);
    const price = Number(product.price) || 0;
    subtotal += price * qty;
    items.push({ handle, title: product.title, price, image: product.image, qty });
  }
  if (!items.length) return json({ error: "Those products are no longer available" }, 400);
  const delivery = 5;
  const total = subtotal + delivery;
  if (sessionUser && (!sessionUser.address || !sessionUser.phone || sessionUser.phone !== phone)) {
    await env.DB.prepare("UPDATE users SET phone = ?, address = ? WHERE id = ?").bind(phone, address, sessionUser.id).run();
  }
  const id = crypto.randomUUID();
  await env.DB.prepare(
    `INSERT INTO orders (id, user_id, name, email, phone, address, items, total, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'new', ?)`
  ).bind(id, sessionUser?.id ?? null, name, email, phone, address, JSON.stringify(items), total, (/* @__PURE__ */ new Date()).toISOString()).run();
  return json({
    order: {
      id,
      subtotal,
      delivery,
      total,
      name,
      email,
      phone,
      address,
      items: items.map((item) => ({ title: item.title, qty: item.qty, price: item.price }))
    }
  }, 201);
}
__name(placeOrder, "placeOrder");
async function myOrders(request, env) {
  const user = await currentUser(request, env);
  if (!user) return json({ error: "Login required" }, 401);
  const { results } = await env.DB.prepare(
    "SELECT id, items, total, status, created_at FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 20"
  ).bind(user.id).all();
  return json({ orders: results || [] });
}
__name(myOrders, "myOrders");
async function summary(env) {
  const [users, orders] = await Promise.all([
    env.DB.prepare("SELECT COUNT(*) AS n FROM users").first(),
    env.DB.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(total), 0) AS revenue FROM orders WHERE status != 'cancelled'").first()
  ]);
  return json({
    users: users?.n || 0,
    orders: orders?.n || 0,
    revenue: orders?.revenue || 0
  });
}
__name(summary, "summary");
var NEW_PRODUCT_SQL = "instr(lower(handle), '-used') = 0 AND instr(lower(type), 'used') = 0";
var USED_PRODUCT_SQL = "instr(lower(handle), '-used') > 0 OR instr(lower(type), 'used') > 0";
var USED_ADMIN_CATEGORIES = [
  { value: "ps4-games", label: "PS4 Games", match: "lower(type) = 'ps4 games used'" },
  { value: "ps5-games", label: "PS5 Games", match: "lower(type) = 'ps5 games used'" },
  { value: "ps4-consoles", label: "PS4 Consoles", match: "lower(type) = 'used consoles' AND (instr(lower(handle), 'ps4') > 0 OR instr(lower(title), 'ps4') > 0)" },
  { value: "ps5-consoles", label: "PS5 Consoles", match: "lower(type) = 'used consoles' AND (instr(lower(handle), 'ps5') > 0 OR instr(lower(title), 'ps5') > 0)" },
  { value: "xbox-consoles", label: "Xbox Consoles", match: "lower(type) = 'used consoles' AND (instr(lower(handle), 'xbox') > 0 OR instr(lower(title), 'xbox') > 0)" },
  { value: "quest", label: "Meta Quest", match: "lower(type) = 'used consoles' AND (instr(lower(handle), 'quest') > 0 OR instr(lower(title), 'quest') > 0)" },
  { value: "other-games", label: "Other used games", match: "trim(ifnull(type, '')) = ''" }
];
function adminTypeList() {
  const types = /* @__PURE__ */ new Set(["Used Consoles", "Nintendo Consoles"]);
  for (const group of Object.values(CATALOG_GROUPS)) {
    for (const type of group) if (type) types.add(type);
  }
  return [...types].sort((a, b) => a.localeCompare(b, void 0, { sensitivity: "base" }));
}
__name(adminTypeList, "adminTypeList");
async function adminProducts(url, env) {
  const q = clean(url.searchParams.get("q"), 80);
  const page = Math.max(1, Number(url.searchParams.get("page") || 1));
  const condition = url.searchParams.get("condition") === "used" ? "used" : "new";
  const size = 20;
  const conditionSql = condition === "used" ? USED_PRODUCT_SQL : NEW_PRODUCT_SQL;
  const filters = [`(${conditionSql})`];
  const binds = [];
  const typeRows = await env.DB.prepare(`SELECT DISTINCT type AS type FROM products WHERE (${conditionSql}) AND trim(type) != '' ORDER BY type COLLATE NOCASE`).all();
  const categoryTypes = (typeRows.results || []).map((row) => String(row.type || "")).filter(Boolean);
  const requestedType = clean(url.searchParams.get("type"), 120);
  const categories = condition === "used"
    ? USED_ADMIN_CATEGORIES.map(({ value, label }) => ({ value, label }))
    : categoryTypes.map((type) => ({ value: type, label: type }));
  const usedCategory = condition === "used" ? USED_ADMIN_CATEGORIES.find((category) => category.value === requestedType) : null;
  if (usedCategory) {
    filters.push(`(${usedCategory.match})`);
  } else {
    const category = categoryTypes.find((type) => type.toLowerCase() === requestedType.toLowerCase()) || "";
    if (category) {
      filters.push("type = ?");
      binds.push(category);
    }
  }
  if (q) {
    const like = `%${q}%`;
    filters.push("(title LIKE ? OR handle LIKE ? OR type LIKE ?)");
    binds.push(like, like, like);
  }
  const { results } = await env.DB.prepare(
    `SELECT handle, title, type, price, compare_at, image, blurb, visible, in_stock, updated_at
     FROM products WHERE ${filters.join(" AND ")} ORDER BY updated_at DESC, title COLLATE NOCASE LIMIT ? OFFSET ?`
  ).bind(...binds, size + 1, (page - 1) * size).all();
  const rows = results || [];
  return json({
    products: rows.slice(0, size).map(asProduct),
    page,
    more: rows.length > size,
    types: categoryTypes,
    categories
  });
}
__name(adminProducts, "adminProducts");
async function saveProduct(request, env) {
  const body = await readJson(request);
  const handle = clean(body.handle, 180).toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "");
  const title = clean(body.title, 180);
  if (!handle || !title) return json({ error: "Handle and title are required" }, 400);
  const price = Number(body.price);
  if (!Number.isFinite(price) || price < 0) return json({ error: "Enter a valid price" }, 400);
  const compare = body.compare === "" || body.compare == null ? null : Number(body.compare);
  const image = clean(body.image, 300);
  const stock = body.inStock === false || body.inStock === 0 ? 0 : 1;
  await env.DB.prepare(
    `INSERT INTO products (handle, title, type, price, compare_at, image, blurb, visible, in_stock, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(handle) DO UPDATE SET
       title = excluded.title, type = excluded.type, price = excluded.price,
       compare_at = excluded.compare_at, image = excluded.image, blurb = excluded.blurb,
       visible = excluded.visible, in_stock = excluded.in_stock, updated_at = excluded.updated_at`
  ).bind(
    handle,
    title,
    clean(body.type, 80),
    price,
    compare,
    image,
    clean(body.blurb, 2e3),
    body.visible === false || body.visible === 0 ? 0 : 1,
    stock,
    (/* @__PURE__ */ new Date()).toISOString()
  ).run();
  return json({ ok: true, handle });
}
__name(saveProduct, "saveProduct");
async function setProductStock(request, env) {
  const body = await readJson(request);
  const handle = clean(body.handle, 180);
  if (!handle) return json({ error: "Choose a product" }, 400);
  const stock = body.inStock === false || body.inStock === 0 ? 0 : 1;
  const result = await env.DB.prepare("UPDATE products SET in_stock = ?, updated_at = ? WHERE handle = ?").bind(stock, (/* @__PURE__ */ new Date()).toISOString(), handle).run();
  if (!result.meta.changes) return json({ error: "Product not found" }, 404);
  return json({ ok: true, handle, stock });
}
__name(setProductStock, "setProductStock");
async function deleteProduct(path, env) {
  const handle = decodeURIComponent(path.split("/").pop() || "");
  await env.DB.prepare("DELETE FROM products WHERE handle = ?").bind(handle).run();
  return json({ ok: true });
}
__name(deleteProduct, "deleteProduct");
async function importCatalog(request, env) {
  const asset = await env.ASSETS.fetch(new Request(new URL("/data/catalog.json", request.url)));
  if (!asset.ok) return json({ error: "Catalog file is missing" }, 500);
  const catalog2 = await asset.json();
  const offsetRow = await env.DB.prepare("SELECT value FROM settings WHERE key = 'import_offset'").first();
  const offset = Number(offsetRow?.value || 0);
  const slice = catalog2.slice(offset, offset + 80);
  if (!slice.length) return json({ imported: 0, done: true, total: catalog2.length });
  const now = (/* @__PURE__ */ new Date()).toISOString();
  await env.DB.batch(slice.map((product) => {
    const compare = product.compare === "" || product.compare == null ? null : Number(product.compare);
    return env.DB.prepare(
      `INSERT OR IGNORE INTO products (handle, title, type, price, compare_at, image, blurb, visible, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`
    ).bind(
      clean(product.handle, 180),
      clean(product.title, 180) || "Untitled",
      clean(product.type, 80),
      Number(product.price) || 0,
      Number.isFinite(compare) ? compare : null,
      clean(product.image, 300),
      clean(product.blurb, 2e3),
      now
    );
  }));
  const next = offset + slice.length;
  const done = next >= catalog2.length;
  await env.DB.batch([
    env.DB.prepare(
      "INSERT INTO settings (key, value) VALUES ('import_offset', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
    ).bind(String(next)),
    env.DB.prepare(
      "INSERT INTO settings (key, value) VALUES ('import_done', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
    ).bind(done ? "1" : "0")
  ]);
  return json({ imported: slice.length, done, total: catalog2.length, offset: next });
}
__name(importCatalog, "importCatalog");
async function uploadMedia(request, env) {
  const form = await request.formData();
  const file = form.get("file");
  const kind = clean(form.get("kind"), 20);
  if (!(file instanceof File) || !file.size) return json({ error: "Choose a file" }, 400);
  if (file.size > 25e6) return json({ error: "File must be under 25 MB" }, 400);
  const ext = (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
  const types = {
    webp: "image/webp",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    gif: "image/gif",
    svg: "image/svg+xml",
    webm: "video/webm",
    mp4: "video/mp4"
  };
  let contentType = types[ext] || file.type || "application/octet-stream";
  let key = `products/${crypto.randomUUID()}.${ext}`;
  let image = "";
  if (kind === "hero" || kind === "begin") contentType = "video/webm";
  if (kind === "poster" || kind === "begin-poster") contentType = "image/webp";
  if (kind === "hero") {
    key = "video/hero.webm";
    image = "media/hero.webm";
  } else if (kind === "poster") {
    key = "video/hero-poster.webp";
    image = "media/hero-poster.webp";
  } else if (kind === "begin") {
    key = "video/begin.webm";
    image = "media/begin.webm";
  } else if (kind === "begin-poster") {
    key = "video/begin-poster.webp";
    image = "media/begin-poster.webp";
  } else {
    image = `shopify-export/media/products/${key.slice("products/".length)}`;
  }
  await env.MEDIA.put(key, await file.arrayBuffer(), { httpMetadata: { contentType, cacheControl: "public, max-age=31536000, immutable" } });
  const origin = new URL(request.url).origin;
  if (kind === "hero" || kind === "poster" || kind === "begin" || kind === "begin-poster") {
    await caches.default.delete(new Request(`${origin}/${image}`, { method: "GET" }));
  }
  return json({ image, contentType });
}
__name(uploadMedia, "uploadMedia");
async function saveSettings(request, env) {
  const body = await readJson(request);
  const allowed = /* @__PURE__ */ new Set(["hero_title", "contact_email", "contact_phone", "whatsapp", "address", "featured_handles", "new_release_handles", "announcements", "footer_blurb", "favorites_title", "favorites_text", "spotlight_image", "spotlight_kicker", "spotlight_title", "spotlight_text", "champions_image", "champions_title", "champions_text", "category_ps4", "category_ps5", "category_used_ps4", "category_used_ps5", "category_gaming", "category_consoles", "review_1_text", "review_1_name", "review_2_text", "review_2_name", "review_3_text", "review_3_name", "review_4_text", "review_4_name", "review_5_text", "review_5_name", "google_client_id"]);
  const statements = [];
  for (const key of allowed) {
    if (!(key in body)) continue;
    const value = key === "announcements" ? JSON.stringify(Array.isArray(body.announcements) ? body.announcements.map((item) => clean(item, 140)).filter(Boolean) : []) : clean(body[key], key === "featured_handles" || key === "new_release_handles" ? 2e3 : key.includes("image") || key.startsWith("category_") ? 300 : 400);
    statements.push(env.DB.prepare(
      "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
    ).bind(key, value));
  }
  if (statements.length) await env.DB.batch(statements);
  return publicSettings(env);
}
__name(saveSettings, "saveSettings");
async function allPages(env) {
  const { results } = await env.DB.prepare("SELECT slug, title, body FROM pages ORDER BY slug").all();
  return json({ pages: results || [] });
}
__name(allPages, "allPages");
async function savePage(request, env) {
  const body = await readJson(request);
  const slug = clean(body.slug, 40);
  const title = clean(body.title, 120);
  const text = clean(body.body, 4e3);
  if (!slug || !title) return json({ error: "Title is required" }, 400);
  await env.DB.prepare(
    "INSERT INTO pages (slug, title, body) VALUES (?, ?, ?) ON CONFLICT(slug) DO UPDATE SET title = excluded.title, body = excluded.body"
  ).bind(slug, title, text).run();
  return json({ ok: true });
}
__name(savePage, "savePage");
async function allOrders(env) {
  const { results } = await env.DB.prepare(
    "SELECT id, user_id, name, email, phone, address, items, total, status, created_at FROM orders ORDER BY created_at DESC LIMIT 100"
  ).all();
  return json({ orders: results || [] });
}
__name(allOrders, "allOrders");
async function updateOrder(request, env) {
  const body = await readJson(request);
  const status = clean(body.status, 20);
  if (!["new", "confirmed", "shipped", "cancelled"].includes(status)) return json({ error: "Unknown status" }, 400);
  await env.DB.prepare("UPDATE orders SET status = ? WHERE id = ?").bind(status, clean(body.id, 80)).run();
  return json({ ok: true });
}
__name(updateOrder, "updateOrder");
async function allUsers(env) {
  const { results } = await env.DB.prepare(
    "SELECT id, email, name, role, created_at FROM users ORDER BY created_at DESC LIMIT 200"
  ).all();
  return json({ users: results || [] });
}
__name(allUsers, "allUsers");
async function updateUser(request, env, actor) {
  const body = await readJson(request);
  const id = clean(body.id, 80);
  const role = clean(body.role, 20);
  if (id === actor.id && role !== "admin") return json({ error: "You cannot remove your own admin access" }, 400);
  if (body.delete === true) {
    if (id === actor.id) return json({ error: "You cannot delete your own account here" }, 400);
    await env.DB.batch([
      env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(id),
      env.DB.prepare("DELETE FROM users WHERE id = ?").bind(id)
    ]);
    return json({ ok: true });
  }
  if (!["admin", "customer"].includes(role)) return json({ error: "Unknown role" }, 400);
  await env.DB.prepare("UPDATE users SET role = ? WHERE id = ?").bind(role, id).run();
  return json({ ok: true });
}
__name(updateUser, "updateUser");
var AGHA_CATALOG = "https://aghagamestation.com/products.json";
var AGHA_MARKUP = 5;
var AGHA_DROP_SHOW = 4;
var PROTECTED_HANDLES = /* @__PURE__ */ new Set(["grand-theft-auto-vi-digital"]);
function listingName(title) {
  return title.toLowerCase().replace(/used/g, " ").replace(/\b(ps4|ps5|playstation)\b/g, " ").replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}
__name(listingName, "listingName");
function platformOf(text) {
  const value = text.toLowerCase();
  if (/\bps5\b|playstation\s*5/.test(value)) return "ps5";
  if (/\bps4\b|playstation\s*4/.test(value)) return "ps4";
  if (/switch/.test(value)) return "switch";
  if (/xbox/.test(value)) return "xbox";
  return "";
}
__name(platformOf, "platformOf");
function isUsedText(text, handle = "") {
  return /\bused\b/.test(text.toLowerCase()) || /-used(?:-\d+)?$/.test(handle.toLowerCase());
}
__name(isUsedText, "isUsedText");
async function aghaListings() {
  const listings = [];
  for (let page = 1; page <= 20; page += 1) {
    const response = await fetch(`${AGHA_CATALOG}?limit=250&page=${page}`, {
      headers: { accept: "application/json", "user-agent": "GameOverLeb price match" }
    });
    if (response.status === 429) {
      const wait = response.headers.get("retry-after") || "60";
      throw new Error(`Agha Station is busy. Try again in ${wait} seconds.`);
    }
    if (!response.ok) throw new Error("Agha Station's catalog did not respond.");
    const data = await response.json();
    const products = data.products || [];
    if (!products.length) break;
    for (const product of products) listings.push(...listingsFromAgha(product));
    if (products.length < 250) break;
  }
  return listings;
}
__name(aghaListings, "aghaListings");
function listingsFromAgha(product) {
  const title = String(product.title || "");
  const type = String(product.product_type || "");
  const handle = String(product.handle || "");
  const created = String(product.created_at || product.updated_at || "");
  const image = Array.isArray(product.images) && product.images[0] ? String(product.images[0].src || "") : "";
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const named = variants.filter((variant) => {
    const name = String(variant.title || "");
    return name && name !== "Default Title";
  });
  const sources = (named.length ? named : variants.slice(0, 1)).map((variant) => ({
    text: named.length ? `${title} ${type} ${variant.title}` : `${title} ${type}`,
    label: named.length ? `${title} (${variant.title})` : title,
    name: listingName(named.length ? `${title} ${variant.title}` : title),
    price: Number(variant.price)
  }));
  return sources.filter((source) => source.name && source.price > 0).map((source) => ({
    platform: platformOf(source.text),
    used: isUsedText(source.text),
    name: source.name,
    price: source.price,
    title: source.label,
    type,
    handle,
    image,
    created_at: created
  }));
}
__name(listingsFromAgha, "listingsFromAgha");
function priceOffers(listings) {
  const offers = /* @__PURE__ */ new Map();
  for (const listing of listings) {
    const to = Math.round((listing.price + AGHA_MARKUP) * 100) / 100;
    const offer = { platform: listing.platform, used: listing.used, agha: listing.price, to };
    offers.set(`${offer.platform}|${offer.used ? "used" : "new"}|${offer.agha}`, offer);
  }
  return [...offers.values()].sort((a, b) => a.platform.localeCompare(b.platform) || Number(a.used) - Number(b.used) || a.agha - b.agha);
}
__name(priceOffers, "priceOffers");
async function storeProducts(env) {
  const products = [];
  for (let offset = 0; ; offset += 500) {
    const { results } = await env.DB.prepare(
      "SELECT handle, title, type, price, updated_at FROM products ORDER BY handle LIMIT 500 OFFSET ?"
    ).bind(offset).all();
    const page = results || [];
    products.push(...page);
    if (page.length < 500) break;
  }
  return products;
}
__name(storeProducts, "storeProducts");
function roundMoney(value) {
  return Math.round(value * 100) / 100;
}
__name(roundMoney, "roundMoney");
function platformsCompatible(left, right) {
  return !left || !right || left === right;
}
__name(platformsCompatible, "platformsCompatible");
function oursCoverListing(owned, listing) {
  const platforms = owned.get(listing.name);
  if (!platforms) return false;
  for (const platform of platforms) {
    if (platformsCompatible(platform, listing.platform)) return true;
  }
  return false;
}
__name(oursCoverListing, "oursCoverListing");
function missingAghaItems(agha, ours) {
  const owned = /* @__PURE__ */ new Map();
  for (const product of ours) {
    const handle = String(product.handle || "");
    const title = String(product.title || "");
    const type = String(product.type || "");
    const text = `${type} ${title}`;
    if (isUsedText(text, handle) || PROTECTED_HANDLES.has(handle)) continue;
    const name = listingName(title);
    if (!name) continue;
    const list = owned.get(name) || /* @__PURE__ */ new Set();
    list.add(platformOf(text));
    owned.set(name, list);
  }
  const missing = /* @__PURE__ */ new Map();
  for (const listing of agha) {
    if (listing.used || !listing.name) continue;
    if (oursCoverListing(owned, listing)) continue;
    const key = `${listing.name}|${listing.platform || ""}`;
    const to = roundMoney(listing.price + AGHA_MARKUP);
    const current = missing.get(key);
    const created = String(listing.created_at || "");
    if (!current) {
      missing.set(key, {
        title: listing.title || listing.name,
        handle: listing.handle || "",
        type: listing.type || "",
        platform: listing.platform || "",
        image: listing.image || "",
        agha: roundMoney(listing.price),
        to,
        created_at: created
      });
      continue;
    }
    if (listing.price < current.agha) {
      current.agha = roundMoney(listing.price);
      current.to = to;
      current.title = listing.title || current.title;
      current.handle = listing.handle || current.handle;
      current.type = listing.type || current.type;
      current.image = listing.image || current.image;
    }
    if (created > String(current.created_at || "")) current.created_at = created;
  }
  return [...missing.values()].sort(
    (a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")) || a.title.localeCompare(b.title)
  );
}
__name(missingAghaItems, "missingAghaItems");
function oursNotOnAgha(agha, ours) {
  const byName = /* @__PURE__ */ new Map();
  for (const listing of agha) {
    if (listing.used || !listing.name) continue;
    const list = byName.get(listing.name) || [];
    list.push(listing);
    byName.set(listing.name, list);
  }
  const unmatched = [];
  for (const product of ours) {
    const handle = String(product.handle || "");
    const title = String(product.title || "");
    const type = String(product.type || "");
    const text = `${type} ${title}`;
    if (isUsedText(text, handle) || PROTECTED_HANDLES.has(handle)) continue;
    const from = roundMoney(Number(product.price));
    const name = listingName(title);
    const platform = platformOf(text);
    const offers = priceOffers(byName.get(name) || []).filter((offer) => !offer.used);
    const compatible = offers.filter((offer) => platformsCompatible(offer.platform, platform));
    if (name && compatible.length) continue;
    unmatched.push({
      handle,
      title,
      type,
      from,
      updated_at: String(product.updated_at || "")
    });
  }
  unmatched.sort((a, b) => String(b.updated_at || "").localeCompare(String(a.updated_at || "")) || a.title.localeCompare(b.title));
  return unmatched;
}
__name(oursNotOnAgha, "oursNotOnAgha");
async function matchAghaPrices(request, env) {
  const body = await readJson(request);
  if (body.apply === true) {
    if (body.action === "add") return applyAghaAdds(body, env);
    if (body.action === "delete") return applyAghaDeletes(body, env);
    return applyAghaChoices(body, env);
  }
  const scope = body.scope === "new" ? "new" : body.scope === "ours" ? "ours" : "sync";
  let agha;
  try {
    agha = await aghaListings();
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Agha Station's catalog did not respond." }, 502);
  }
  if (!agha.length) return json({ error: "Agha Station returned no prices." }, 502);
  const ours = await storeProducts(env);
  const SHOW = 80;
  const OURS_SHOW = 200;
  if (scope === "new") {
    const missing = missingAghaItems(agha, ours);
    return json({
      ok: true,
      scope: "new",
      rules: {
        unmatched: missing.slice(0, SHOW),
        unmatchedTotal: missing.length
      }
    });
  }
  if (scope === "ours") {
    const unmatched = oursNotOnAgha(agha, ours);
    return json({
      ok: true,
      scope: "ours",
      rules: {
        unmatched: unmatched.slice(0, OURS_SHOW),
        unmatchedTotal: unmatched.length
      }
    });
  }
  const byName = /* @__PURE__ */ new Map();
  for (const listing of agha) {
    const list = byName.get(listing.name) || [];
    list.push(listing);
    byName.set(listing.name, list);
  }
  const drops = [];
  const raised = [];
  for (const product of ours) {
    const handle = String(product.handle || "");
    const title = String(product.title || "");
    const type = String(product.type || "");
    const text = `${type} ${title}`;
    if (isUsedText(text, handle) || PROTECTED_HANDLES.has(handle)) continue;
    const from = roundMoney(Number(product.price));
    const name = listingName(title);
    const platform = platformOf(text);
    const offers = priceOffers(byName.get(name) || []).filter((offer) => !offer.used);
    const compatible = offers.filter((offer) => platformsCompatible(offer.platform, platform));
    if (!name || !compatible.length) continue;
    const prices = [...new Set(compatible.map((offer) => offer.to))];
    if (prices.length > 1) continue;
    const to = prices[0];
    const drop = roundMoney(from - to);
    if (drop >= AGHA_DROP_SHOW) {
      drops.push({ handle, title, type, from, to, offers: compatible.filter((offer) => offer.to === to).slice(0, 1) });
    } else if (drop < 0) {
      raised.push({ handle, title, type, from, to });
    }
  }
  if (raised.length) {
    const now = (/* @__PURE__ */ new Date()).toISOString();
    for (let index = 0; index < raised.length; index += 40) {
      const slice = raised.slice(index, index + 40);
      await env.DB.batch(slice.map((item) => env.DB.prepare(
        "UPDATE products SET price = ?, updated_at = ? WHERE handle = ?"
      ).bind(item.to, now, item.handle)));
    }
  }
  drops.sort((a, b) => a.title.localeCompare(b.title));
  raised.sort((a, b) => a.title.localeCompare(b.title));
  return json({
    ok: true,
    scope: "sync",
    raised: raised.length,
    rules: { drops, raised }
  });
}
__name(matchAghaPrices, "matchAghaPrices");
async function applyAghaChoices(body, env) {
  const incoming = Array.isArray(body.updates) ? body.updates : [];
  const chosen = /* @__PURE__ */ new Map();
  for (const item of incoming) {
    if (!item || typeof item !== "object") continue;
    const record = item;
    const handle = clean(record.handle, 180);
    const price = Math.round(Number(record.price) * 100) / 100;
    if (!handle || !Number.isFinite(price) || price < 0 || price > 2e4) continue;
    chosen.set(handle, price);
  }
  const updates = [...chosen.entries()];
  if (!updates.length) return json({ error: "Choose at least one price to save." }, 400);
  const now = (/* @__PURE__ */ new Date()).toISOString();
  for (let index = 0; index < updates.length; index += 40) {
    const slice = updates.slice(index, index + 40);
    await env.DB.batch(slice.map(([handle, price]) => env.DB.prepare(
      "UPDATE products SET price = ?, updated_at = ? WHERE handle = ?"
    ).bind(price, now, handle)));
  }
  return json({ ok: true, updated: updates.length });
}
__name(applyAghaChoices, "applyAghaChoices");
async function applyAghaAdds(body, env) {
  const fallbackType = clean(body.type, 80);
  const incoming = Array.isArray(body.items) ? body.items : [];
  const chosen = /* @__PURE__ */ new Map();
  for (const item of incoming) {
    if (!item || typeof item !== "object") continue;
    const record = item;
    const handle = clean(record.handle, 180).toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "");
    const title = clean(record.title, 180);
    const type = clean(record.type, 80) || fallbackType;
    const price = roundMoney(Number(record.price));
    const image = clean(record.image, 300);
    if (!handle || !title || !type) continue;
    if (!Number.isFinite(price) || price < 0 || price > 2e4) continue;
    if (isUsedText(`${type} ${title}`, handle) || PROTECTED_HANDLES.has(handle)) continue;
    chosen.set(handle, { handle, title, type, price, image });
  }
  const rows = [...chosen.values()];
  if (!rows.length) return json({ error: "Choose at least one item and a category." }, 400);
  const now = (/* @__PURE__ */ new Date()).toISOString();
  for (let index = 0; index < rows.length; index += 40) {
    const slice = rows.slice(index, index + 40);
    await env.DB.batch(slice.map((item) => env.DB.prepare(
      `INSERT INTO products (handle, title, type, price, compare_at, image, blurb, visible, in_stock, updated_at)
       VALUES (?, ?, ?, ?, NULL, ?, '', 1, 1, ?)
       ON CONFLICT(handle) DO UPDATE SET
         title = excluded.title, type = excluded.type, price = excluded.price,
         image = excluded.image, visible = 1, in_stock = 1, updated_at = excluded.updated_at`
    ).bind(item.handle, item.title, item.type, item.price, item.image, now)));
  }
  return json({ ok: true, added: rows.length });
}
__name(applyAghaAdds, "applyAghaAdds");
async function applyAghaDeletes(body, env) {
  const incoming = Array.isArray(body.handles) ? body.handles : [];
  const handles = [];
  const seen = /* @__PURE__ */ new Set();
  for (const value of incoming) {
    const handle = clean(value, 180).toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "");
    if (!handle || seen.has(handle) || PROTECTED_HANDLES.has(handle)) continue;
    if (isUsedText(handle, handle)) continue;
    seen.add(handle);
    handles.push(handle);
  }
  if (!handles.length) return json({ error: "Choose at least one item to delete." }, 400);
  let deleted = 0;
  for (let index = 0; index < handles.length; index += 40) {
    const slice = handles.slice(index, index + 40);
    const result = await env.DB.batch(slice.map((handle) => env.DB.prepare(
      "DELETE FROM products WHERE handle = ?"
    ).bind(handle)));
    for (const row of result || []) deleted += Number(row?.meta?.changes || 0);
  }
  return json({ ok: true, deleted: deleted || handles.length, handles: handles.length });
}
__name(applyAghaDeletes, "applyAghaDeletes");

// worker/index.ts
var TYPES = {
  webp: "image/webp",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  svg: "image/svg+xml",
  woff2: "font/woff2",
  mp4: "video/mp4",
  webm: "video/webm"
};
var index_default = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) return handleApi(request, env);
    const key = mediaKey(url.pathname);
    if (key) return serveMedia(request, env, ctx, key);
    return patchStorefront(request, await env.ASSETS.fetch(request));
  }
};
function mediaKey(pathname) {
  let path;
  try {
    path = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (path.includes("..") || path.includes("\\") || path.includes("\0")) return null;
  const routes = [
    ["/shopify-export/media/products/", "products/"],
    ["/shopify-data/files/", "files/"],
    ["/media/", "video/"]
  ];
  for (const [prefix, bucketPrefix] of routes) {
    if (path.startsWith(prefix) && path.length > prefix.length) {
      return bucketPrefix + path.slice(prefix.length);
    }
  }
  return null;
}
__name(mediaKey, "mediaKey");
async function serveMedia(request, env, ctx, key) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  const url = new URL(request.url);
  const cacheKey = new Request(new URL(url.pathname, url.origin), { method: "GET" });
  const ranged = request.headers.has("range");
  if (request.method === "GET" && !ranged) {
    const cached = await caches.default.match(cacheKey);
    if (cached) return cached;
  }
  let object;
  try {
    object = await env.MEDIA.get(key, {
      onlyIf: request.headers,
      range: ranged ? request.headers : void 0
    });
  } catch (error) {
    console.error(JSON.stringify({
      message: "r2 read failed",
      key,
      error: error instanceof Error ? error.message : String(error)
    }));
    return new Response("Media unavailable", { status: 502 });
  }
  if (object === null) return new Response("Not found", { status: 404 });
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  headers.set("accept-ranges", "bytes");
  headers.set("cache-control", key.startsWith("video/") ? "public, max-age=300" : "public, max-age=31536000, immutable");
  if (!headers.has("content-type")) {
    const type = TYPES[key.split(".").pop()?.toLowerCase() ?? ""];
    if (type) headers.set("content-type", type);
  }
  if (!("body" in object)) {
    return new Response(null, { status: 304, headers });
  }
  let status = 200;
  const range = object.range;
  if (ranged && range && "offset" in range && typeof range.length === "number") {
    const end = range.offset + range.length - 1;
    headers.set("content-range", `bytes ${range.offset}-${end}/${object.size}`);
    headers.set("content-length", String(range.length));
    status = 206;
  } else {
    headers.set("content-length", String(object.size));
  }
  const response = new Response(request.method === "HEAD" ? null : object.body, { status, headers });
  if (request.method === "GET" && status === 200 && !key.startsWith("video/")) {
    ctx.waitUntil(caches.default.put(cacheKey, response.clone()));
  }
  return response;
}
__name(serveMedia, "serveMedia");
export {
  index_default as default
};
//# sourceMappingURL=index.js.map

async function patchStorefront(request, response) {
  const path = new URL(request.url).pathname;
  const kind = path === "/app.js" ? "app" : path === "/styles.css" ? "css" : path === "/admin.js" ? "admin" : path === "/admin.css" ? "admincss" : "";
  if (!kind || (request.method !== "GET" && request.method !== "HEAD") || !response.ok) return response;
  const headers = new Headers(response.headers);
  headers.set("cache-control", "public, max-age=0, must-revalidate");
  headers.delete("content-length");
  if (request.method === "HEAD") return new Response(null, { status: response.status, headers });
  const source = await response.text();
  const body = kind === "app" ? patchAppJs(source) : kind === "css" ? patchStoreCss(source) : kind === "admin" ? patchAdminJs(source) : patchAdminCss(source);
  headers.set("content-type", kind === "css" || kind === "admincss" ? "text/css; charset=utf-8" : "text/javascript; charset=utf-8");
  headers.set("x-store-patch", body === source ? "miss" : "hit");
  return new Response(body, { status: response.status, headers });
}
function once(source, from, to) {
  if (!from || source.split(from).length !== 2) return source;
  return source.replace(from, to);
}
function patchAppJs(source) {
  const from = "<a href=\"product.html?handle=${encodeURIComponent(product.handle)}\">${escapeHtml(product.title)}";
  const to = "<a class=\"search-hit\" href=\"product.html?handle=${encodeURIComponent(product.handle)}\"><img src=\"${media(product.image)}\" alt=\"\">${escapeHtml(product.title)}";
  let next = once(source, from, to);
  const hook = 'search?.addEventListener("input", scheduleSearch);';
  if (!next.includes('restoreSearchAfterBack') && next.split(hook).length === 2) {
    next = next.replace(hook, hook + "\n  document.querySelectorAll(\"[data-search-input], .header-search input[name=q]\").forEach((input) => { input.setAttribute(\"autocomplete\", \"off\"); });\n  const restoreSearchAfterBack = () => {\n    const params = new URLSearchParams(location.search);\n    const query = params.get(\"q\") || \"\";\n    document.querySelectorAll(\".header-search input[name=q]\").forEach((input) => { input.value = query; });\n    const form = document.querySelector(\"[data-shop-filters]\");\n    if (form) {\n      if (form.q) form.q.value = query;\n      if (form.min) form.min.value = params.get(\"min\") || \"\";\n      if (form.max) form.max.value = params.get(\"max\") || \"\";\n      if (form.released) form.released.value = params.get(\"released\") || \"\";\n    }\n    if (search) search.value = \"\";\n    const results = document.querySelector(\"[data-search-results]\");\n    if (results) results.innerHTML = \"\";\n    document.querySelector(\"[data-search]\")?.classList.remove(\"open\");\n    document.querySelectorAll(\"[data-search-min], [data-search-max]\").forEach((input) => { input.value = \"\"; });\n    const released = document.querySelector(\"[data-search-released]\");\n    if (released) released.value = \"\";\n  };\n  window.addEventListener(\"pageshow\", (event) => {\n    const nav = performance.getEntriesByType(\"navigation\")[0];\n    if (!(event.persisted || (nav && nav.type === \"back_forward\"))) return;\n    restoreSearchAfterBack();\n    requestAnimationFrame(restoreSearchAfterBack);\n    setTimeout(restoreSearchAfterBack, 0);\n  });");
  }
  return next;
}
function patchStoreCss(source) {
  const anchor = ".search-box a:hover { color: #fff; }\n";
  const extra = ".search-box a.search-hit { display: flex; align-items: center; gap: 12px; text-align: left; }\n.search-box a.search-hit img { width: 52px; height: 52px; flex: 0 0 52px; object-fit: contain; border-radius: 8px; background: #10182c; }\n";
  if (source.includes(".search-box a.search-hit")) return source;
  return once(source, anchor, anchor + extra);
}
function patchAdminCss(source) {
  const anchor = ".admin-tools .condition-switch button.is-current { background: #172033; color: #fff; }\n";
  const extra = ".category-filter { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 16px; }\n.category-filter button {\n  border: 1px solid var(--line);\n  background: #fff;\n  color: #172033;\n  border-radius: 999px;\n  padding: 7px 12px;\n  font-size: 13px;\n}\n.category-filter button.is-current { background: #172033; color: #fff; border-color: #172033; }\n";
  let next = source;
  if (!next.includes(".category-filter")) next = once(next, anchor, anchor + extra);
  if (!next.includes(".agha-row--info")) {
    next += "\n.agha-row--info { padding-left: 2px; align-items: center; }\n.agha-row--info .btn { margin-left: auto; flex: 0 0 auto; }\n";
  } else if (!next.includes(".agha-row--info .btn")) {
    next += "\n.agha-row--info { align-items: center; }\n.agha-row--info .btn { margin-left: auto; flex: 0 0 auto; }\n";
  }
  return next;
}
function patchAdminJs(source) {
  let next = once(source, 'let productCondition = "new";\nlet productTypes = [];', 'let productCondition = "new";\nlet productType = "";\nlet productTypes = [];');
  const categoryFn = "function categoryFilters() {\n  const chips = [[\"\", \"All categories\"], ...productTypes.map((type) => [type, type])];\n  return `<div class=\"category-filter\" role=\"group\" aria-label=\"Filter by category\">${chips.map(([value, label]) => `<button type=\"button\" data-type=\"${escapeHtml(value)}\" class=\"${value === productType ? \"is-current\" : \"\"}\">${escapeHtml(label)}</button>`).join(\"\")}</div>`;\n}\n\n";
  if (!next.includes('function categoryFilters()')) next = once(next, 'async function renderProducts() {\n', categoryFn + 'async function renderProducts() {\n');
  next = once(next, "  const data = await api(`/api/admin/products?q=${encodeURIComponent(productQuery)}&page=${productPage}&condition=${productCondition}`);\n  productTypes = data.types || [];\n", "  const params = new URLSearchParams({ q: productQuery, page: String(productPage), condition: productCondition });\n  if (productType) params.set(\"type\", productType);\n  const data = await api(`/api/admin/products?${params}`);\n  productTypes = data.types || [];\n  if (productType && !productTypes.includes(productType)) productType = \"\";\n  const emptyLabel = productType ? `${productCondition} products in ${productType}` : `${productCondition} products`;\n");
  const toolsOld = '      <button class="btn" type="button" id="agha-prices">Match new Agha + $5</button>\n    </div>\n    <p class="notice" id="agha-note"></p>';
  const toolsNew = '      <button class="btn" type="button" id="agha-prices">Match new Agha + $5</button>\n    </div>\n    ' + "${categoryFilters()}" + '\n    <p class="notice" id="agha-note"></p>';
  if (!next.includes('categoryFilters()')) next = once(next, toolsOld, toolsNew);
  next = once(next, "No ${productCondition} products match that search.", "No ${escapeHtml(emptyLabel)} match that search.");
  const clickOld = '      renderProducts();\n    };\n  });\n  document.querySelector("#product-find").onclick = () => {';
  const clickNew = '      renderProducts();\n    };\n  });\n  root.querySelectorAll("[data-type]").forEach((button) => {\n    button.onclick = () => {\n      const next = button.dataset.type || "";\n      productType = next === productType ? "" : next;\n      productPage = 1;\n      renderProducts();\n    };\n  });\n  document.querySelector("#product-find").onclick = () => {';
  if (!next.includes('[data-type]')) next = once(next, clickOld, clickNew);
  next = once(next, '<button class="btn" type="button" id="agha-prices">Match new Agha + $5</button>', '<button class="btn" type="button" id="agha-new" title="Shows games, consoles, and devices Agha has that you do not.">Find new on Agha</button>\n      <button class="btn" type="button" id="agha-prices" title="For items already on Agha: raises your price to Agha + $5 and lists big drops to approve.">Sync prices (Agha + $5)</button>');
  next = once(next, 'id="agha-new" title="Lists your new catalog items that are not on Agha Station.">Find new (not on Agha)</button>', 'id="agha-new" title="Shows games, consoles, and devices Agha has that you do not.">Find new on Agha</button>');
  next = once(next, '  document.querySelector("#agha-prices").onclick = matchAghaPrices;', '  document.querySelector("#agha-new").onclick = () => runAghaCheck("new");\n  document.querySelector("#agha-prices").onclick = () => runAghaCheck("sync");');
  if (!next.includes("function runAghaCheck")) {
    next = once(next, "async function matchAghaPrices() {", `function aghaInfoRow(item, detail) {
  return \`<div class="agha-row agha-row--info" data-agha-item><span><strong>\${escapeHtml(item.title)}</strong><small>\${escapeHtml(item.type || "No type")} · \${money(item.from)}\${detail ? \` · \${detail}\` : ""}\</small></span></div>\`;
}
function aghaNewReport(preview) {
  const rules = preview.rules || {};
  const unmatched = rules.unmatched || [];
  const extra = Math.max(0, (rules.unmatchedTotal || unmatched.length) - unmatched.length);
  if (!unmatched.length) return \`<p class="notice">Every new catalog item matched something on Agha Station.</p>\`;
  const rows = unmatched.map((item) => aghaInfoRow(item, escapeHtml(item.handle))).join("");
  return \`<div class="agha-review"><div class="agha-review-bar"><input data-agha-filter placeholder="Filter list"></div><section class="agha-rule" data-agha-group="unmatched"><header><div><h2>Not on Agha (\${rules.unmatchedTotal ?? unmatched.length})</h2><p>Set prices yourself for these.\${extra ? \` \${extra} more not shown (newest first).\` : ""}</p></div></header>\${rows}</section></div>\`;
}
function aghaSyncReport(preview) {
  const rules = preview.rules || {};
  const drops = rules.drops || [];
  const raised = rules.raised || [];
  const dropRows = drops.map((item) => {
    const price = item.to ?? item.offers?.[0]?.to;
    return \`<label class="agha-row" data-agha-item><input type="checkbox" data-agha-choice data-handle="\${escapeHtml(item.handle)}" data-price="\${price}"><span><strong>\${escapeHtml(item.title)}</strong><small>\${escapeHtml(item.type || "No type")} · \${money(item.from)} → \${money(price)}</small></span></label>\`;
  }).join("");
  const raisedRows = raised.map((item) => aghaInfoRow(item, \`\${money(item.from)} → \${money(item.to)} (saved)\`)).join("");
  const sections = [];
  if (raised.length) sections.push(\`<section class="agha-rule" data-agha-group="raised"><header><div><h2>Raised to Agha + $5 (\${raised.length})</h2><p>These were below Agha + $5 and were updated automatically.</p></div></header>\${raisedRows}</section>\`);
  if (drops.length) sections.push(\`<section class="agha-rule" data-agha-group="drops"><header><div><h2>Lower price ($4+ drop) (\${drops.length})</h2><p>Tick the ones you want to lower, then save.</p></div><div class="row-actions"><button type="button" data-agha-all="drops">Select all</button><button type="button" data-agha-none="drops">Select none</button></div></header>\${dropRows}</section>\`);
  if (!sections.length) return \`<p class="notice">No price needed raising or lowering for matched items.</p>\`;
  const saveBar = drops.length
    ? \`<div class="agha-review-bar"><input data-agha-filter placeholder="Filter lists"><button class="btn pink" type="button" data-agha-save>Save chosen drops</button></div>\`
    : \`<div class="agha-review-bar"><input data-agha-filter placeholder="Filter lists"></div>\`;
  return \`<div class="agha-review">\${saveBar}\${sections.join("")}</div>\`;
}
function bindAghaReview(review) {
  const save = review.querySelector("[data-agha-save]");
  if (save) save.onclick = () => saveAghaChoices(review);
  review.querySelectorAll("[data-agha-all]").forEach((control) => {
    control.onclick = () => {
      const group = review.querySelector(\`[data-agha-group="\${control.dataset.aghaAll}"]\`);
      group?.querySelectorAll('input[type="checkbox"]').forEach((box) => { box.checked = true; });
    };
  });
  review.querySelectorAll("[data-agha-none]").forEach((control) => {
    control.onclick = () => review.querySelectorAll(\`[data-agha-group="\${control.dataset.aghaNone}"] input[type="checkbox"]\`).forEach((box) => { box.checked = false; });
  });
  const filter = review.querySelector("[data-agha-filter]");
  if (filter) filter.oninput = () => {
    const query = filter.value.trim().toLowerCase();
    review.querySelectorAll("[data-agha-item]").forEach((row) => {
      row.hidden = query.length > 0 && !row.textContent.toLowerCase().includes(query);
    });
  };
}
async function runAghaCheck(scope) {
  const note = document.querySelector("#agha-note");
  const review = document.querySelector("#agha-review");
  const newButton = document.querySelector("#agha-new");
  const syncButton = document.querySelector("#agha-prices");
  newButton.disabled = true;
  syncButton.disabled = true;
  review.innerHTML = "";
  note.textContent = scope === "new" ? "Looking for catalog items not on Agha Station..." : "Syncing matched items with Agha + $5...";
  try {
    const preview = await api("/api/admin/prices/agha", { method: "POST", body: { scope } });
    if (scope === "new") {
      const total = preview.rules?.unmatchedTotal ?? 0;
      const shown = (preview.rules?.unmatched || []).length;
      note.textContent = total ? \`\${total} item\${total === 1 ? "" : "s"} not on Agha\${total > shown ? \` (showing \${shown} newest)\` : ""}.\` : "All new catalog items appear on Agha Station.";
      review.innerHTML = aghaNewReport(preview);
    } else {
      const drops = (preview.rules?.drops || []).length;
      const raised = preview.raised ?? (preview.rules?.raised || []).length;
      note.textContent = \`Raised \${raised} price\${raised === 1 ? "" : "s"}. \${drops} waiting to lower (if you choose).\`;
      review.innerHTML = aghaSyncReport(preview);
    }
    bindAghaReview(review);
  } catch (error) {
    if (!error.silent) note.textContent = error.message;
  } finally {
    newButton.disabled = false;
    syncButton.disabled = false;
  }
}
async function matchAghaPrices() {`);
  }
  return next;
}
