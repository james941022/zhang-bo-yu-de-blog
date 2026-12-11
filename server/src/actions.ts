import {
defineAction,
z,
type ActionsModule,
type Ctx,
} from "@hatch/space-sdk";
import { asc, desc, eq } from "drizzle-orm";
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

const commentShape = z.object({
  id: z.number(),
  postId: z.number(),
  nickname: z.string(),
  content: z.string(),
  createdAt: z.string(),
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

async function loadPosts(ctx: Ctx): Promise<Post[]> {
  const db = ctx.db<typeof schema>();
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

async function loadStats(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const [statsRow] = await db.select().from(schema.siteStats).limit(1);
  return {
    totalViews: statsRow?.totalViews ?? 0,
    totalVisitors: statsRow?.totalVisitors ?? 0,
  };
}

async function loadContributions(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const [row] = await db.select().from(schema.contributions).limit(1);
  if (!row || !row.payload) return null;
  try {
    const days = z.array(dayShape).parse(JSON.parse(row.payload));
    return { days, total: row.total, fetchedAt: row.fetchedAt };
  } catch {
    return null;
  }
}

async function fetchContributions(ctx: Ctx): Promise<{ ok: boolean; total: number }> {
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

  const db = ctx.db<typeof schema>();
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

const postInput = {
  title: z.string().trim().min(1).max(120),
  excerpt: z.string().trim().max(300).default(""),
  body: z.string().max(60000).default(""),
  coverKey: z.string().max(40).default(""),
  category: z.string().trim().min(1).max(40),
  tags: z.array(z.string().trim().min(1).max(30)).max(12).default([]),
  pinned: z.boolean().default(false),
  status: z.enum(["draft", "published"]).default("published"),
  publishedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
};

export const Actions = {
  listBlog: defineAction({
    description: "Returns every post (pinned first, then newest), blog statistics, site view counters, and the cached GitHub contribution calendar.",
    request: z.object({}),
    response: z.object({
      posts: z.array(postShape),
      stats: z.object({
        postCount: z.number(),
        tagCount: z.number(),
        categoryCount: z.number(),
        totalWords: z.number(),
        totalViews: z.number(),
        totalVisitors: z.number(),
        lastUpdated: z.string().nullable(),
      }),
      contributions: z
        .object({ days: z.array(dayShape), total: z.number(), fetchedAt: z.number() })
        .nullable(),
    }),
    async handler(ctx) {
      const posts = await loadPosts(ctx);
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
      const site = await loadStats(ctx);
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
        contributions: await loadContributions(ctx),
      };
    },
  }),

  createPost: defineAction({
    description: "Creates a new blog post written in Markdown, with category, tags, cover and pinned flag.",
    request: z.object(postInput),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [row] = await db
        .insert(schema.posts)
        .values({
          title: args.title,
          excerpt: args.excerpt,
          body: args.body,
          coverKey: args.coverKey,
          category: args.category,
          tags: JSON.stringify(args.tags),
          pinned: args.pinned ? 1 : 0,
          status: args.status,
          publishedDate: args.publishedDate,
          updatedDate: args.publishedDate,
        })
        .returning();
      if (!row) throw new Error("createPost: insert returned no rows");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  updatePost: defineAction({
    description: "Updates an existing blog post, refreshing its updated date to the date supplied by the editor.",
    request: z.object({ id: z.number().int().positive(), updatedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), ...postInput }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.posts)
        .set({
          title: args.title,
          excerpt: args.excerpt,
          body: args.body,
          coverKey: args.coverKey,
          category: args.category,
          tags: JSON.stringify(args.tags),
          pinned: args.pinned ? 1 : 0,
          status: args.status,
          publishedDate: args.publishedDate,
          updatedDate: args.updatedDate,
        })
        .where(eq(schema.posts.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deletePost: defineAction({
    description: "Deletes a blog post and all of its comments.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db.batch([
        db.delete(schema.comments).where(eq(schema.comments.postId, args.id)),
        db.delete(schema.posts).where(eq(schema.posts.id, args.id)),
      ]);
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  listComments: defineAction({
    description: "Lists the comments on one post, oldest first.",
    request: z.object({ postId: z.number().int().positive() }),
    response: z.object({ comments: z.array(commentShape) }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.comments)
        .where(eq(schema.comments.postId, args.postId))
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
    },
  }),

  addComment: defineAction({
    description: "Adds a visitor comment to a blog post, Twikoo-style, stored in this blog's own database.",
    request: z.object({
      postId: z.number().int().positive(),
      nickname: z.string().trim().min(1).max(40),
      content: z.string().trim().min(1).max(1000),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [post] = await db.select().from(schema.posts).where(eq(schema.posts.id, args.postId)).limit(1);
      if (!post) throw new Error("找不到這篇文章，無法留言。");
      const [row] = await db
        .insert(schema.comments)
        .values({ postId: args.postId, nickname: args.nickname, content: args.content })
        .returning();
      if (!row) throw new Error("addComment: insert returned no rows");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  deleteComment: defineAction({
    description: "Deletes one comment by id.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.comments).where(eq(schema.comments.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  recordVisit: defineAction({
    description: "Records one page view, and one new visitor when the caller says this browser has not visited before.",
    request: z.object({ isNewVisitor: z.boolean().default(false) }),
    response: z.object({ totalViews: z.number(), totalVisitors: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [row] = await db.select().from(schema.siteStats).limit(1);
      if (!row) {
        const [created] = await db
          .insert(schema.siteStats)
          .values({ totalViews: 1, totalVisitors: args.isNewVisitor ? 1 : 0 })
          .returning();
        return { totalViews: created?.totalViews ?? 1, totalVisitors: created?.totalVisitors ?? 0 };
      }
      const totalViews = row.totalViews + 1;
      const totalVisitors = row.totalVisitors + (args.isNewVisitor ? 1 : 0);
      await db.update(schema.siteStats).set({ totalViews, totalVisitors }).where(eq(schema.siteStats.id, row.id));
      return { totalViews, totalVisitors };
    },
  }),

  refreshContributions: defineAction({
    description: "Fetches james941022's real GitHub contribution calendar for the last year and caches it for the sidebar heatmap.",
    request: z.object({}),
    response: z.object({ ok: z.boolean(), total: z.number(), error: z.string().nullable() }),
    async handler(ctx) {
      try {
        const result = await fetchContributions(ctx);
        ctx.invalidateQueries();
        return { ok: true, total: result.total, error: null };
      } catch (error) {
        return { ok: false, total: 0, error: error instanceof Error ? error.message : "fetch failed" };
      }
    },
  }),

  seedBlog: defineAction({
    description: "Seeds the owner's requested starter articles exactly once, only when the posts table is completely empty; also warms the GitHub contribution cache.",
    request: z.object({}),
    response: z.object({ seeded: z.boolean(), count: z.number() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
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
      await fetchContributions(ctx).catch(() => undefined);
      ctx.invalidateQueries();
      return { seeded: true, count: SEED_POSTS.length };
    },
  }),
} satisfies ActionsModule;
