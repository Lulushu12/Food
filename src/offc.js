const HOST = "https://world.openfoodfacts.org";
// Text search. The legacy /cgi/search.pl endpoint on HOST returned 503 on most
// tries in December 2026, and its 503s carry no CORS header, so browsers saw a
// network error. This service answers reliably, but its index lacks nutriments
// for many products, so those are filled in from HOST by barcode afterwards.
const SEARCH_HOST = "https://search.openfoodfacts.org";
const PAGE_SIZE = 24;

const FIELDS = [
  "code",
  "product_name",
  "generic_name",
  "brands",
  "nutriments",
  "serving_size",
  "serving_quantity",
  "product_quantity",
  "quantity",
  "nutriscore_grade",
  "nova_group",
].join(",");

// tag: the Open Food Facts country used to filter text search.
export const COUNTRIES = [
  { id: "ro", label: "Romania", lc: "ro", tag: "en:romania" },
  { id: "", label: "Worldwide", lc: "en" },
  { id: "de", label: "Germany", lc: "de", tag: "en:germany" },
  { id: "fr", label: "France", lc: "fr", tag: "en:france" },
  { id: "it", label: "Italy", lc: "it", tag: "en:italy" },
  { id: "es", label: "Spain", lc: "es", tag: "en:spain" },
  { id: "uk", label: "United Kingdom", lc: "en", tag: "en:united-kingdom" },
  { id: "us", label: "United States", lc: "en", tag: "en:united-states" },
];

function localeParams(country) {
  const c = COUNTRIES.find((x) => x.id === country);
  if (!country) return "";
  return `&cc=${encodeURIComponent(country)}&lc=${encodeURIComponent(c?.lc || country)}`;
}

function pickNum(n, ...keys) {
  for (const k of keys) {
    const v = n[k];
    if (typeof v === "number" && Number.isFinite(v)) return v;
    if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  }
  return null;
}

const KJ_PER_KCAL = 4.184;

export function per100(nutriments) {
  const n = nutriments || {};
  let kcal = pickNum(n, "energy-kcal_100g");
  if (kcal == null) {
    const kj = pickNum(n, "energy-kj_100g", "energy_100g");
    if (kj != null) kcal = kj / KJ_PER_KCAL;
  }
  return {
    kcal100: kcal == null ? null : Math.round(kcal * 10) / 10,
    protein100: pickNum(n, "proteins_100g"),
    carbs100: pickNum(n, "carbohydrates_100g"),
    fat100: pickNum(n, "fat_100g"),
    fiber100: pickNum(n, "fiber_100g"),
    sugars100: pickNum(n, "sugars_100g"),
    satFat100: pickNum(n, "saturated-fat_100g"),
    salt100: pickNum(n, "salt_100g"),
  };
}

function gramsOf(v) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 && n < 10000 ? Math.round(n * 10) / 10 : undefined;
}

// The product API gives brands as "A, B"; the search service gives ["xx:A", "b"].
function firstBrand(brands) {
  const first = Array.isArray(brands) ? brands[0] : String(brands || "").split(",")[0];
  return String(first || "").replace(/^[a-z]{2}:/, "").trim();
}

function baseFields(p) {
  const food = {
    name: String(p.product_name || p.generic_name || "Unknown product").trim(),
    brand: firstBrand(p.brands),
    source: "off",
    code: p.code || p._code || undefined,
  };
  const serving = gramsOf(p.serving_quantity);
  if (serving) {
    food.servingGrams = serving;
    if (p.serving_size) food.servingLabel = String(p.serving_size).slice(0, 40);
  }
  const pkg = gramsOf(p.product_quantity);
  if (pkg) food.packageGrams = pkg;
  return food;
}

// A product Open Food Facts has no calorie data for: name, brand and sizes
// only, for the user to fill in from the label.
export function productToStub(p, { unloaded = false } = {}) {
  if (!p) return null;
  return { ...baseFields(p), ...(unloaded ? { unloaded: true } : { noNutrition: true }) };
}

