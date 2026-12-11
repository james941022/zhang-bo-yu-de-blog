import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const posts = sqliteTable("posts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  excerpt: text("excerpt").notNull().default(""),
  body: text("body").notNull().default(""),
  coverKey: text("cover_key").notNull().default(""),
  category: text("category").notNull().default("未分類"),
  tags: text("tags").notNull().default("[]"),
  pinned: integer("pinned").notNull().default(0),
  status: text("status", { enum: ["draft", "published"] }).notNull().default("published"),
  publishedDate: text("published_date").notNull(),
  updatedDate: text("updated_date").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const comments = sqliteTable("comments", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  postId: integer("post_id").notNull(),
  nickname: text("nickname").notNull(),
  content: text("content").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const siteStats = sqliteTable("site_stats", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  totalViews: integer("total_views").notNull().default(0),
  totalVisitors: integer("total_visitors").notNull().default(0),
});

export const contributions = sqliteTable("contributions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  payload: text("payload").notNull().default(""),
  total: integer("total").notNull().default(0),
  fetchedAt: integer("fetched_at").notNull().default(0),
});
