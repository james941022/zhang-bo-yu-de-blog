import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";


import { api, type ApiResponse, type Post } from "./api";
import { Markdown } from "./markdown";
import { ContextMenu, FxLayer, MusicPlayer } from "./widgets";
import heroImg from "./assets/hero-skyline.webp";
import avatarImg from "./assets/avatar.webp";
import coverSorting from "./assets/cover-sorting.webp";
import coverCpe from "./assets/cover-cpe.webp";
import coverWeb from "./assets/cover-web.webp";
import coverPython from "./assets/cover-python.webp";
import coverDocker from "./assets/cover-docker.webp";
import coverDp from "./assets/cover-dp.webp";

// Form field attributes (name / required / length limits), matching the
// zod validation in server/src/blog.ts. The Space version generated these
// from the action schemas with the space-sdk actionFields macro.
const FIELDS = {
  addComment: {
    nickname: { name: "nickname", required: true, minLength: 1, maxLength: 40 },
    content: { name: "content", required: true, minLength: 1, maxLength: 1000 },
  },
  createPost: {
    title: { name: "title", required: true, minLength: 1, maxLength: 120 },
    excerpt: { name: "excerpt", maxLength: 300 },
    category: { name: "category", required: true, minLength: 1, maxLength: 40 },
  },
} as const;

type BlogData = ApiResponse<"listBlog">;
type View = { kind: "home" } | { kind: "article"; id: number } | { kind: "editor"; postId: number | null };

const COVERS: Record<string, string> = {
  sorting: coverSorting,
  cpe: coverCpe,
  web: coverWeb,
  python: coverPython,
  docker: coverDocker,
  dp: coverDp,
};

const GITHUB_URL = "https://github.com/james941022";

function todayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// --- Traditional -> Simplified conversion for UI chrome (article bodies stay as authored) ---
const S2T_PAIRS: [string, string][] = [
  ["體", "体"], ["臺", "台"], ["麼", "么"], ["這", "这"], ["裡", "里"], ["為", "为"], ["們", "们"], ["個", "个"],
  ["來", "来"], ["時", "时"], ["還", "还"], ["過", "过"], ["進", "进"], ["遠", "远"], ["運", "运"], ["連", "连"],
  ["達", "达"], ["選", "选"], ["邊", "边"], ["點", "点"], ["寫", "写"], ["學", "学"], ["實", "实"], ["將", "将"],
  ["應", "应"], ["開", "开"], ["關", "关"], ["門", "门"], ["問", "问"], ["間", "间"], ["閱", "阅"], ["頁", "页"],
  ["頂", "顶"], ["順", "顺"], ["須", "须"], ["題", "题"], ["類", "类"], ["風", "风"], ["飛", "飞"], ["馬", "马"],
  ["驗", "验"], ["籤", "签"], ["範", "范"], ["節", "节"], ["總", "总"], ["數", "数"], ["據", "据"], ["發", "发"],
  ["佈", "布"], ["與", "与"], ["長", "长"], ["簡", "简"], ["頭", "头"], ["員", "员"], ["專", "专"], ["郵", "邮"],
  ["號", "号"], ["際", "际"], ["愛", "爱"], ["國", "国"], ["術", "术"], ["記", "记"], ["錄", "录"], ["設", "设"],
  ["計", "计"], ["動", "动"], ["態", "态"], ["網", "网"], ["擊", "击"], ["顯", "显"], ["隱", "隐"], ["欄", "栏"],
  ["側", "侧"], ["尋", "寻"], ["篩", "筛"], ["結", "结"], ["訪", "访"], ["統", "统"], ["訊", "讯"], ["資", "资"],
  ["樂", "乐"], ["歡", "欢"], ["臨", "临"], ["習", "习"], ["筆", "笔"], ["讓", "让"], ["刪", "删"], ["輯", "辑"],
  ["編", "编"], ["輸", "输"], ["預", "预"], ["覽", "览"], ["儲", "储"], ["暱", "昵"], ["稱", "称"], ["內", "内"],
  ["區", "区"], ["載", "载"], ["貢", "贡"], ["獻", "献"], ["曆", "历"], ["熱", "热"], ["圖", "图"], ["淺", "浅"],
  ["調", "调"], ["訂", "订"], ["確", "确"], ["認", "认"], ["讀", "读"], ["麼", "么"], ["麼", "么"],
];
const S2T_MAP = new Map<string, string>();
for (const [trad, simp] of S2T_PAIRS) if (!S2T_MAP.has(trad)) S2T_MAP.set(trad, simp);

function toSimplified(text: string): string {
  return Array.from(text, (ch) => S2T_MAP.get(ch) ?? ch).join("");
}

// --- Typewriter ---
function useTypewriter(phrases: string[]): string {
  const [text, setText] = useState("");
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setText(phrases[0] ?? "");
      return;
    }
    let phrase = 0;
    let char = 0;
    let deleting = false;
    let timer = 0;
    const step = () => {
      const current = phrases[phrase] ?? "";
      if (!deleting) {
        char++;
        setText(current.slice(0, char));
        if (char === current.length) {
          deleting = true;
          timer = window.setTimeout(step, 2100);
          return;
        }
        timer = window.setTimeout(step, 95);
      } else {
        char--;
        setText(current.slice(0, char));
        if (char === 0) {
          deleting = false;
          phrase = (phrase + 1) % phrases.length;
          timer = window.setTimeout(step, 350);
          return;
        }
        timer = window.setTimeout(step, 42);
      }
    };
    timer = window.setTimeout(step, 300);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return text;
}

// --- Top loading progress bar (PJAX-style view switches) ---
function ProgressBar({ trigger }: { trigger: number }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (trigger === 0) return;
    setVisible(true);
    const t = window.setTimeout(() => setVisible(false), 880);
    return () => window.clearTimeout(t);
  }, [trigger]);
  if (!visible) return null;
  return (
    <div className="fixed inset-x-0 top-0 z-[100] h-[3px] overflow-hidden" aria-hidden="true">
      <div
        key={trigger}
        className="fx-progress-bar h-full w-full"
        style={{ background: "linear-gradient(90deg, var(--accent), var(--mint), var(--amber))" }}
      />
    </div>
  );
}

// --- GitHub contribution heatmap ---
const LEVEL_COLORS = ["#dbe7ef", "#9be9a8", "#40c463", "#30a14e", "#216e39"];
const LEVEL_COLORS_DARK = ["#22344a", "#0e4429", "#006d32", "#26a641", "#39d353"];

