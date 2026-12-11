// Blog business logic — a direct port of the Muse Space actions
// (server/src/actions.ts in the Space version), minus the space-sdk wrapper.
//
// Each function takes the Drizzle db explicitly and validates its input with
// zod, exactly like the original `defineAction` handlers did. `server.ts`
// maps them to POST /api/<action> endpoints with the same names and response
// shapes, so the React client calls them unchanged.

import { z } from "zod";
import { asc, desc, eq } from "drizzle-orm";
import type { Db } from "./db";
import * as schema from "./schema";
import { SEED_POSTS } from "./seed";

const postShape = z.object({
  id: z.number(),
  title: z.string(),
  excerpt: z.string(),
  body: z.string(),
  coverKey: z.string(),
  category: z.string(),
  tags: z.array(z.string()),
  pinned: z.boolean(),
  status: z.string(),
  publishedDate: z.string(),
  updatedDate: z.string(),
  commentCount: z.number(),
});

const dayShape = z.object({
  date: z.string(),
  level: z.number(),
  count: z.number(),
});

type Post = z.infer<typeof postShape>;

function parseTags(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((t): t is string => typeof t === "string") : [];
  } catch {
    return [];
  }
}

function countWords(body: string): number {
  const cleaned = body.replace(/[#>*`\-|\[\]()]/g, " ");
  const cjk = cleaned.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g)?.length ?? 0;
  const latin = cleaned.replace(/[\u4e00-\u9fff\u3400-\u4dbf]/g, " ").split(/\s+/).filter(Boolean).length;
  return cjk + latin;
}

async function loadPosts(db: Db): Promise<Post[]> {
  const rows = await db.select().from(schema.posts).orderBy(desc(schema.posts.id));
  const allComments = await db.select().from(schema.comments);
  const counts = new Map<number, number>();
  for (const c of allComments) counts.set(c.postId, (counts.get(c.postId) ?? 0) + 1);
  const mapped = rows.map((row) => ({
    id: row.id,
    title: row.title,
    excerpt: row.excerpt,
    body: row.body,
    coverKey: row.coverKey,
    category: row.category,
    tags: parseTags(row.tags),
    pinned: row.pinned === 1,
    status: row.status,
    publishedDate: row.publishedDate,
    updatedDate: row.updatedDate,
    commentCount: counts.get(row.id) ?? 0,
  }));
  // Pinned first, then newest published date, then newest row.
  mapped.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    if (a.publishedDate !== b.publishedDate) return a.publishedDate < b.publishedDate ? 1 : -1;
    return b.id - a.id;
  });
  return mapped;
}

async function loadStats(db: Db) {
  const [statsRow] = await db.select().from(schema.siteStats).limit(1);
  return {
    totalViews: statsRow?.totalViews ?? 0,
    totalVisitors: statsRow?.totalVisitors ?? 0,
  };
}

async function loadContributions(db: Db) {
  const [row] = await db.select().from(schema.contributions).limit(1);
  if (!row || !row.payload) return null;
  try {
    const days = z.array(dayShape).parse(JSON.parse(row.payload));
    return { days, total: row.total, fetchedAt: row.fetchedAt };
  } catch {
    return null;
  }
}

async function fetchContributions(db: Db): Promise<{ ok: boolean; total: number }> {
  const res = await fetch("https://github.com/users/james941022/contributions", {
    headers: { "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36" },
  });
  if (!res.ok) throw new Error(`GitHub contributions returned ${res.status}`);
  const html = await res.text();

  const tipById = new Map<string, string>();
  for (const m of html.matchAll(/<tool-tip[^>]*\bfor="([^"]+)"[^>]*>([^<]*)<\/tool-tip>/g)) {
    if (m[1] && m[2]) tipById.set(m[1], m[2].trim());
  }
  const days: z.infer<typeof dayShape>[] = [];
  for (const m of html.matchAll(/<td\b[^>]*class="ContributionCalendar-day"[^>]*>/g)) {
    const tag = m[0];
    const date = tag.match(/data-date="(\d{4}-\d{2}-\d{2})"/)?.[1];
    const level = tag.match(/data-level="(\d)"/)?.[1];
    const id = tag.match(/id="([^"]+)"/)?.[1];
    if (!date || level === undefined) continue;
    const tip = id ? (tipById.get(id) ?? "") : "";
    const countMatch = tip.match(/^(\d+)\s+contribution/);
    const count = countMatch?.[1] ? Number(countMatch[1]) : 0;
    days.push({ date, level: Number(level), count });
  }
  if (days.length < 100) throw new Error("GitHub contributions page did not contain a calendar");
  days.sort((a, b) => (a.date < b.date ? -1 : 1));
  const total = days.reduce((sum, d) => sum + d.count, 0);

  const payload = JSON.stringify(days);
  const now = Date.now();
  const [existing] = await db.select().from(schema.contributions).limit(1);
  if (existing) {
    await db.update(schema.contributions).set({ payload, total, fetchedAt: now }).where(eq(schema.contributions.id, existing.id));
  } else {
    await db.insert(schema.contributions).values({ payload, total, fetchedAt: now });
  }
  return { ok: true, total };
}