export function productToFood(p) {
  if (!p) return null;
  const m = per100(p.nutriments);
  if (m.kcal100 == null) return null;
  const incomplete = m.protein100 == null || m.carbs100 == null || m.fat100 == null;
  const food = {
    ...baseFields(p),
    kcal100: m.kcal100,
    protein100: m.protein100 ?? 0,
    carbs100: m.carbs100 ?? 0,
    fat100: m.fat100 ?? 0,
  };
  if (incomplete) food.macrosIncomplete = true;
  for (const k of ["fiber100", "sugars100", "satFat100", "salt100"]) if (m[k] != null) food[k] = m[k];
  if (p.nutriscore_grade && /^[a-e]$/i.test(p.nutriscore_grade)) food.nutriscore = p.nutriscore_grade.toLowerCase();
  if (p.nova_group) food.nova = Number(p.nova_group) || undefined;
  return food;
}

function offline() {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

function dedupeByCode(items) {
  const seen = new Set();
  return items.filter((f) => {
    if (!f.code) return true;
    if (seen.has(f.code)) return false;
    seen.add(f.code);
    return true;
  });
}

// Errors carry a kind so the message can say what actually went wrong.
class OffError extends Error {
  constructor(kind, status) {
    super(kind);
    this.kind = kind; // "network" | "timeout" | "http"
    this.status = status;
  }
}

const SERVER_DOWN =
  "Open Food Facts isn't responding right now. Try again in a minute. Your saved foods still work, and barcode lookup may too.";

function errorMessage(e) {
  if (offline()) return "You're offline. Online search needs a network connection.";
  if (e?.kind === "timeout") return "Open Food Facts took too long to answer. Try again in a minute.";
  if (e?.kind === "http" && e.status && e.status < 500) return `Open Food Facts rejected the search (${e.status}).`;
  // A 5xx from Open Food Facts usually has no CORS header, so the browser
  // reports it as a network error; we can't tell it apart from a bad connection.
  return SERVER_DOWN;
}

async function getJson(url, signal) {
  let res;
  try {
    res = await fetchWithTimeout(url, signal);
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new OffError(e?.name === "AbortError" ? "timeout" : "network");
  }
  if (!res.ok) throw new OffError("http", res.status);
  try {
    return await res.json();
  } catch {
    throw new OffError("http", res.status);
  }
}

// One retry for failures that might be transient: network errors and 5xx.
// Not after a timeout: that would make the user wait 20 s for the error.
async function getJsonRetry(url, signal) {
  try {
    return await getJson(url, signal);
  } catch (e) {
    if (signal?.aborted || e?.kind === "timeout" || (e?.kind === "http" && e.status < 500)) throw e;
    await new Promise((r) => setTimeout(r, 600));
    if (signal?.aborted) throw e;
    return getJson(url, signal);
  }
}

// Lucene syntax characters in the user's text would change the query or make
// it invalid ("Search failed (400)"); search for the plain words instead.
function plainWords(q) {
  return q.replace(/[+\-&|!(){}[\]^"~*?:\\/]/g, " ").replace(/\s+/g, " ").trim();
}

function searchUrl(q, country) {
  const c = COUNTRIES.find((x) => x.id === country);
  const filter = c?.tag ? ` countries:"${c.tag}"` : "";
  const langs = [...new Set([c?.lc || "en", "en"])].join(",");
  const params = new URLSearchParams({
    q: plainWords(q) + filter,
    page_size: String(PAGE_SIZE),
    langs,
    fields: FIELDS,
  });
  return `${SEARCH_HOST}/search?${params}`;
}

// Full product data for hits the search index has no nutriments for, one
// product request per barcode. The bulk /api/v2/search?code=... endpoint would
// be one request, but it returned 503 on 9 of 12 tries in December 2026, while
// single-product requests succeeded every time. Open Food Facts rate-limits
// product reads per IP (429), so only the top HYDRATE_MAX hits are fetched
// up front; the rest load when tapped. Products are cached for the session.
const HYDRATE_MAX = 8;
const HYDRATE_PARALLEL = 4;
const productCache = new Map();

async function fetchProduct(code, signal) {
  if (productCache.has(code)) return productCache.get(code);
  const data = await getJson(`${HOST}/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`, signal);
  const p = data?.status === 0 || !data?.product ? null : { ...data.product, code };
  productCache.set(code, p);
  return p;
}

// Returns { full: Map(code -> product, or null when not found) }. Failed
// requests are left out, so those hits load on tap instead.
async function hydrate(codes, signal) {
  const full = new Map();
  const queue = codes.slice(0, HYDRATE_MAX);
  const worker = async () => {
    while (queue.length) {
      const code = queue.shift();
      try {
        full.set(code, await fetchProduct(code, signal));
      } catch (e) {
        if (signal?.aborted) throw e;
      }
    }
  };
  await Promise.all(Array.from({ length: HYDRATE_PARALLEL }, worker));
  return { full };
}

async function searchOnce(q, country, signal) {
  const data = await getJsonRetry(searchUrl(q, country), signal);
  const hits = Array.isArray(data.hits) ? data.hits : [];
  const lacking = hits.filter((h) => h.code && per100(h.nutriments).kcal100 == null).map((h) => String(h.code));
  const { full } = await hydrate(lacking, signal);
  const items = [];
  const missing = [];
  for (const h of hits) {
    const code = h.code ? String(h.code) : "";
    // The product API omits fields it has no value for; keep the hit's then.
    const p = full.get(code) ? { ...h, ...full.get(code) } : h;
    const food = productToFood(p);
    if (food) items.push(food);
    // No nutrition confirmed by the product API: the user can enter it.
    else if (code && full.has(code)) missing.push(productToStub(p));
    // Not fetched (past HYDRATE_MAX, or the request failed): load on tap.
    else if (code) missing.push(productToStub(p, { unloaded: true }));
  }
  // Unloaded hits probably have nutrition, so list them before confirmed-empty ones.
  missing.sort((a, b) => (b.unloaded ? 1 : 0) - (a.unloaded ? 1 : 0));
  return { items: dedupeByCode(items), missing: dedupeByCode(missing) };
}

// Returns { ok, items, missing, widened }. items have nutrition. missing are
// stubs: noNutrition (Open Food Facts has none, the user can enter it) or
// unloaded (not fetched yet; resolve with lookupBarcode on tap).
export async function searchFoods(query, { country = "ro", signal } = {}) {
  if (offline()) return { ok: false, error: "You're offline. Online search needs a network connection." };
  const q = query.trim();
  if (!plainWords(q)) return { ok: true, items: [], missing: [] };
  try {
    let r = await searchOnce(q, country, signal);
    let widened = false;
    // Widen only when the country search found nothing at all: products found
    // without nutrition data stay listed so the user can complete them, and no
    // second round of product requests is spent.
    if (r.items.length === 0 && r.missing.length === 0 && country) {
      const world = await searchOnce(q, "", signal);
      if (world.items.length > 0 || world.missing.length > 0) {
        r = world;
        widened = true;
      }
    }
    return { ok: true, ...r, widened };
  } catch (e) {
    if (signal?.aborted) return { ok: false, aborted: true };
    return { ok: false, error: errorMessage(e) };
  }
}

export async function lookupBarcode(code, { country = "ro" } = {}) {
  if (offline()) return { ok: false, error: "You're offline. Barcode lookup needs a network connection." };
  const c = code.trim();
  if (!c) return { ok: false, error: "Enter a barcode number." };
  const cached = productCache.get(c);
  if (cached) {
    const food = productToFood(cached);
    if (food) return { ok: true, item: food };
  }
  const url = `${HOST}/api/v2/product/${encodeURIComponent(c)}.json?fields=${FIELDS}${localeParams(country)}`;
  try {
    const res = await fetchWithTimeout(url);
    if (res.status === 404) return { ok: false, error: "No product found for that barcode." };
    if (!res.ok) return { ok: false, error: `Lookup failed (${res.status}).` };
    const data = await res.json();
    if (!data.product || data.status === 0) return { ok: false, error: "No product found for that barcode." };
    const product = { ...data.product, code: data.product.code || c };
    const food = productToFood(product);
    if (!food) return { ok: false, error: "Product found, but Open Food Facts has no calorie data for it.", stub: productToStub(product) };
    return { ok: true, item: food };
  } catch {
    if (offline()) return { ok: false, error: "You're offline. Barcode lookup needs a network connection." };
    return { ok: false, error: "Open Food Facts isn't responding right now. Try again in a minute." };
  }
}

function fetchWithTimeout(url, outer, ms = 10000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  const onOuter = () => ctrl.abort();
  outer?.addEventListener?.("abort", onOuter);
  return fetch(url, { signal: ctrl.signal }).finally(() => {
    clearTimeout(t);
    outer?.removeEventListener?.("abort", onOuter);
  });
}