function Heatmap({ days, dark }: { days: { date: string; level: number; count: number }[]; dark: boolean }) {
  const weeks = useMemo(() => {
    if (!days.length) return [];
    const sorted = [...days].sort((a, b) => (a.date < b.date ? -1 : 1));
    const first = sorted[0]!;
    const start = new Date(`${first.date}T00:00:00`);
    start.setDate(start.getDate() - start.getDay());
    const byDate = new Map(sorted.map((d) => [d.date, d]));
    const cols: ({ date: string; level: number; count: number } | null)[][] = [];
    const cursor = new Date(start);
    const lastDate = sorted[sorted.length - 1]!.date;
    while (true) {
      const col: ({ date: string; level: number; count: number } | null)[] = [];
      for (let r = 0; r < 7; r++) {
        const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}-${String(cursor.getDate()).padStart(2, "0")}`;
        col.push(byDate.get(key) ?? null);
        cursor.setDate(cursor.getDate() + 1);
      }
      cols.push(col);
      const nextKey = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}-${String(cursor.getDate()).padStart(2, "0")}`;
      if (nextKey > lastDate && cursor.getDay() === 0) break;
      if (cols.length > 60) break;
    }
    return cols;
  }, [days]);
  const colors = dark ? LEVEL_COLORS_DARK : LEVEL_COLORS;
  return (
    <div className="overflow-x-auto pb-1" role="img" aria-label="GitHub 貢獻日曆熱力圖">
      <div className="flex gap-[3px]" style={{ minWidth: "max-content" }}>
        {weeks.map((col, ci) => (
          <div key={ci} className="flex flex-col gap-[3px]">
            {col.map((day, ri) => (
              <span
                key={ri}
                title={day ? `${day.date}：${day.count} 次貢獻` : undefined}
                className="block h-[9px] w-[9px] rounded-[2px]"
                style={{ background: day ? (colors[day.level] ?? colors[0]) : "transparent" }}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

// --- Footer live info: FPS + clock ---
function LiveFooterInfo({ stats }: { stats: BlogData["stats"] }) {
  const [fps, setFps] = useState(0);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let frames = 0;
    let raf = 0;
    let last = performance.now();
    const loop = (t: number) => {
      frames++;
      if (t - last >= 1000) {
        setFps(Math.round((frames * 1000) / (t - last)));
        frames = 0;
        last = t;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const clock = window.setInterval(() => setNow(new Date()), 1000);
    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(clock);
    };
  }, []);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    <p className="text-xs" style={{ color: "var(--dim)" }}>
      FPS {fps} · 現在時間 {now.getFullYear()}-{pad(now.getMonth() + 1)}-{pad(now.getDate())} {pad(now.getHours())}:{pad(now.getMinutes())}:{pad(now.getSeconds())}
      {stats.lastUpdated ? ` · 最後更新 ${stats.lastUpdated}` : ""}
    </p>
  );
}

function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section
      className={`rounded-[var(--radius)] border shadow-[0_10px_35px_rgba(73,177,245,0.10)] ${className}`}
      style={{ background: "var(--surface)", borderColor: "var(--border)", color: "var(--text)" }}
    >
      {children}
    </section>
  );
}

// --- Sidebar (profile, announcement, latest posts, tags, site info, GitHub calendar) ---
function Sidebar({
  data,
  dark,
  onOpenPost,
  onSelectTag,
  onSelectCategory,
}: {
  data: BlogData;
  dark: boolean;
  onOpenPost: (id: number) => void;
  onSelectTag: (tag: string) => void;
  onSelectCategory: (cat: string) => void;
}) {
  const queryClient = useQueryClient();
  const [contribError, setContribError] = useState("");
  const refreshContrib = useMutation({
    mutationFn: () => api.refreshContributions({}),
    onSuccess: (r) => {
      if (!r.ok) setContribError("GitHub 貢獻資料抓取失敗，顯示上次的紀錄");
      else setContribError("");
    },
    onError: () => setContribError("GitHub 貢獻資料抓取失敗，顯示上次的紀錄"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["blog"] }),
  });
  const published = data.posts.filter((p) => p.status === "published");
  const latest = [...published].sort((a, b) => (a.publishedDate < b.publishedDate ? 1 : -1)).slice(0, 4);
  const tagCounts = new Map<string, number>();
  for (const p of published) for (const t of p.tags) tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1);
  const tags = [...tagCounts.entries()].sort((a, b) => b[1] - a[1]);
  const stats = data.stats;

  return (
    <div className="flex flex-col gap-5">
      <Card className="overflow-hidden">
        <div className="px-5 pb-5 pt-6 text-center" style={{ background: "linear-gradient(160deg, #7ecbf7 0%, #bfe6fb 55%, #ffffff 130%)" }}>
          <img src={avatarImg} alt="張博喻的插畫頭像" className="mx-auto h-24 w-24 rounded-full border-4 border-white object-cover shadow-lg" loading="lazy" />
          <h2 className="font-display mt-3 text-2xl font-bold" style={{ color: "#2b3a4a" }}>張博喻</h2>
          <p className="mt-0.5 text-sm" style={{ color: "#4a6a85" }}>👨‍💻 Software Engineer 👨‍💻</p>
          <div className="mt-4 grid grid-cols-3">
            {[
              { label: "文章", value: stats.postCount },
              { label: "標籤", value: stats.tagCount },
              { label: "分類", value: stats.categoryCount },
            ].map((s) => (
              <button
                key={s.label}
                type="button"
                aria-label={`${s.label} ${s.value}`}
                onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                className="rounded-xl py-1 transition hover:bg-white/40"
              >
                <span className="block text-xs" style={{ color: "#4a6a85" }}>{s.label}</span>
                <span className="font-display block text-xl font-bold" style={{ color: "#2b3a4a" }}>{s.value}</span>
              </button>
            ))}
          </div>
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noreferrer"
            className="mt-4 flex items-center justify-center gap-2 rounded-full py-2.5 text-sm font-bold text-white shadow-md transition hover:opacity-90"
            style={{ background: "var(--mint)" }}
          >
            Travel to GitHub 🚗
          </a>
          <p className="mt-3 text-xs leading-5" style={{ color: "#4a6a85" }}>
            靜宜大學在學，喜歡把課堂上和解題時學到的東西，一篇一篇寫成筆記。
          </p>
        </div>
      </Card>

      <Card className="p-5">
        <h3 className="font-display flex items-center gap-2 text-base font-bold">📣 公告</h3>
        <p className="mt-2 text-sm leading-6" style={{ color: "var(--dim)" }}>
          歡迎來到我的技術部落格！這裡記錄演算法、CPE 解題和網頁開發的學習筆記，文章都可以用右上角的搜尋即時查找，喜歡的話歡迎在文章下方留言。
        </p>
      </Card>

      <Card className="p-5">
        <h3 className="font-display flex items-center gap-2 text-base font-bold">🗓️ GitHub 貢獻日曆</h3>
        {data.contributions ? (
          <>
            <div className="mt-3">
              <Heatmap days={data.contributions.days} dark={dark} />
            </div>
            <div className="mt-2 flex items-center justify-between">
              <p className="text-xs" style={{ color: "var(--dim)" }}>
                最近一年共 {data.contributions.total} 次貢獻 ·{" "}
                <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="underline underline-offset-2" style={{ color: "var(--accent-deep)" }}>
                  james941022
                </a>
              </p>
              <button
                type="button"
                onClick={() => refreshContrib.mutate()}
                disabled={refreshContrib.isPending}
                aria-label="重新整理 GitHub 貢獻日曆"
                className="rounded-lg px-2 py-1 text-xs font-medium disabled:opacity-50"
                style={{ background: "var(--surface-soft)", color: "var(--accent-deep)", minHeight: "1.75rem" }}
              >
                {refreshContrib.isPending ? "更新中…" : "↻ 更新"}
              </button>
            </div>
          </>
        ) : (
          <div className="mt-2">
            <p className="text-sm" style={{ color: "var(--dim)" }}>貢獻日曆尚未載入。</p>
            <button
              type="button"
              onClick={() => refreshContrib.mutate()}
              disabled={refreshContrib.isPending}
              className="mt-2 rounded-full px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
              style={{ background: "var(--accent)" }}
            >
              {refreshContrib.isPending ? "載入中…" : "載入 GitHub 貢獻"}
            </button>
          </div>
        )}
        {contribError && <p role="status" className="mt-2 text-xs" style={{ color: "var(--danger)" }}>{contribError}</p>}
      </Card>

      <Card className="p-5">
        <h3 className="font-display flex items-center gap-2 text-base font-bold">📰 最新文章</h3>
        <ul className="mt-3 flex flex-col gap-3">
          {latest.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => onOpenPost(p.id)} className="flex w-full items-center gap-3 rounded-xl text-left transition hover:bg-[var(--surface-soft)]" aria-label={`閱讀最新文章：${p.title}`}>
                {COVERS[p.coverKey] ? (
                  <img src={COVERS[p.coverKey]} alt="" loading="lazy" className="h-11 w-14 shrink-0 rounded-lg object-cover" />
                ) : (
                  <span className="flex h-11 w-14 shrink-0 items-center justify-center rounded-lg text-lg" style={{ background: "var(--surface-soft)" }} aria-hidden="true">📝</span>
                )}
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{p.title}</span>
                  <span className="block text-xs" style={{ color: "var(--dim)" }}>{p.publishedDate}</span>
                </span>
              </button>
            </li>
          ))}
          {latest.length === 0 && <li className="text-sm" style={{ color: "var(--dim)" }}>還沒有文章。</li>}
        </ul>
      </Card>

      <Card className="p-5">
        <h3 className="font-display flex items-center gap-2 text-base font-bold">🏷️ 標籤</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {tags.map(([tag, count]) => (
            <button
              key={tag}
              type="button"
              onClick={() => onSelectTag(tag)}
              aria-label={`用標籤 ${tag} 篩選文章，共 ${count} 篇`}
              className="rounded-full px-3 py-1.5 text-[13px] font-medium transition hover:opacity-80"
              style={{
                background: "var(--surface-soft)",
                color: "var(--accent-deep)",
                fontSize: `${Math.min(13 + count * 1.5, 19)}px`,
                minHeight: "1.9rem",
              }}
            >
              {tag}
              <span className="ml-1 text-[11px] opacity-70">{count}</span>
            </button>
          ))}
          {tags.length === 0 && <p className="text-sm" style={{ color: "var(--dim)" }}>尚無標籤。</p>}
        </div>
      </Card>

      <Card className="p-5">
        <h3 className="font-display flex items-center gap-2 text-base font-bold">📊 網站資訊</h3>
        <dl className="mt-3 flex flex-col gap-2 text-sm">
          {[
            ["文章數目", `${stats.postCount} 篇`],
            ["本站總字數", `${stats.totalWords.toLocaleString()} 字`],
            ["本站訪客數", `${stats.totalVisitors.toLocaleString()} 人`],
            ["本站總訪問量", `${stats.totalViews.toLocaleString()} 次`],
            ["最後更新時間", stats.lastUpdated ?? "—"],
          ].map(([k, v]) => (
            <div key={k} className="flex items-center justify-between">
              <dt style={{ color: "var(--dim)" }}>{k}</dt>
              <dd className="font-medium">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-4 flex flex-wrap gap-2">
          {[...new Set(published.map((p) => p.category))].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => onSelectCategory(cat)}
              aria-label={`用分類 ${cat} 篩選文章`}
              className="rounded-full px-3 py-1 text-xs font-medium"
              style={{ background: "var(--surface-soft)", color: "var(--dim)", minHeight: "1.75rem" }}
            >
              {cat}
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
}

// --- Comments (Twikoo style) ---
function CommentsSection({ postId, title }: { postId: number; title: string }) {
  const queryClient = useQueryClient();
  const comments = useQuery({ queryKey: ["comments", postId], queryFn: () => api.listComments({ postId }) });
  const [nickname, setNickname] = useState(() => window.localStorage.getItem("boyu-nickname") ?? "");
  const [content, setContent] = useState("");
  const [notice, setNotice] = useState("");
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["comments", postId] });
    queryClient.invalidateQueries({ queryKey: ["blog"] });
  };
  const add = useMutation({
    mutationFn: () => api.addComment({ postId, nickname: nickname.trim(), content: content.trim() }),
    onSuccess: () => {
      window.localStorage.setItem("boyu-nickname", nickname.trim());
      setContent("");
      setNotice("留言已送出，謝謝你的回饋！");
    },
    onError: () => setNotice("留言送出失敗，請稍後再試。"),
    onSettled: invalidate,
  });
  const del = useMutation({
    mutationFn: (id: number) => api.deleteComment({ id }),
    onError: () => setNotice("刪除留言失敗，請稍後再試。"),
    onSettled: invalidate,
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!nickname.trim()) {
      setNotice("請先填寫暱稱。");
      return;
    }
    if (!content.trim()) {
      setNotice("留言內容不能是空白的。");
      return;
    }
    add.mutate();
  };
  return (
    <section aria-label={`《${title}》的留言區`} className="mt-8">
      <h3 className="font-display text-xl font-bold">💬 留言區</h3>
      <form onSubmit={submit} className="mt-4 rounded-[var(--radius)] border p-4" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <label htmlFor={`nickname-${postId}`} className="text-sm font-medium">暱稱</label>
        <input
          id={`nickname-${postId}`}
          {...FIELDS.addComment.nickname}
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          placeholder="你的暱稱"
          className="mt-1 w-full rounded-xl border px-3 py-2 text-sm outline-none focus:ring-2"
          style={{ background: "var(--surface-soft)", borderColor: "var(--border)", color: "var(--text)" }}
        />
        <label htmlFor={`comment-${postId}`} className="mt-3 block text-sm font-medium">留言內容</label>
        <textarea
          id={`comment-${postId}`}
          {...FIELDS.addComment.content}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="寫下你的想法，支持簡單 Markdown（**粗體**、`程式碼`）…"
          rows={4}
          className="mt-1 w-full rounded-xl border px-3 py-2 text-sm outline-none focus:ring-2"
          style={{ background: "var(--surface-soft)", borderColor: "var(--border)", color: "var(--text)" }}
        />
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-xs" style={{ color: "var(--dim)" }}>留言會公開顯示在這篇文章下方。</span>
          <button type="submit" disabled={add.isPending} className="rounded-full px-5 py-2 text-sm font-bold text-white shadow disabled:opacity-50" style={{ background: "linear-gradient(135deg, var(--accent), var(--mint))" }}>
            {add.isPending ? "送出中…" : "送出留言"}
          </button>
        </div>
        {notice && <p role="status" className="mt-2 text-sm" style={{ color: "var(--accent-deep)" }}>{notice}</p>}
      </form>
      <ul className="mt-5 flex flex-col gap-3">
        {(comments.data?.comments ?? []).map((c) => (
          <li key={c.id} className="rounded-[var(--radius)] border p-4" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-bold">
                <span className="mr-2 inline-flex h-7 w-7 items-center justify-center rounded-full text-xs text-white" style={{ background: "var(--accent)" }} aria-hidden="true">
                  {c.nickname.slice(0, 1)}
                </span>
                {c.nickname}
              </p>
              <span className="flex items-center gap-2">
                <time className="text-xs" style={{ color: "var(--dim)" }}>{new Date(c.createdAt).toLocaleString("zh-TW")}</time>
                <button type="button" onClick={() => del.mutate(c.id)} aria-label={`刪除 ${c.nickname} 的留言`} className="rounded-lg px-2 text-xs" style={{ color: "var(--danger)", minHeight: "1.75rem" }}>
                  刪除
                </button>
              </span>
            </div>
            <div className="mt-2 text-sm">
              <Markdown source={c.content} />
            </div>
          </li>
        ))}
        {comments.isPending && <li className="text-sm" style={{ color: "var(--dim)" }}>留言載入中…</li>}
        {comments.data && comments.data.comments.length === 0 && (
          <li className="text-sm" style={{ color: "var(--dim)" }}>還沒有留言，來當第一個留言的人吧。</li>
        )}
      </ul>
    </section>
  );
}

