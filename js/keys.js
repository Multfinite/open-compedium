(function () {
  "use strict";
  const C = (window.Compendium = window.Compendium || {});
  const LIST_STORAGE = "keys";
  const ACTIVE_STORAGE = "active-key";
  const VARIANT_DIR = "./data/variants/";
  const CONTENT_PATH = "./data/content.json";
  const API_PATH = "./api/content";
  const cache = new Map(); // key id (or "minimal") -> validated variant payload

  const text = (value) => (typeof value === "string" ? value.trim() : "");
  const makeId = () =>
    "k-" +
    Date.now().toString(36) +
    "-" +
    Math.random().toString(36).slice(2, 8);

  function list() {
    const raw = C.storage.get(LIST_STORAGE, []);
    if (!Array.isArray(raw)) return [];
    const seen = new Set();
    const result = [];
    raw.forEach((entry) => {
      if (!entry || typeof entry !== "object") return;
      const id = text(entry.id);
      const key = text(entry.key);
      if (!id || !key || seen.has(id)) return;
      seen.add(id);
      result.push({ id, key, label: text(entry.label) });
    });
    return result;
  }

  function saveList(entries) {
    C.storage.set(LIST_STORAGE, entries);
  }

  function active() {
    const id = C.storage.get(ACTIVE_STORAGE, null);
    return typeof id === "string" && id ? id : null;
  }

  function setActive(id) {
    C.storage.set(ACTIVE_STORAGE, text(id) || null);
  }

  function activeEntry() {
    const id = active();
    return id ? list().find((entry) => entry.id === id) || null : null;
  }

  function mask(key) {
    const value = text(key);
    if (value.length <= 7) return "…";
    return value.slice(0, 3) + "…" + value.slice(-3);
  }

  function add(key, label = "") {
    const value = text(key);
    if (!value) throw new Error("Enter an access key.");
    const entries = list();
    const existing = entries.find((entry) => entry.key === value);
    if (existing) return existing;
    const entry = { id: makeId(), key: value, label: text(label) };
    entries.push(entry);
    saveList(entries);
    return entry;
  }

  function remove(id) {
    const target = text(id);
    const entries = list();
    const next = entries.filter((entry) => entry.id !== target);
    if (next.length === entries.length) return false;
    saveList(next);
    if (active() === target) setActive(null);
    return true;
  }

  async function digestHex(key) {
    if (!globalThis.crypto || !globalThis.crypto.subtle)
      throw new Error("SHA-256 is unavailable in this browser context.");
    const bytes = new TextEncoder().encode(text(key));
    const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
  }

  async function fetchJson(path, signal) {
    if (location.protocol === "file:") return null; // Browsers block fetch on file://.
    const response = await fetch(new URL(path, document.baseURI), {
      signal,
      cache: "no-store",
    });
    return response;
  }

  function variantFrom(payload, config) {
    if (!payload || typeof payload !== "object" || !payload.content)
      throw new Error("The access variant is missing its content.");
    const content = C.store.validateContent(payload.content, config);
    return {
      content,
      label: text(payload.label) || "reader · audience",
      role: text(payload.role) || "reader",
      prism: text(payload.prism) || "audience",
    };
  }

  async function loadFallback(signal, config, notice, forcedToast) {
    const content = await C.store.loadContent(signal, config);
    return {
      content,
      source: "content",
      label: "full",
      role: "full",
      prism: "full",
      notice: forcedToast ? null : notice,
      toast: forcedToast || null,
    };
  }

  // request asks the backend for this key's role x prism projection. The
  // backend returns only allowed content, so no forbidden markup reaches us.
  async function request(key, signal) {
    if (location.protocol === "file:") return null; // Browsers block fetch on file://.
    const headers = key ? { "X-API-Key": key } : {};
    return fetch(new URL(API_PATH, document.baseURI), {
      signal,
      headers,
      cache: "no-store",
    });
  }

  async function loadMinimal(signal, config, forcedToast) {
    const response = await request("", signal).catch((error) => {
      if (error.name === "AbortError") throw error;
      return null;
    });
    if (!response || !response.ok) {
      return loadFallback(
        signal,
        config,
        "Access service unavailable — showing the full compendium.",
        forcedToast,
      );
    }
    try {
      const variant = variantFrom(await response.json(), config);
      return {
        ...variant,
        source: "minimal",
        notice: null,
        toast: forcedToast || null,
      };
    } catch (_) {
      return loadFallback(
        signal,
        config,
        "Minimal variant is invalid — showing the full compendium.",
        forcedToast,
      );
    }
  }

  async function resolve(signal, config) {
    const entry = activeEntry();
    if (!entry) return loadMinimal(signal, config);
    if (cache.has(entry.id)) {
      return { ...cache.get(entry.id), source: "variant", notice: null, toast: null };
    }
    const response = await request(entry.key, signal).catch((error) => {
      if (error.name === "AbortError") throw error;
      return null;
    });
    if (response && response.status === 401)
      return loadMinimal(signal, config, "Unknown key");
    if (!response || !response.ok) {
      return loadFallback(
        signal,
        config,
        "Access service unavailable — showing the full compendium.",
      );
    }
    const variant = variantFrom(await response.json(), config);
    cache.set(entry.id, variant);
    return { ...variant, source: "variant", notice: null, toast: null };
  }

  function clearCache() {
    cache.clear();
  }

  C.keys = {
    LIST_STORAGE,
    ACTIVE_STORAGE,
    VARIANT_DIR,
    CONTENT_PATH,
    API_PATH,
    list,
    saveList,
    active,
    setActive,
    activeEntry,
    mask,
    add,
    remove,
    digestHex,
    resolve,
    clearCache,
  };
})();
