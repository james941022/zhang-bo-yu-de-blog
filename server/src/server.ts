// Standalone blog server: Bun.serve HTTP server that
//   1. serves the built React client from client/dist, and
//   2. exposes the blog actions as JSON endpoints at POST /api/<action>.
//
// No framework dependency: Bun's built-in server is enough for a single
// low-traffic personal blog (one Render free instance, one process).
// Run with `bun run server/src/server.ts` (see "start" in package.json).

import { join, normalize } from "node:path";
import { openDb, type Db } from "./db";
import * as blog from "./blog";

const db: Db = openDb();

// On a fresh database (first boot, or after a Render free-tier restart wipes
// the ephemeral filesystem) seed the owner's 6 starter posts so the blog is
// never empty. seedBlog is a no-op when posts already exist.
const seedResult = await blog.seedBlog(db).catch((err: unknown) => {
  console.error("seedBlog failed:", err instanceof Error ? err.message : err);
  return { seeded: false, count: 0 };
});
if (seedResult.seeded) console.log(`seeded ${seedResult.count} starter posts`);

const DIST_DIR = join(import.meta.dir, "../../client/dist");

type Handler = (db: Db, args: unknown) => Promise<unknown>;
const ACTIONS: Record<string, Handler> = {
  listBlog: (d) => blog.listBlog(d),
  createPost: (d, a) => blog.createPost(d, a),
  updatePost: (d, a) => blog.updatePost(d, a),
  deletePost: (d, a) => blog.deletePost(d, a),
  listComments: (d, a) => blog.listComments(d, a),
  addComment: (d, a) => blog.addComment(d, a),
  deleteComment: (d, a) => blog.deleteComment(d, a),
  recordVisit: (d, a) => blog.recordVisit(d, a),
  refreshContributions: (d) => blog.refreshContributions(d),
  seedBlog: (d) => blog.seedBlog(d),
};

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

const server = Bun.serve({
  port: Number(process.env.PORT ?? 3000),
  hostname: "0.0.0.0",
  async fetch(req) {
    const url = new URL(req.url);
    const path = url.pathname;

    if (path === "/api/health") {
      return json({ ok: true });
    }

    if (path.startsWith("/api/")) {
      const action = path.slice("/api/".length);
      const handler = ACTIONS[action];
      if (!handler) return json({ error: `未知的 API：${action}` }, 404);
      if (req.method !== "POST") return json({ error: "請用 POST 呼叫 API" }, 405);
      let args: unknown = {};
      try {
        args = req.headers.get("content-type")?.includes("application/json")
          ? await req.json()
          : {};
      } catch {
        return json({ error: "請求內容不是有效的 JSON" }, 400);
      }
      try {
        return json(await handler(db, args));
      } catch (err) {
        // Zod validation errors come back as 400 with a short message;
        // anything else is 500.
        const message = err instanceof Error ? err.message : "伺服器錯誤";
        const isValidation = err instanceof Error && err.name === "ZodError";
        const status = isValidation ? 400 : 500;
        console.error(`POST /api/${action} failed:`, message);
        return json({ error: isValidation ? "欄位驗證失敗，請檢查輸入內容。" : message }, status);
      }
    }

    // Static client: / -> index.html, /assets/... -> built files.
    // Any other non-API path also falls back to index.html (the blog keeps
    // its view state in React, not in the URL).
    let rel = path === "/" ? "index.html" : path.slice(1);
    rel = normalize(rel).replace(/^(\.\.[/\\])+/, "");
    const filePath = join(DIST_DIR, rel);
    const file = Bun.file(filePath);
    if (await file.exists()) {
      const ext = rel.slice(rel.lastIndexOf("."));
      return new Response(file, {
        headers: { "Content-Type": MIME[ext] ?? "application/octet-stream" },
      });
    }
    const index = Bun.file(join(DIST_DIR, "index.html"));
    if (await index.exists()) {
      return new Response(index, { headers: { "Content-Type": MIME[".html"]! } });
    }
    return new Response("client not built — run `bun run build` first", { status: 503 });
  },
});

console.log(`張博喻的 Blog running at http://localhost:${server.port}`);
console.log(`database: ${process.env.DATABASE_PATH ?? "./data/app.db"}`);