// --- Article view ---
function ArticleView({ post, onBack, onEdit, onImageClick }: { post: Post; onBack: () => void; onEdit: () => void; onImageClick: (src: string) => void }) {
  const cover = COVERS[post.coverKey];
  return (
    <article className="fx-rise">
      <div className="mb-4 flex items-center justify-between gap-3">
        <button type="button" onClick={onBack} className="rounded-full px-4 py-2 text-sm font-medium shadow" style={{ background: "var(--surface)", color: "var(--accent-deep)" }} aria-label="回到文章列表">
          ← 回到列表
        </button>
        <button type="button" onClick={onEdit} className="rounded-full px-4 py-2 text-sm font-medium shadow" style={{ background: "var(--surface)", color: "var(--dim)" }} aria-label={`編輯文章：${post.title}`}>
          ✎ 編輯
        </button>
      </div>
      <Card className="overflow-hidden">
        {cover && (
          <button type="button" onClick={() => onImageClick(cover)} className="block w-full" aria-label={`放大檢視《${post.title}》的封面圖`}>
            <img src={cover} alt={`《${post.title}》封面圖`} className="max-h-80 w-full object-cover" loading="lazy" />
          </button>
        )}
        <div className="p-5 sm:p-8">
          <div className="flex flex-wrap items-center gap-2 text-xs" style={{ color: "var(--dim)" }}>
            {post.pinned && <span className="rounded-full px-2.5 py-1 font-bold text-white" style={{ background: "var(--amber)" }}>📌 置頂</span>}
            <span className="rounded-full px-2.5 py-1 font-medium" style={{ background: "var(--surface-soft)", color: "var(--accent-deep)" }}>{post.category}</span>
            <span>發表於 {post.publishedDate}</span>
            <span>·</span>
            <span>更新於 {post.updatedDate}</span>
            <span>·</span>
            <span>💬 {post.commentCount} 則留言</span>
          </div>
          <h1 className="font-display mt-3 text-3xl font-bold leading-snug">{post.title}</h1>
          <div className="mt-5">
            <Markdown source={post.body} onImageClick={onImageClick} />
          </div>
          <div className="mt-8 flex flex-wrap gap-2 border-t pt-4" style={{ borderColor: "var(--border)" }}>
            {post.tags.map((tag) => (
              <span key={tag} className="rounded-full px-3 py-1 text-[13px]" style={{ background: "var(--surface-soft)", color: "var(--accent-deep)" }}>
                # {tag}
              </span>
            ))}
          </div>
        </div>
      </Card>
      <CommentsSection postId={post.id} title={post.title} />
    </article>
  );
}

