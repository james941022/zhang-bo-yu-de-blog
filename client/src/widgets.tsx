import { useEffect, useRef, useState } from "react";

// ---------- Click fireworks + custom cursor ----------

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

const FIREWORK_COLORS = ["#49b1f5", "#00c4b6", "#ffb84d", "#ff8fab", "#a78bfa", "#7ee0ff"];

export function FxLayer({ cursorOn, fireworksOn }: { cursorOn: boolean; fireworksOn: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cursorRef = useRef<HTMLDivElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const rafRef = useRef<number>(0);
  const fireworksRef = useRef(fireworksOn);
  fireworksRef.current = fireworksOn;

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = window.matchMedia("(pointer: fine)").matches;
    if (reduced) return;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particlesRef.current = particlesRef.current.filter((p) => p.life < p.maxLife);
      for (const p of particlesRef.current) {
        p.life++;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.06;
        p.vx *= 0.985;
        p.vy *= 0.99;
        const alpha = 1 - p.life / p.maxLife;
        ctx.globalAlpha = Math.max(alpha, 0);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * alpha + 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (particlesRef.current.length > 0) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };

    const burst = (x: number, y: number) => {
      const count = 22;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const speed = 1.6 + Math.random() * 3.4;
        particlesRef.current.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.6,
          life: 0,
          maxLife: 34 + Math.random() * 22,
          color: FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)] ?? "#49b1f5",
          size: 1.6 + Math.random() * 2.2,
        });
      }
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(tick);
    };

    const onDown = (e: PointerEvent) => {
      if (fireworksRef.current) burst(e.clientX, e.clientY);
      cursorRef.current?.classList.add("fx-down");
    };
    const onUp = () => cursorRef.current?.classList.remove("fx-down");
    const onMove = (e: PointerEvent) => {
      const cursor = cursorRef.current;
      if (cursor && fine) {
        cursor.style.left = `${e.clientX}px`;
        cursor.style.top = `${e.clientY}px`;
        cursor.style.opacity = "1";
      }
    };
    const onOver = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const interactive = target?.closest("a,button,[role='button'],input,textarea,select,label,summary");
      cursorRef.current?.classList.toggle("fx-hover", Boolean(interactive));
    };

    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("mouseover", onOver);
    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("mouseover", onOver);
      cancelAnimationFrame(rafRef.current);
    };
  }, []);

  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.documentElement.classList.toggle("fx-cursor-on", cursorOn && fine && !reduced);
    if (!cursorOn && cursorRef.current) cursorRef.current.style.opacity = "0";
  }, [cursorOn]);

  return (
    <>
      <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[80]" />
      <div ref={cursorRef} id="fx-cursor" aria-hidden="true" style={{ display: cursorOn ? undefined : "none" }} />
    </>
  );
}

// ---------- Custom right-click menu ----------

export interface ContextMenuActions {
  onHome: () => void;
  onWrite: () => void;
  onToggleTheme: () => void;
  onToggleLang: () => void;
  onSearchText: (text: string) => void;
  isDark: boolean;
  isSimplified: boolean;
}

export function ContextMenu(actions: ContextMenuActions) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [note, setNote] = useState("");

  useEffect(() => {
    const open = (e: MouseEvent) => {
      e.preventDefault();
      setNote("");
      const width = 224;
      const height = 330;
      setPos({
        x: Math.max(8, Math.min(e.clientX, window.innerWidth - width - 8)),
        y: Math.max(8, Math.min(e.clientY, window.innerHeight - height - 8)),
      });
    };
    const close = () => setPos(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPos(null);
    };
    window.addEventListener("contextmenu", open);
    window.addEventListener("click", close);
    window.addEventListener("scroll", close, true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("contextmenu", open);
      window.removeEventListener("click", close);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  if (!pos) return null;

  const itemClass =
    "flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition hover:bg-[var(--surface-soft)] disabled:opacity-40";

  const copySelection = async () => {
    const text = window.getSelection()?.toString() ?? "";
    if (text) {
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        /* selection copy is best-effort */
      }
    }
    setPos(null);
  };

  const pasteToSearch = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) {
        actions.onSearchText(text.trim());
        setPos(null);
      } else {
        setNote("剪貼簿是空的");
      }
    } catch {
      setNote("瀏覽器未允許讀取剪貼簿");
    }
  };

  return (
    <div
      role="menu"
      aria-label="自訂右鍵選單"
      className="fx-rise fixed z-[95] w-56 rounded-2xl border p-1.5 shadow-2xl"
      style={{ left: pos.x, top: pos.y, background: "var(--surface)", borderColor: "var(--border)", color: "var(--text)" }}
      onClick={(e) => e.stopPropagation()}
    >
      <button type="button" role="menuitem" className={itemClass} onClick={copySelection}>
        複製選取文字 <span aria-hidden="true">⧉</span>
      </button>
      <button type="button" role="menuitem" className={itemClass} onClick={pasteToSearch}>
        貼上並搜尋 <span aria-hidden="true">⌕</span>
      </button>
      <div className="my-1 border-t" style={{ borderColor: "var(--border)" }} />
      <button type="button" role="menuitem" className={itemClass} onClick={() => { actions.onHome(); setPos(null); }}>
        回到首頁 <span aria-hidden="true">⌂</span>
      </button>
      <button type="button" role="menuitem" className={itemClass} onClick={() => { actions.onWrite(); setPos(null); }}>
        寫新文章 <span aria-hidden="true">✎</span>
      </button>
      <button type="button" role="menuitem" className={itemClass} onClick={() => { actions.onToggleTheme(); setPos(null); }}>
        {actions.isDark ? "切換淺色模式" : "切換夜間模式"} <span aria-hidden="true">{actions.isDark ? "☀" : "☾"}</span>
      </button>
      <button type="button" role="menuitem" className={itemClass} onClick={() => { actions.onToggleLang(); setPos(null); }}>
        {actions.isSimplified ? "切換為繁體中文" : "切换为简体中文"} <span aria-hidden="true">文</span>
      </button>
      {note && <p role="status" className="px-3 py-1.5 text-xs" style={{ color: "var(--danger)" }}>{note}</p>}
    </div>
  );
}

