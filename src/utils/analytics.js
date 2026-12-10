// Google Analytics 4 helpers. The tag itself is loaded by components/analytics; this file
// only sends events, so pages can report registration-funnel steps without caring whether
// GA is on. Never put personal data (names, e-mails, phone, id numbers) in an event.

// GA4 measurement id: a public value, shipped to every browser. Set VITE_GA_MEASUREMENT_ID
// to override it, or to "" to switch analytics off.
export const GA_ID = import.meta.env.VITE_GA_MEASUREMENT_ID ?? "G-LYS435Z658";
// Only the real site reports: localhost, previews and staging would skew the numbers.
// VITE_GA_HOSTS (comma-separated) overrides it, e.g. to try a test property on localhost.
const GA_HOSTS = (import.meta.env.VITE_GA_HOSTS || "race.action.in.th").split(",").map((h) => h.trim());

export function gaEnabled() {
  return Boolean(GA_ID) && GA_HOSTS.includes(globalThis.location?.hostname);
}

export function gtag() {
  globalThis.dataLayer = globalThis.dataLayer || [];
  globalThis.dataLayer.push(arguments);
}

/** Send a GA4 event. Queued in dataLayer if the tag is still loading; a no-op off the real site. */
export function track(name, params = {}) {
  if (!gaEnabled()) return;
  gtag("event", name, { currency: "THB", ...params });
}

/** Send an event once per key in this browser (e.g. a purchase, whose page can be reloaded). */
export function trackOnce(key, name, params) {
  if (!gaEnabled()) return;
  const storageKey = `ga:${key}`;
  try {
    if (localStorage.getItem(storageKey)) return;
    localStorage.setItem(storageKey, "1");
  } catch {
    /* storage blocked: GA still de-duplicates purchases by transaction_id */
  }
  track(name, params);
}

const toNumber = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

/**
 * GA items for an order: one line per distance (runners grouped) and one per add-on.
 * `runners` need { eventTypeName, price }; `addOns` need { addOnId, name, unitPrice, qty }.
 */
export function orderItems(eventName, runners = [], addOns = []) {
  const byDistance = new Map();
  runners.forEach((r) => {
    const name = r?.eventTypeName || "-";
    const line = byDistance.get(name) || {
      item_id: name, item_name: name, item_category: eventName || undefined, price: toNumber(r?.price), quantity: 0,
    };
    line.quantity += 1;
    byDistance.set(name, line);
  });
  // A per-applicant add-on arrives as one line per runner: merge them by add-on.
  const byAddOn = new Map();
  addOns.forEach((a) => {
    const id = a?.addOnId || a?.name || "-";
    const line = byAddOn.get(id) || {
      item_id: id, item_name: a?.name || id, item_category: eventName || undefined, item_category2: "add-on",
      price: toNumber(a?.unitPrice), quantity: 0,
    };
    line.quantity += toNumber(a?.qty) || 1;
    byAddOn.set(id, line);
  });
  return [...byDistance.values(), ...byAddOn.values()];
}

export const itemsValue = (items) => items.reduce((s, i) => s + i.price * i.quantity, 0);