// --- Editor ---
interface EditorDraft {
  title: string;
  excerpt: string;
  body: string;
  coverKey: string;
  category: string;
  tags: string;
  pinned: boolean;
  status: "draft" | "published";
  publishedDate: string;
}

const EMPTY_DRAFT: EditorDraft = {
  title: "",
  excerpt: "",
  body: "",
  coverKey: "",
  category: "演算法",
  tags: "",
  pinned: false,
  status: "published",
  publishedDate: todayStr(),
};

function EditorView({ posts, initialPost, onBack, onSaved }: { posts: Post[]; initialPost: Post | null; onBack: () => void; onSaved: () => void }) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<EditorDraft>(() =>
    initialPost
      ? {
          title: initialPost.title,
          excerpt: initialPost.excerpt,
          body: initialPost.body,
          coverKey: initialPost.coverKey,
          category: initialPost.category,
          tags: initialPost.tags.join(", "),
          pinned: initialPost.pinned,
          status: initialPost.status === "draft" ? "draft" : "published",
          publishedDate: initialPost.publishedDate,
        }
      : EMPTY_DRAFT,
  );
  const [editingId, setEditingId] = useState<number | null>(initialPost?.id ?? null);
  const [notice, setNotice] = useState("");
  const [showPreview, setShowPreview] = useState(false);
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["blog"] });

  const buildPayload = () => ({
    title: draft.title.trim(),
    excerpt: draft.excerpt.trim(),
    body: draft.body,
    coverKey: draft.coverKey,
    category: draft.category.trim() || "未分類",
    tags: draft.tags.split(/[,，]/).map((t) => t.trim()).filter(Boolean).slice(0, 12),
    pinned: draft.pinned,
    status: draft.status,
    publishedDate: draft.publishedDate || todayStr(),
  });

  const create = useMutation({
    mutationFn: () => api.createPost(buildPayload()),
    onSuccess: () => {
      setNotice("文章已建立！");
      setDraft(EMPTY_DRAFT);
      setEditingId(null);
      onSaved();
    },
    onError: () => setNotice("建立失敗，請檢查欄位後再試。"),
    onSettled: invalidate,
  });
  const update = useMutation({
    mutationFn: async () => (editingId ? await api.updatePost({ id: editingId, updatedDate: todayStr(), ...buildPayload() }) : await api.createPost(buildPayload())),
    onSuccess: () => {
      setNotice("文章已更新！");
      onSaved();
    },
    onError: () => setNotice("更新失敗，請檢查欄位後再試。"),
    onSettled: invalidate,
  });
  const del = useMutation({
    mutationFn: (id: number) => api.deletePost({ id }),
    onSuccess: (_r, id) => {
      if (id === editingId) {
        setEditingId(null);
        setDraft(EMPTY_DRAFT);
      }
      setNotice("文章已刪除。");
    },
    onError: () => setNotice("刪除失敗，請稍後再試。"),
    onSettled: invalidate,
  });

  const loadPost = (p: Post) => {
    setEditingId(p.id);
    setDraft({
      title: p.title,
      excerpt: p.excerpt,
      body: p.body,
      coverKey: p.coverKey,
      category: p.category,
      tags: p.tags.join(", "),
      pinned: p.pinned,
      status: p.status === "draft" ? "draft" : "published",
      publishedDate: p.publishedDate,
    });
    setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.title.trim()) {
      setNotice("請先填寫文章標題。");
      return;
    }
    if (!draft.body.trim()) {
      setNotice("文章內容不能是空白的。");
      return;
    }
    if (editingId) update.mutate();
    else create.mutate();
  };

  const inputCls = "w-full rounded-xl border px-3 py-2 text-sm outline-none focus:ring-2";
  const inputStyle = { background: "var(--surface-soft)", borderColor: "var(--border)", color: "var(--text)" } as const;

  return (
    <div className="fx-rise">
      <div className="mb-4 flex items-center justify-between">
        <button type="button" onClick={onBack} className="rounded-full px-4 py-2 text-sm font-medium shadow" style={{ background: "var(--surface)", color: "var(--accent-deep)" }} aria-label="回到文章列表">
          ← 回到列表
        </button>
        <h2 className="font-display text-xl font-bold">✍️ 寫文章</h2>
      </div>

      <Card className="mb-5 p-4">
        <h3 className="text-sm font-bold" style={{ color: "var(--dim)" }}>全部文章（含草稿）</h3>
        <ul className="mt-2 flex flex-col divide-y" style={{ borderColor: "var(--border)" }}>
          {posts.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 py-2">
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">
                  {p.pinned ? "📌 " : ""}{p.title}
                  {p.status === "draft" && <span className="ml-2 rounded-full px-2 py-0.5 text-[11px]" style={{ background: "var(--amber)", color: "#5b3b00" }}>草稿</span>}
                </span>
                <span className="block text-xs" style={{ color: "var(--dim)" }}>{p.category} · {p.publishedDate}</span>
              </span>
              <span className="flex shrink-0 gap-1.5">
                <button type="button" onClick={() => loadPost(p)} aria-label={`編輯文章：${p.title}`} className="rounded-lg px-3 py-1.5 text-xs font-medium" style={{ background: "var(--surface-soft)", color: "var(--accent-deep)", minHeight: "2rem" }}>
                  編輯
                </button>
                <button type="button" onClick={() => del.mutate(p.id)} aria-label={`刪除文章：${p.title}`} className="rounded-lg px-3 py-1.5 text-xs font-medium" style={{ background: "var(--surface-soft)", color: "var(--danger)", minHeight: "2rem" }}>
                  刪除
                </button>
              </span>
            </li>
          ))}
          {posts.length === 0 && <li className="py-2 text-sm" style={{ color: "var(--dim)" }}>目前沒有任何文章。</li>}
        </ul>
      </Card>

      <Card className="p-5">
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div>
            <label htmlFor="post-title" className="text-sm font-medium">標題</label>
            <input id="post-title" {...FIELDS.createPost.title} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="文章標題" className={`${inputCls} mt-1`} style={inputStyle} />
          </div>
          <div>
            <label htmlFor="post-excerpt" className="text-sm font-medium">摘要（顯示在卡片上）</label>
            <input id="post-excerpt" {...FIELDS.createPost.excerpt} value={draft.excerpt} onChange={(e) => setDraft({ ...draft, excerpt: e.target.value })} placeholder="一句話介紹這篇文章" className={`${inputCls} mt-1`} style={inputStyle} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="post-category" className="text-sm font-medium">分類</label>
              <input id="post-category" {...FIELDS.createPost.category} value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} placeholder="例如：演算法" className={`${inputCls} mt-1`} style={inputStyle} list="category-list" />
              <datalist id="category-list">
                {["演算法", "CPE", "LeetCode", "Linux", "Python", "動態網頁設計"].map((c) => <option key={c} value={c} />)}
              </datalist>
            </div>
            <div>
              <label htmlFor="post-date" className="text-sm font-medium">發表日期</label>
              <input id="post-date" type="date" value={draft.publishedDate} onChange={(e) => setDraft({ ...draft, publishedDate: e.target.value })} className={`${inputCls} mt-1`} style={inputStyle} />
            </div>
          </div>
          <div>
            <label htmlFor="post-tags" className="text-sm font-medium">標籤（用逗號分隔）</label>
            <input id="post-tags" value={draft.tags} onChange={(e) => setDraft({ ...draft, tags: e.target.value })} placeholder="排序, 時間複雜度, Python" className={`${inputCls} mt-1`} style={inputStyle} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="post-cover" className="text-sm font-medium">封面圖</label>
              <select id="post-cover" value={draft.coverKey} onChange={(e) => setDraft({ ...draft, coverKey: e.target.value })} className={`${inputCls} mt-1`} style={inputStyle}>
                <option value="">無封面</option>
                <option value="sorting">排序演算法（書桌與長條圖）</option>
                <option value="cpe">CPE 解題（筆記與獎牌）</option>
                <option value="web">網頁設計（多裝置版面）</option>
                <option value="python">Python（蛇與筆電）</option>
                <option value="docker">Docker（鯨魚貨櫃）</option>
                <option value="dp">動態規劃（發光格子）</option>
              </select>
            </div>
            <div>
              <label htmlFor="post-status" className="text-sm font-medium">狀態</label>
              <select id="post-status" value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value === "draft" ? "draft" : "published" })} className={`${inputCls} mt-1`} style={inputStyle}>
                <option value="published">已發表</option>
                <option value="draft">草稿</option>
              </select>
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" checked={draft.pinned} onChange={(e) => setDraft({ ...draft, pinned: e.target.checked })} className="h-5 w-5 accent-[#00c4b6]" />
            置頂這篇文章（永遠排在列表最前面）
          </label>
          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="post-body" className="text-sm font-medium">內容（Markdown）</label>
              <button type="button" onClick={() => setShowPreview((v) => !v)} aria-label={showPreview ? "隱藏文章預覽" : "顯示文章預覽"} className="rounded-lg px-3 py-1 text-xs font-medium" style={{ background: "var(--surface-soft)", color: "var(--accent-deep)", minHeight: "1.9rem" }}>
                {showPreview ? "隱藏預覽" : "即時預覽"}
              </button>
            </div>
            <textarea id="post-body" value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} rows={14} placeholder={"## 小標題\n\n內文段落，支援 **粗體**、清單、表格，程式碼用 ```python 包起來…"} className={`${inputCls} font-code mt-1`} style={inputStyle} />
          </div>
          {showPreview && (
            <div className="rounded-2xl border p-4" style={{ borderColor: "var(--border)", background: "var(--bg-soft)" }}>
              <p className="mb-2 text-xs font-bold" style={{ color: "var(--dim)" }}>預覽</p>
              <Markdown source={draft.body || "（尚無內容）"} />
            </div>
          )}
          {notice && <p role="status" className="text-sm" style={{ color: "var(--accent-deep)" }}>{notice}</p>}
          <div className="flex gap-2">
            <button type="submit" disabled={create.isPending || update.isPending} className="rounded-full px-6 py-2.5 text-sm font-bold text-white shadow disabled:opacity-50" style={{ background: "linear-gradient(135deg, var(--accent), var(--mint))" }}>
              {editingId ? "儲存修改" : "發表文章"}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={() => { setEditingId(null); setDraft(EMPTY_DRAFT); setNotice(""); }}
                className="rounded-full px-5 py-2.5 text-sm font-medium"
                style={{ background: "var(--surface-soft)", color: "var(--dim)" }}
              >
                取消編輯，寫新文章
              </button>
            )}
          </div>
        </form>
      </Card>
    </div>
  );
}

