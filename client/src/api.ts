// Typed fetch client for the standalone blog API.
//
// The Muse Space version used `createActionClient` from `@hatch/space-sdk`.
// This standalone version talks plain JSON to the Bun server instead:
//   POST /api/<action>  with a JSON body of the action's arguments.
// The method names and response shapes are identical to the Space actions
// (listBlog, createPost, updatePost, deletePost, listComments, addComment,
// deleteComment, recordVisit, refreshContributions, seedBlog), so the React
// components that consume `api` did not need to change.

export interface Post {
  id: number;
  title: string;
  excerpt: string;
  body: string;
  coverKey: string;
  category: string;
  tags: string[];
  pinned: boolean;
  status: string;
  publishedDate: string;
  updatedDate: string;
  commentCount: number;
}

export interface BlogStats {
  postCount: number;
  tagCount: number;
  categoryCount: number;
  totalWords: number;
  totalViews: number;
  totalVisitors: number;
  lastUpdated: string | null;
}

export interface ContributionDay {
  date: string;
  level: number;
  count: number;
}

export interface Contributions {
  days: ContributionDay[];
  total: number;
  fetchedAt: number;
}

export interface BlogData {
  posts: Post[];
  stats: BlogStats;
  contributions: Contributions | null;
}

export interface Comment {
  id: number;
  postId: number;
  nickname: string;
  content: string;
  createdAt: string;
}

export interface PostInput {
  title: string;
  excerpt: string;
  body: string;
  coverKey: string;
  category: string;
  tags: string[];
  pinned: boolean;
  status: "draft" | "published";
  publishedDate: string;
}

export interface ActionResponses {
  listBlog: BlogData;
  createPost: { id: number };
  updatePost: { ok: true };
  deletePost: { ok: true };
  listComments: { comments: Comment[] };
  addComment: { id: number };
  deleteComment: { ok: true };
  recordVisit: { totalViews: number; totalVisitors: number };
  refreshContributions: { ok: boolean; total: number; error: string | null };
  seedBlog: { seeded: boolean; count: number };
}

export type ApiResponse<K extends keyof ActionResponses> = ActionResponses[K];

async function call<K extends keyof ActionResponses>(
  action: K,
  args: unknown,
): Promise<ActionResponses[K]> {
  const res = await fetch(`/api/${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  if (!res.ok) {
    let message = `請求 ${action} 失敗（${res.status}）`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      /* keep the default message */
    }
    throw new Error(message);
  }
  return (await res.json()) as ActionResponses[K];
}

export const api = {
  listBlog: (args: Record<string, never>) => call("listBlog", args),
  createPost: (args: PostInput) => call("createPost", args),
  updatePost: (args: PostInput & { id: number; updatedDate: string }) =>
    call("updatePost", args),
  deletePost: (args: { id: number }) => call("deletePost", args),
  listComments: (args: { postId: number }) => call("listComments", args),
  addComment: (args: { postId: number; nickname: string; content: string }) =>
    call("addComment", args),
  deleteComment: (args: { id: number }) => call("deleteComment", args),
  recordVisit: (args: { isNewVisitor: boolean }) => call("recordVisit", args),
  refreshContributions: (args: Record<string, never>) =>
    call("refreshContributions", args),
  seedBlog: (args: Record<string, never>) => call("seedBlog", args),
};
