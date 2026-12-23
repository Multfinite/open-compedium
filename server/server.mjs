// Compendium backend: static files + /api/content filtered by role x prism.
// Node built-ins only. Access config: server/access.template.json merged with
// the optional, untracked server/access.local.json (real keys live there).
import http from "node:http";
import { spawn } from "node:child_process";
import { readFile, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const PORT = Number(process.env.PORT || 18745);
const HOST = process.env.HOST || "127.0.0.1";
const CACHE_TTL_MS = 60_000;
const cache = new Map(); // variation key -> { at, payload }

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

async function readJson(file, fallback) {
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch {
    return fallback;
  }
}

function merge(base, extra) {
  if (Array.isArray(extra) || typeof extra !== "object" || extra === null) return extra;
  const out = { ...base };
  for (const [key, value] of Object.entries(extra)) {
    out[key] =
      value && typeof value === "object" && !Array.isArray(value)
        ? merge(base?.[key] ?? {}, value)
        : value;
  }
  return out;
}

async function accessConfig() {
  const base = await readJson(path.join(HERE, "access.template.json"), {});
  const local = await readJson(path.join(HERE, "access.local.json"), null);
  return local ? merge(base, local) : base;
}

function findKey(config, raw) {
  const keys = Array.isArray(config.keys) ? config.keys : [];
  return keys.find((entry) => entry && entry.key === raw) || null;
}

function fillArgs(args, record) {
  return (args || []).map((arg) =>
    String(arg)
      .replaceAll("{role}", record.role)
      .replaceAll("{prism}", record.prism)
      .replaceAll("{characters}", (record.characters || []).join(","))
      .replaceAll("{key}", record.key || ""),
  );
}

function runCommand(command, args, timeoutMs = 120_000) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: ROOT, windowsHide: true });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error("resolver_timeout"));
    }, timeoutMs);
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0) return reject(new Error(`resolver_exit_${code}: ${stderr.slice(0, 200)}`));
      resolve(stdout);
    });
  });
}

// Local resolver: filters the demo content by per-section access labels.
function resolveLocal(config, record, content) {
  const role = config.roles?.[record.role] || config.roles?.reader || {};
  const allowedVis = new Set(role.visibility || ["public"]);
  const allowedKnow = new Set(role.knowledge || ["common"]);
  const mine = new Set(record.characters || []);
  const allowed = (access) => {
    if (!access) return true;
    if (!allowedVis.has(access.visibility || "public")) return false;
    if (!allowedKnow.has(access.knowledge || "common")) return false;
    if (Array.isArray(access.known_by) && access.known_by.length) {
      return access.known_by.some((who) => mine.has(who));
    }
    return true;
  };
  const collections = (content.collections || [])
    .map((collection) => ({
      ...collection,
      sections: (collection.sections || []).filter((section) => allowed(section.access)),
    }))
    .filter((collection) => collection.sections.length);
  const visibleIds = new Set(collections.map((collection) => collection.id));
  const entities = (content.entities || []).filter(
    (entity) => !entity.collectionId || visibleIds.has(entity.collectionId),
  );
  return { schema: content.schema || 1, collections, entities };
}

async function resolveContent(config, record) {
  const variationKey = [record.role, record.prism, ...(record.characters || [])].join("|");
  const hit = cache.get(variationKey);
  const now = Date.now();
  if (hit && now - hit.at < CACHE_TTL_MS) {
    return { ...hit.payload, label: record.label || variationKey, role: record.role, prism: record.prism };
  }
  const resolver = config.resolver || { type: "local" };
  let content;
  if (resolver.type === "command") {
    const stdout = await runCommand(resolver.command, fillArgs(resolver.args, record), resolver.timeoutMs);
    content = JSON.parse(stdout);
    if (content.content) content = content.content;
  } else {
    const demo = await readJson(path.join(ROOT, "data", "content.json"), { schema: 1, collections: [], entities: [] });
    content = resolveLocal(config, record, demo);
  }
  const payload = { content, label: record.label || variationKey, role: record.role, prism: record.prism };
  cache.set(variationKey, { at: now, payload });
  return payload;
}

async function handleApi(req, res, config) {
  const raw = String(req.headers["x-api-key"] || "").trim();
  const minimal = config.minimal || { role: "reader", prism: "audience" };
  let record;
  if (!raw) {
    record = { ...minimal, key: "", characters: [], label: `${minimal.role} · ${minimal.prism}` };
  } else {
    record = findKey(config, raw);
    if (!record) {
      res.writeHead(401, { "content-type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: "unknown_key" }));
      return;
    }
  }
  try {
    const payload = await resolveContent(config, record);
    res.writeHead(200, {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    });
    res.end(JSON.stringify(payload));
  } catch (error) {
    res.writeHead(502, { "content-type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: "resolver_failed", detail: String(error.message).slice(0, 300) }));
  }
}

async function handleStatic(req, res) {
  const url = new URL(req.url, "http://localhost");
  let pathname = decodeURIComponent(url.pathname);
  if (pathname.endsWith("/")) pathname += "index.html";
  const file = path.resolve(ROOT, "." + pathname);
  if (!file.startsWith(ROOT + path.sep) && file !== path.join(ROOT, "index.html")) {
    res.writeHead(403).end("forbidden");
    return;
  }
  try {
    const info = await stat(file);
    if (!info.isFile()) throw new Error("not a file");
    if (file.includes(`${path.sep}server${path.sep}`) && !file.endsWith("access.template.json")) {
      res.writeHead(403).end("forbidden");
      return;
    }
    const body = await readFile(file);
    res.writeHead(200, {
      "content-type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream",
      "content-length": body.length,
      "cache-control": "no-store",
    });
    res.end(req.method === "HEAD" ? undefined : body);
  } catch {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("not found");
  }
}

const config = await accessConfig();
const server = http.createServer(async (req, res) => {
  if (!["GET", "HEAD"].includes(req.method)) {
    res.writeHead(405).end("method not allowed");
    return;
  }
  const pathname = new URL(req.url, "http://localhost").pathname;
  if (pathname === "/api/content" || pathname === "/api/content/") {
    await handleApi(req, res, config);
    return;
  }
  if (pathname === "/api/health") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: true, resolver: config.resolver?.type || "local" }));
    return;
  }
  await handleStatic(req, res);
});
server.listen(PORT, HOST, () => {
  console.log(`compendium server on http://${HOST}:${PORT} (resolver: ${config.resolver?.type || "local"})`);
});