// --- App ---
export function App() {
  const queryClient = useQueryClient();
  const blog = useQuery({ queryKey: ["blog"], queryFn: () => api.listBlog({}) });
  const [view, setView] = useState<View>({ kind: "home" });
  const [progressKey, setProgressKey] = useState(0);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const [tag, setTag] = useState<string | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const saved = window.localStorage.getItem("boyu-theme");
    if (saved === "dark" || saved === "light") return saved;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });
  const [fontScale, setFontScale] = useState<number>(() => {
    const saved = Number(window.localStorage.getItem("boyu-font-scale") ?? "1");
    return saved >= 0.85 && saved <= 1.25 ? saved : 1;
  });
  const [lang, setLang] = useState<"trad" | "simp">("trad");
  const [cursorOn, setCursorOn] = useState(true);
  const [fireworksOn, setFireworksOn] = useState(true);
  const [sidebarHidden, setSidebarHidden] = useState(false);
  const [beautifyOpen, setBeautifyOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [featuredIdx, setFeaturedIdx] = useState(0);
  const visitedRef = useRef(false);

  const dark = theme === "dark";
  const t = (s: string) => (lang === "simp" ? toSimplified(s) : s);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("boyu-theme", theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.style.setProperty("--blog-font-scale", String(fontScale));
    window.localStorage.setItem("boyu-font-scale", String(fontScale));
  }, [fontScale]);

  const recordVisit = useMutation({
    mutationFn: (isNew: boolean) => api.recordVisit({ isNewVisitor: isNew }),
    onError: () => {},
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["blog"] }),
  });
  const recordVisitRef = useRef(recordVisit.mutate);
  recordVisitRef.current = recordVisit.mutate;
  useEffect(() => {
    if (visitedRef.current) return;
    visitedRef.current = true;
    const isNew = !window.localStorage.getItem("boyu-visited");
    if (isNew) window.localStorage.setItem("boyu-visited", "1");
    recordVisitRef.current(isNew);
  }, []);

  const navigate = (v: View) => {
    setView(v);
    setProgressKey((k) => k + 1);
    window.scrollTo({ top: 0 });
  };
  const goHome = () => navigate({ kind: "home" });
  const openPost = (id: number) => navigate({ kind: "article", id });

  const data = blog.data;
  const published = useMemo(() => (data?.posts ?? []).filter((p) => p.status === "published"), [data]);
  const featured = useMemo(
    () => [...published].sort((a, b) => (a.updatedDate < b.updatedDate ? 1 : -1)).slice(0, 3),
    [published],
  );
  useEffect(() => {
    if (view.kind !== "home" || featured.length <= 1) return;
    const id = window.setInterval(() => setFeaturedIdx((i) => (i + 1) % featured.length), 5500);
    return () => window.clearInterval(id);
  }, [view.kind, featured.length]);

  const categories = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of published) map.set(p.category, (map.get(p.category) ?? 0) + 1);
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [published]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return published.filter((p) => {
      if (category && p.category !== category) return false;
      if (tag && !p.tags.includes(tag)) return false;
      if (!q) return true;
      const haystack = `${p.title} ${p.excerpt} ${p.body} ${p.category} ${p.tags.join(" ")}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [published, query, category, tag]);

  const isFiltering = Boolean(query.trim() || category || tag);
  const clearFilters = () => {
    setQuery("");
    setCategory(null);
    setTag(null);
  };

  const typedTitle = useTypewriter(["張博喻的 Blog", "演算法 × 程式解題 × 網頁開發", "把學到的東西，寫下來才算自己的"]);
  const currentPost = view.kind === "article" ? data?.posts.find((p) => p.id === view.id) : undefined;
  const editingPost = view.kind === "editor" && view.postId ? data?.posts.find((p) => p.id === view.postId) ?? null : null;
  const chatPost = published[0];

  return (
    <div className="min-h-screen" style={{ background: "var(--bg)", color: "var(--text)" }}>
      <ProgressBar trigger={progressKey} />
      <FxLayer cursorOn={cursorOn} fireworksOn={fireworksOn} />
      <ContextMenu
        onHome={goHome}
        onWrite={() => navigate({ kind: "editor", postId: null })}
        onToggleTheme={() => setTheme(dark ? "light" : "dark")}
        onToggleLang={() => setLang(lang === "trad" ? "simp" : "trad")}
        onSearchText={(text) => {
          setQuery(text);
          setCategory(null);
          setTag(null);
          if (view.kind !== "home") setView({ kind: "home" });
          setProgressKey((k) => k + 1);
        }}
        isDark={dark}
        isSimplified={lang === "simp"}
      />

      {/* Header */}
      <header className="sticky top-0 z-50 shadow-sm backdrop-blur-md" style={{ background: "color-mix(in srgb, var(--surface) 88%, transparent)" }}>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 pb-2 pt-safe">
          <button type="button" onClick={goHome} className="font-display mr-1 py-2 text-xl font-bold" style={{ color: "var(--accent-deep)" }} aria-label="張博喻的 Blog 首頁">
            張博喻的 Blog
          </button>
          <nav className="flex items-center gap-1" aria-label="主導覽">
            <button type="button" onClick={goHome} className="rounded-full px-3 py-2 text-sm font-medium hover:bg-[var(--surface-soft)]" aria-label="回到首頁">
              🏠 {t("首頁")}
            </button>
            <button type="button" onClick={() => navigate({ kind: "editor", postId: null })} className="rounded-full px-3 py-2 text-sm font-medium hover:bg-[var(--surface-soft)]" aria-label="寫新文章">
              ✎ {t("寫文章")}
            </button>
            <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="rounded-full px-3 py-2 text-sm font-medium hover:bg-[var(--surface-soft)]" aria-label="張博喻的 GitHub">
              GitHub
            </a>
          </nav>
          <div className="ml-auto flex items-center gap-1.5">
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (view.kind !== "home") setView({ kind: "home" });
              }}
              placeholder={t("搜尋文章、標籤、分類…")}
              aria-label="搜尋文章"
              className="w-36 rounded-full border px-3.5 py-2 text-sm outline-none focus:ring-2 sm:w-52"
              style={{ background: "var(--surface-soft)", borderColor: "var(--border)", color: "var(--text)" }}
            />
            <button
              type="button"
              onClick={() => setLang(lang === "trad" ? "simp" : "trad")}
              aria-label={lang === "trad" ? "切換為簡體中文" : "切換為繁體中文"}
              aria-pressed={lang === "simp"}
              className="rounded-full px-3 py-2 text-sm font-bold hover:bg-[var(--surface-soft)]"
              style={{ color: "var(--accent-deep)" }}
            >
              {lang === "trad" ? "繁" : "简"}
            </button>
            <button
              type="button"
              onClick={() => setBeautifyOpen((v) => !v)}
              aria-label="開啟美化設置主控台"
              aria-expanded={beautifyOpen}
              className="rounded-full px-3 py-2 text-base hover:bg-[var(--surface-soft)]"
            >
              ⚙️
            </button>
          </div>
        </div>
      </header>

      {/* Beautify console */}
      {beautifyOpen && (
        <div className="fixed right-3 top-16 z-[75] w-72 max-w-[calc(100vw-1.5rem)]" role="dialog" aria-label="美化設置主控台">
          <Card className="p-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">🎨 {t("美化設置")}</h3>
              <button type="button" onClick={() => setBeautifyOpen(false)} aria-label="關閉美化設置" className="rounded-lg px-2" style={{ color: "var(--dim)", minHeight: "1.9rem" }}>✕</button>
            </div>
            <div className="mt-3 flex flex-col gap-4 text-sm">
              <div>
                <p className="mb-1.5 font-medium">{t("外觀模式")}</p>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setTheme("light")} aria-pressed={!dark} aria-label="切換淺色模式" className="flex-1 rounded-full py-2 font-medium" style={{ background: !dark ? "var(--accent)" : "var(--surface-soft)", color: !dark ? "#fff" : "var(--dim)" }}>
                    ☀ {t("淺色")}
                  </button>
                  <button type="button" onClick={() => setTheme("dark")} aria-pressed={dark} aria-label="切換夜間模式" className="flex-1 rounded-full py-2 font-medium" style={{ background: dark ? "var(--accent)" : "var(--surface-soft)", color: dark ? "#fff" : "var(--dim)" }}>
                    ☾ {t("夜間")}
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="font-scale" className="mb-1.5 block font-medium">{t("字體大小")}（{Math.round(fontScale * 100)}%）</label>
                <input id="font-scale" type="range" min={0.85} max={1.25} step={0.05} value={fontScale} onChange={(e) => setFontScale(Number(e.target.value))} className="w-full accent-[#49b1f5]" aria-label="調整字體大小" />
              </div>
              <div>
                <p className="mb-1.5 font-medium">{t("介面語言")}</p>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setLang("trad")} aria-pressed={lang === "trad"} className="flex-1 rounded-full py-2 font-medium" style={{ background: lang === "trad" ? "var(--accent)" : "var(--surface-soft)", color: lang === "trad" ? "#fff" : "var(--dim)" }}>
                    繁體中文
                  </button>
                  <button type="button" onClick={() => setLang("simp")} aria-pressed={lang === "simp"} className="flex-1 rounded-full py-2 font-medium" style={{ background: lang === "simp" ? "var(--accent)" : "var(--surface-soft)", color: lang === "simp" ? "#fff" : "var(--dim)" }}>
                    简体中文
                  </button>
                </div>
                <p className="mt-1 text-xs" style={{ color: "var(--dim)" }}>繁簡切換套用到介面文字，文章內容維持原文。</p>
              </div>
              {[
                { label: "自訂滑鼠游標", value: cursorOn, set: setCursorOn, aria: "切換自訂滑鼠游標" },
                { label: "點擊煙火特效", value: fireworksOn, set: setFireworksOn, aria: "切換點擊煙火特效" },
                { label: "顯示側邊欄", value: !sidebarHidden, set: (v: boolean) => setSidebarHidden(!v), aria: "切換側邊欄顯示" },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between">
                  <span className="font-medium">{t(row.label)}</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={row.value}
                    aria-label={row.aria}
                    onClick={() => row.set(!row.value)}
                    className="relative h-7 w-12 rounded-full transition"
                    style={{ background: row.value ? "var(--mint)" : "var(--border)" }}
                  >
                    <span className="absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all" style={{ left: row.value ? "1.4rem" : "0.15rem" }} />
                  </button>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* Hero (home only) */}
      {view.kind === "home" && (
        <section className="relative overflow-hidden">
          <img src={heroImg} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(16,32,52,0.25) 0%, rgba(16,32,52,0.45) 78%, var(--bg) 100%)" }} />
          <div className="relative mx-auto max-w-6xl px-4 pb-20 pt-14 text-center text-white sm:pt-20">
            <h1 className="font-display text-4xl font-bold drop-shadow-lg sm:text-5xl" aria-label="張博喻的 Blog">
              <span aria-hidden="true">{typedTitle}</span>
              <span className="fx-caret ml-1 inline-block h-9 w-[3px] translate-y-1 bg-white/90 sm:h-11" aria-hidden="true" />
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-white/90 sm:text-base">
              Software Engineer 的技術部落格 — 演算法、CPE、LeetCode、Linux、Docker、Python 與動態網頁設計的學習筆記
            </p>
            {data && (
              <p className="mt-4 text-sm text-white/85">
                共 {data.stats.postCount} 篇文章 · {data.stats.totalWords.toLocaleString()} 字 · {data.stats.totalViews.toLocaleString()} 次瀏覽
              </p>
            )}
          </div>
        </section>
      )}

      {/* Main */}
      <main className={`mx-auto max-w-6xl px-4 ${view.kind === "home" ? "-mt-10" : "pt-6"} pb-16`}>
        {blog.isPending && (
          <Card className="p-10 text-center">
            <p className="text-sm" style={{ color: "var(--dim)" }}>部落格載入中…</p>
          </Card>
        )}
        {blog.isError && (
          <Card className="p-10 text-center">
            <p className="text-sm" style={{ color: "var(--danger)" }}>部落格載入失敗，請檢查網路後再試一次。</p>
            <button type="button" onClick={() => blog.refetch()} className="mt-3 rounded-full px-5 py-2 text-sm font-bold text-white" style={{ background: "var(--accent)" }}>
              重新載入
            </button>
          </Card>
        )}

        {data && view.kind === "article" && (
          currentPost ? (
            <div className={sidebarHidden ? "" : "grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]"}>
              <ArticleView post={currentPost} onBack={goHome} onEdit={() => navigate({ kind: "editor", postId: currentPost.id })} onImageClick={setLightbox} />
              {!sidebarHidden && (
                <aside className="hidden lg:block">
                  <Sidebar data={data} dark={dark} onOpenPost={openPost} onSelectTag={(tg) => { setTag(tg); goHome(); }} onSelectCategory={(c) => { setCategory(c); goHome(); }} />
                </aside>
              )}
            </div>
          ) : (
            <Card className="p-10 text-center">
              <p className="text-sm" style={{ color: "var(--dim)" }}>這篇文章不存在或已被刪除。</p>
              <button type="button" onClick={goHome} className="mt-3 rounded-full px-5 py-2 text-sm font-bold text-white" style={{ background: "var(--accent)" }}>
                回到列表
              </button>
            </Card>
          )
        )}

        {data && view.kind === "editor" && (
          <EditorView posts={data.posts} initialPost={editingPost} onBack={goHome} onSaved={() => queryClient.invalidateQueries({ queryKey: ["blog"] })} />
        )}

        {data && view.kind === "home" && (
          <div className={sidebarHidden ? "" : "grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]"}>
            <div className="flex min-w-0 flex-col gap-5">
              {/* Featured carousel */}
              {!isFiltering && featured.length > 0 && (
                <Card className="fx-rise overflow-hidden">
                  {(() => {
                    const post = featured[Math.min(featuredIdx, featured.length - 1)]!;
                    const cover = COVERS[post.coverKey];
                    return (
                      <div className="flex flex-col sm:flex-row">
                        {cover && (
                          <button type="button" onClick={() => openPost(post.id)} className="sm:w-2/5" aria-label={`閱讀精選文章：${post.title}`}>
                            <img src={cover} alt={`《${post.title}》封面圖`} className="h-44 w-full object-cover sm:h-full" loading="lazy" />
                          </button>
                        )}
                        <div className="flex flex-1 flex-col justify-center p-5">
                          <p className="text-xs" style={{ color: "var(--dim)" }}>✨ 精選文章 · 更新於 {post.updatedDate}</p>
                          <button type="button" onClick={() => openPost(post.id)} className="font-display mt-1.5 text-left text-xl font-bold leading-snug hover:underline" aria-label={`閱讀精選文章：${post.title}`}>
                            {post.title}
                          </button>
                          <p className="mt-1.5 line-clamp-2 text-sm leading-6" style={{ color: "var(--dim)" }}>{post.excerpt}</p>
                          <div className="mt-3 flex items-center gap-2">
                            {featured.map((f, i) => (
                              <button
                                key={f.id}
                                type="button"
                                onClick={() => setFeaturedIdx(i)}
                                aria-label={`切換到精選文章 ${i + 1}：${f.title}`}
                                aria-current={i === featuredIdx}
                                className="h-2.5 rounded-full transition-all"
                                style={{ width: i === featuredIdx ? "1.6rem" : "0.6rem", background: i === featuredIdx ? "var(--mint)" : "var(--border)", minHeight: "0.6rem" }}
                              />
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                </Card>
              )}

              {/* Category chips */}
              {!isFiltering && categories.length > 0 && (
                <Card className="fx-rise p-4">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {categories.slice(0, 6).map(([cat, count]) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        aria-label={`查看分類 ${cat} 的文章，共 ${count} 篇`}
                        className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition hover:opacity-80"
                        style={{ background: "var(--surface-soft)", color: "var(--text)" }}
                      >
                        <span className="truncate">{cat} ({count})</span>
                        <span aria-hidden="true" className="ml-2 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] text-white" style={{ background: "var(--text)" }}>➜</span>
                      </button>
                    ))}
                  </div>
                </Card>
              )}

              {/* Filter status */}
              {isFiltering && (
                <div className="fx-rise flex flex-wrap items-center gap-2">
                  <p className="text-sm" style={{ color: "var(--dim)" }}>
                    找到 {filtered.length} 篇文章
                    {query.trim() && <> · 關鍵字「{query.trim()}」</>}
                    {category && <> · 分類「{category}」</>}
                    {tag && <> · 標籤「{tag}」</>}
                  </p>
                  <button type="button" onClick={clearFilters} className="rounded-full px-3.5 py-1.5 text-sm font-medium text-white" style={{ background: "var(--accent)", minHeight: "2rem" }} aria-label="清除所有篩選">
                    清除篩選 ✕
                  </button>
                </div>
              )}

              {/* Post cards */}
              {filtered.map((post) => {
                const cover = COVERS[post.coverKey];
                return (
                  <article key={post.id} className="fx-rise">
                    <Card className="overflow-hidden transition hover:shadow-[0_16px_45px_rgba(73,177,245,0.18)]">
                      <div className="flex flex-col sm:flex-row">
                        {cover && (
                          <button type="button" onClick={() => openPost(post.id)} className="shrink-0 sm:w-60" aria-label={`閱讀文章：${post.title}`}>
                            <img src={cover} alt={`《${post.title}》封面圖`} className="h-44 w-full object-cover sm:h-full" loading="lazy" />
                          </button>
                        )}
                        <div className="min-w-0 flex-1 p-5">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs" style={{ color: "var(--dim)" }}>
                            {post.pinned && <span className="rounded-full px-2 py-0.5 font-bold text-white" style={{ background: "var(--amber)" }}>📌 置頂</span>}
                            <span>發表於 {post.publishedDate}</span>
                            <span>·</span>
                            <span>更新於 {post.updatedDate}</span>
                            <span>·</span>
                            <button type="button" onClick={() => setCategory(post.category)} className="font-medium underline-offset-2 hover:underline" style={{ color: "var(--accent-deep)", minHeight: "1.5rem" }} aria-label={`查看分類 ${post.category} 的文章`}>
                              {post.category}
                            </button>
                            <span>·</span>
                            <span>💬 {post.commentCount}</span>
                          </div>
                          <button type="button" onClick={() => openPost(post.id)} className="font-display mt-2 block text-left text-xl font-bold leading-snug hover:underline" aria-label={`閱讀文章：${post.title}`}>
                            {post.title}
                          </button>
                          <p className="mt-1.5 line-clamp-2 text-sm leading-6" style={{ color: "var(--dim)" }}>{post.excerpt}</p>
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {post.tags.map((tg) => (
                              <button
                                key={tg}
                                type="button"
                                onClick={() => setTag(tg)}
                                aria-label={`用標籤 ${tg} 篩選文章`}
                                className="rounded-full px-2.5 py-1 text-xs font-medium transition hover:opacity-80"
                                style={{ background: "var(--surface-soft)", color: "var(--accent-deep)", minHeight: "1.6rem" }}
                              >
                                # {tg}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </Card>
                  </article>
                );
              })}
              {filtered.length === 0 && (
                <Card className="p-10 text-center">
                  {published.length === 0 ? (
                    <>
                      <p className="text-sm" style={{ color: "var(--dim)" }}>還沒有發表任何文章。</p>
                      <button type="button" onClick={() => navigate({ kind: "editor", postId: null })} className="mt-3 rounded-full px-5 py-2 text-sm font-bold text-white" style={{ background: "var(--accent)" }}>
                        寫第一篇文章
                      </button>
                    </>
                  ) : (
                    <p className="text-sm" style={{ color: "var(--dim)" }}>沒有符合條件的文章，換個關鍵字試試看。</p>
                  )}
                </Card>
              )}

              {/* Sidebar on small screens / when not in grid */}
              <div className="lg:hidden">
                {!sidebarHidden && data && (
                  <Sidebar data={data} dark={dark} onOpenPost={openPost} onSelectTag={setTag} onSelectCategory={setCategory} />
                )}
              </div>
            </div>

            {!sidebarHidden && (
              <aside className="hidden lg:block">
                <Sidebar data={data} dark={dark} onOpenPost={openPost} onSelectTag={setTag} onSelectCategory={setCategory} />
              </aside>
            )}
          </div>
        )}

        {/* Footer */}
        {data && (
          <footer className="mt-12 border-t pt-6 text-center" style={{ borderColor: "var(--border)" }}>
            <p className="font-display text-base font-bold" style={{ color: "var(--accent-deep)" }}>張博喻的 Blog</p>
            <p className="mt-1 text-sm" style={{ color: "var(--dim)" }}>
              © 2026 張博喻 · 技術與程式學習筆記 ·{" "}
              <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="underline underline-offset-2" style={{ color: "var(--accent-deep)" }}>
                GitHub
              </a>
            </p>
            <div className="mt-2 flex justify-center">
              <LiveFooterInfo stats={data.stats} />
            </div>
          </footer>
        )}
      </main>

      {/* Right-bottom floating buttons */}
      <div className="fixed bottom-safe-offset-4 right-3 z-[70] flex flex-col gap-2 sm:right-4">
        <button
          type="button"
          onClick={() => setChatOpen((v) => !v)}
          aria-label={chatOpen ? "關閉留言聊天面板" : "開啟留言聊天面板"}
          aria-expanded={chatOpen}
          className="flex h-12 w-12 items-center justify-center rounded-full text-xl text-white shadow-xl transition hover:scale-105"
          style={{ background: "linear-gradient(135deg, var(--accent), var(--mint))" }}
        >
          💬
        </button>
        <button
          type="button"
          onClick={() => setSidebarHidden((v) => !v)}
          aria-label={sidebarHidden ? "顯示側邊欄" : "隱藏側邊欄"}
          aria-pressed={sidebarHidden}
          className="flex h-12 w-12 items-center justify-center rounded-full text-lg shadow-xl transition hover:scale-105"
          style={{ background: "var(--surface)", color: "var(--accent-deep)", border: "1px solid var(--border)" }}
        >
          {sidebarHidden ? "◧" : "◨"}
        </button>
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="回到頂部"
          className="flex h-12 w-12 items-center justify-center rounded-full text-lg text-white shadow-xl transition hover:scale-105"
          style={{ background: "var(--mint)" }}
        >
          ↑
        </button>
      </div>

      {/* Chat / guestbook panel */}
      {chatOpen && (
        <div className="fixed bottom-safe-offset-20 right-3 z-[72] max-h-[70vh] w-[21rem] max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-[var(--radius)] shadow-2xl sm:right-4" style={{ background: "var(--bg-soft)", border: "1px solid var(--border)" }} role="dialog" aria-label="留言聊天面板">
          <div className="p-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">💬 留言板</h3>
              <button type="button" onClick={() => setChatOpen(false)} aria-label="關閉留言聊天面板" className="rounded-lg px-2" style={{ color: "var(--dim)", minHeight: "1.9rem" }}>✕</button>
            </div>
            {chatPost ? (
              <>
                <p className="mt-1 text-xs" style={{ color: "var(--dim)" }}>正在為最新文章《{chatPost.title}》留言，也可以點進文章看完整討論。</p>
                <CommentsSection postId={chatPost.id} title={chatPost.title} />
              </>
            ) : (
              <p className="mt-2 text-sm" style={{ color: "var(--dim)" }}>目前還沒有文章可以留言。</p>
            )}
          </div>
        </div>
      )}

      <MusicPlayer />

      {/* Lightbox */}
      {lightbox && (
        <div className="fixed inset-0 z-[96] flex items-center justify-center bg-black/85 p-4" role="dialog" aria-label="圖片放大檢視" onClick={() => setLightbox(null)}>
          <img src={lightbox} alt="放大檢視的圖片" className="max-h-[85vh] max-w-full rounded-2xl object-contain shadow-2xl" />
          <button type="button" onClick={() => setLightbox(null)} aria-label="關閉圖片檢視" className="absolute right-4 top-safe-offset-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-xl text-white">
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