const postInput = z.object({
  title: z.string().trim().min(1).max(120),
  excerpt: z.string().trim().max(300).default(""),
  body: z.string().max(60000).default(""),
  coverKey: z.string().max(40).default(""),
  category: z.string().trim().min(1).max(40),
  tags: z.array(z.string().trim().min(1).max(30)).max(12).default([]),
  pinned: z.boolean().default(false),
  status: z.enum(["draft", "published"]).default("published"),
  publishedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const idInput = z.object({ id: z.number().int().positive() });

export async function listBlog(db: Db) {
  const posts = await loadPosts(db);
  const published = posts.filter((p) => p.status === "published");
  const tagSet = new Set<string>();
  const catSet = new Set<string>();
  let totalWords = 0;
  let lastUpdated: string | null = null;
  for (const p of published) {
    p.tags.forEach((t) => tagSet.add(t));
    catSet.add(p.category);
    totalWords += countWords(p.body);
    if (!lastUpdated || p.updatedDate > lastUpdated) lastUpdated = p.updatedDate;
  }
  const site = await loadStats(db);
  return {
    posts,
    stats: {
      postCount: published.length,
      tagCount: tagSet.size,
      categoryCount: catSet.size,
      totalWords,
      totalViews: site.totalViews,
      totalVisitors: site.totalVisitors,
      lastUpdated,
    },
    contributions: await loadContributions(db),
  };
}

export async function createPost(db: Db, args: unknown) {
  const input = postInput.parse(args);
  const [row] = await db
    .insert(schema.posts)
    .values({
      title: input.title,
      excerpt: input.excerpt,
      body: input.body,
      coverKey: input.coverKey,
      category: input.category,
      tags: JSON.stringify(input.tags),
      pinned: input.pinned ? 1 : 0,
      status: input.status,
      publishedDate: input.publishedDate,
      updatedDate: input.publishedDate,
    })
    .returning();
  if (!row) throw new Error("createPost: insert returned no rows");
  return { id: row.id };
}

export async function updatePost(db: Db, args: unknown) {
  const input = postInput
    .extend({
      id: z.number().int().positive(),
      updatedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    })
    .parse(args);
  await db
    .update(schema.posts)
    .set({
      title: input.title,
      excerpt: input.excerpt,
      body: input.body,
      coverKey: input.coverKey,
      category: input.category,
      tags: JSON.stringify(input.tags),
      pinned: input.pinned ? 1 : 0,
      status: input.status,
      publishedDate: input.publishedDate,
      updatedDate: input.updatedDate,
    })
    .where(eq(schema.posts.id, input.id));
  return { ok: true as const };
}

export async function deletePost(db: Db, args: unknown) {
  const { id } = idInput.parse(args);
  await db.delete(schema.comments).where(eq(schema.comments.postId, id));
  await db.delete(schema.posts).where(eq(schema.posts.id, id));
  return { ok: true as const };
}

export async function listComments(db: Db, args: unknown) {
  const { postId } = z.object({ postId: z.number().int().positive() }).parse(args);
  const rows = await db
    .select()
    .from(schema.comments)
    .where(eq(schema.comments.postId, postId))
    .orderBy(asc(schema.comments.id));
  return {
    comments: rows.map((r) => ({
      id: r.id,
      postId: r.postId,
      nickname: r.nickname,
      content: r.content,
      createdAt: r.createdAt.toISOString(),
    })),
  };
}

export async function addComment(db: Db, args: unknown) {
  const input = z
    .object({
      postId: z.number().int().positive(),
      nickname: z.string().trim().min(1).max(40),
      content: z.string().trim().min(1).max(1000),
    })
    .parse(args);
  const [post] = await db.select().from(schema.posts).where(eq(schema.posts.id, input.postId)).limit(1);
  if (!post) throw new Error("找不到這篇文章，無法留言。");
  const [row] = await db
    .insert(schema.comments)
    .values({ postId: input.postId, nickname: input.nickname, content: input.content })
    .returning();
  if (!row) throw new Error("addComment: insert returned no rows");
  return { id: row.id };
}

export async function deleteComment(db: Db, args: unknown) {
  const { id } = idInput.parse(args);
  await db.delete(schema.comments).where(eq(schema.comments.id, id));
  return { ok: true as const };
}

export async function recordVisit(db: Db, args: unknown) {
  const { isNewVisitor } = z.object({ isNewVisitor: z.boolean().default(false) }).parse(args);
  const [row] = await db.select().from(schema.siteStats).limit(1);
  if (!row) {
    const [created] = await db
      .insert(schema.siteStats)
      .values({ totalViews: 1, totalVisitors: isNewVisitor ? 1 : 0 })
      .returning();
    return { totalViews: created?.totalViews ?? 1, totalVisitors: created?.totalVisitors ?? 0 };
  }
  const totalViews = row.totalViews + 1;
  const totalVisitors = row.totalVisitors + (isNewVisitor ? 1 : 0);
  await db.update(schema.siteStats).set({ totalViews, totalVisitors }).where(eq(schema.siteStats.id, row.id));
  return { totalViews, totalVisitors };
}

export async function refreshContributions(db: Db) {
  try {
    const result = await fetchContributions(db);
    return { ok: true, total: result.total, error: null as string | null };
  } catch (error) {
    return { ok: false, total: 0, error: error instanceof Error ? error.message : "fetch failed" };
  }
}

export async function seedBlog(db: Db) {
  const existing = await db.select().from(schema.posts).limit(1);
  if (existing.length > 0) return { seeded: false, count: 0 };
  for (const post of SEED_POSTS) {
    await db.insert(schema.posts).values({
      title: post.title,
      excerpt: post.excerpt,
      body: post.body,
      coverKey: post.coverKey,
      category: post.category,
      tags: JSON.stringify(post.tags),
      pinned: post.pinned ? 1 : 0,
      status: "published",
      publishedDate: post.publishedDate,
      updatedDate: post.updatedDate,
    });
  }
  // Warm the GitHub contribution cache in the background; a failed scrape
  // must not block seeding.
  fetchContributions(db).catch(() => undefined);
  return { seeded: true, count: SEED_POSTS.length };
}