// ---------- Music player (APlayer style) ----------

const TRACKS = [
  { title: "SoundHelix Song 1", artist: "T. Schürger", src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3" },
  { title: "SoundHelix Song 2", artist: "T. Schürger", src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3" },
  { title: "SoundHelix Song 3", artist: "T. Schürger", src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3" },
];

function fmtTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function MusicPlayer() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [trackIdx, setTrackIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [collapsed, setCollapsed] = useState(() => window.innerWidth < 640);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState("");
  const track = TRACKS[trackIdx] ?? TRACKS[0]!;

  const playTrack = (idx: number) => {
    setTrackIdx(idx);
    setError("");
    setProgress(0);
    window.setTimeout(() => {
      audioRef.current?.play().then(() => setPlaying(true)).catch(() => setError("播放被瀏覽器阻擋，請再按一次播放"));
    }, 60);
  };

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      setError("");
      audio.play().then(() => setPlaying(true)).catch(() => setError("播放被瀏覽器阻擋，請再按一次播放"));
    }
  };

  return (
    <div
      className="fixed bottom-safe-offset-4 left-3 z-[70] sm:left-4"
      style={{ maxWidth: "calc(100vw - 6rem)" }}
    >
      <audio
        ref={audioRef}
        src={track.src}
        preload="metadata"
        onTimeUpdate={(e) => setProgress(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onEnded={() => playTrack((trackIdx + 1) % TRACKS.length)}
        onError={() => { setPlaying(false); setError("音樂載入失敗，請檢查網路後重試"); }}
      />
      {collapsed ? (
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          aria-label="展開音樂播放器"
          className="flex h-12 w-12 items-center justify-center rounded-full text-xl text-white shadow-xl"
          style={{ background: "linear-gradient(135deg, var(--accent), var(--mint))" }}
        >
          ♪
        </button>
      ) : (
        <div
          className="w-72 rounded-2xl border p-3 shadow-2xl backdrop-blur-md"
          style={{ background: "color-mix(in srgb, var(--surface) 92%, transparent)", borderColor: "var(--border)", color: "var(--text)" }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{track.title}</p>
              <p className="truncate text-xs" style={{ color: "var(--dim)" }}>{track.artist}</p>
            </div>
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="收合音樂播放器"
              className="rounded-lg px-2 text-base leading-none"
              style={{ color: "var(--dim)", minHeight: "1.75rem" }}
            >
              —
            </button>
          </div>
          <div className="mt-2 flex items-center gap-2 text-[11px]" style={{ color: "var(--dim)" }}>
            <span>{fmtTime(progress)}</span>
            <input
              type="range"
              aria-label="音樂播放進度"
              min={0}
              max={Math.max(duration, 0)}
              step={0.1}
              value={Math.min(progress, duration || 0)}
              onChange={(e) => {
                const v = Number(e.target.value);
                setProgress(v);
                if (audioRef.current) audioRef.current.currentTime = v;
              }}
              className="h-1 flex-1 accent-[#00c4b6]"
              style={{ minHeight: "1.25rem" }}
            />
            <span>{fmtTime(duration)}</span>
          </div>
          <div className="mt-1.5 flex items-center justify-center gap-1.5">
            <button type="button" aria-label="上一首" onClick={() => playTrack((trackIdx + TRACKS.length - 1) % TRACKS.length)} className="rounded-full px-3 py-1.5 text-sm hover:bg-[var(--surface-soft)]">
              ⏮
            </button>
            <button
              type="button"
              aria-label={playing ? "暫停音樂" : "播放音樂"}
              onClick={toggle}
              className="flex h-10 w-10 items-center justify-center rounded-full text-base text-white shadow"
              style={{ background: "linear-gradient(135deg, var(--accent), var(--mint))" }}
            >
              {playing ? "⏸" : "▶"}
            </button>
            <button type="button" aria-label="下一首" onClick={() => playTrack((trackIdx + 1) % TRACKS.length)} className="rounded-full px-3 py-1.5 text-sm hover:bg-[var(--surface-soft)]">
              ⏭
            </button>
          </div>
          <div className="mt-1 flex justify-center gap-1" role="list" aria-label="播放清單">
            {TRACKS.map((t, i) => (
              <button
                key={t.src}
                type="button"
                role="listitem"
                aria-label={`播放 ${t.title}`}
                aria-current={i === trackIdx}
                onClick={() => playTrack(i)}
                className="rounded-full px-2 py-1 text-[11px]"
                style={{
                  minHeight: "1.5rem",
                  background: i === trackIdx ? "var(--mint)" : "var(--surface-soft)",
                  color: i === trackIdx ? "#fff" : "var(--dim)",
                }}
              >
                {i + 1}
              </button>
            ))}
          </div>
          {error && <p role="status" className="mt-1.5 text-center text-[11px]" style={{ color: "var(--danger)" }}>{error}</p>}
        </div>
      )}
    </div>
  );
}
