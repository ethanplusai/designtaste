import { fetchRepoStarCount } from "../apps/gallery/repo-stars.mjs";
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { pathToFileURL } from "node:url";

// Only HTTP endpoints, never arbitrary paths or internal helper modules.
const routes = new Map();
for (const name of [
  "mcp",
  "stars",
  "favorites",
  "lists",
  "curation",
  "submit",
  "account",
  "auth/callback/github",
]) {
  const file = new URL("../api/" + name + ".js", import.meta.url);
  if (existsSync(file))
    routes.set("/api/" + name, (await import(file.href)).default);
}

// Coalesce GitHub reads here since the fixed host has no Vercel CDN cache.
let stars,
  refreshAt = 0;
function cachedStars() {
  if (Date.now() >= refreshAt) {
    refreshAt = Date.now() + 300000;
    stars = fetchRepoStarCount();
  }
  return stars;
}

export async function serve(req, res) {
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (value) => {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify(value));
  };
  res.redirect = (code, url) => {
    res.setHeader("Location", url);
    res.status(code).end();
  };
  try {
    if (!req.url.startsWith("/api/")) return res.status(404).end();
    const url = new URL(req.url, "http://api");
    const handler = routes.get(url.pathname.replace(/\/$/, ""));
    if (!handler) return res.status(404).end();
    if (req.url === "/api/stars" && req.method === "GET") {
      const count = await cachedStars();
      if (count == null)
        return res.status(502).json({ error: "Star count unavailable" });
      res.setHeader("Cache-Control", "public, max-age=300");
      return res.status(200).json({ stars: count });
    }
    req.query = Object.fromEntries(url.searchParams);
    if (req.method === "POST") {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 32768) return res.status(413).end();
        chunks.push(chunk);
      }
      if (size) {
        try {
          req.body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        } catch {
          return res.status(400).json({ message: "Invalid JSON." });
        }
      }
    }
    await handler(req, res);
  } catch {
    if (!res.headersSent)
      res.status(500).json({ message: "Service unavailable." });
    else res.end();
  }
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const server = createServer(
    { requestTimeout: 15000, headersTimeout: 10000 },
    serve,
  );
  server.maxConnections = 128;
  server.listen(3000, "0.0.0.0");
}
