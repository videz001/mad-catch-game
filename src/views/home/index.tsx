// Next, React
import { FC, useState } from 'react';
import pkg from '../../../package.json';
import React from 'react';

// ❌ DO NOT EDIT ANYTHING ABOVE THIS LINE

export const HomeView: FC = () => {
  return (
    <div className="flex min-h-screen flex-col bg-black text-white">
      {/* HEADER – fake Scrolly feed tabs */}
      <header className="flex items-center justify-center border-b border-white/10 py-3">
        <div className="flex items-center gap-2 rounded-full bg-white/5 px-2 py-1 text-[11px]">
          <button className="rounded-full bg-slate-900 px-3 py-1 font-semibold text-white">
            Feed
          </button>
          <button className="rounded-full px-3 py-1 text-slate-400">
            Casino
          </button>
          <button className="rounded-full px-3 py-1 text-slate-400">
            Kids
          </button>
        </div>
      </header>

      {/* MAIN – central game area (phone frame) */}
      <main className="flex flex-1 items-center justify-center px-4 py-3">
        <div className="relative aspect-[9/16] w-full max-w-sm overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900 shadow-[0_0_40px_rgba(56,189,248,0.35)]">
          {/* Fake “feed card” top bar inside the phone */}
          <div className="flex items-center justify-between px-3 py-2 text-[10px] text-slate-400">
            <span className="rounded-full bg-white/5 px-2 py-1 text-[9px] uppercase tracking-wide">
              Scrolly Game
            </span>
            <span className="text-[9px] opacity-70">#NoCodeJam</span>
          </div>

          {/* The game lives INSIDE this phone frame */}
          <div className="flex h-[calc(100%-26px)] flex-col items-center justify-start px-3 pb-3 pt-1">
            <GameSandbox />
          </div>
        </div>
      </main>

      {/* FOOTER – tiny version text */}
      <footer className="flex h-5 items-center justify-center border-t border-white/10 px-2 text-[9px] text-slate-500">
        <span>Scrolly · v{pkg.version}</span>
      </footer>
    </div>
  );
};

// ✅ THIS IS THE ONLY PART YOU EDIT FOR THE JAM
// Replace this entire GameSandbox component with the one AI generates.
// Keep the name `GameSandbox` and the `FC` type.

const GameSandbox: FC = () => {
  // No imports allowed — use React via global namespace.
  const [status, setStatus] = React.useState<"ready" | "playing" | "over">("ready");
  const [score, setScore] = React.useState(0);
  const [misses, setMisses] = React.useState(0); // lives used (0..5)

  // Character position in % (0..100)
  const [playerX, setPlayerX] = React.useState(50);

  // Falling item (flask or bomb)
  const [item, setItem] = React.useState<{ id: number; x: number; y: number; kind: "flask" | "bomb" } | null>(null);

  // Difficulty
  const [speed, setSpeed] = React.useState(0.55); // % per tick
  const [tickMs, setTickMs] = React.useState(18); // interval ms

  // Visual feedback
  const [toast, setToast] = React.useState<{ id: number; text: string; kind: "good" | "bad" } | null>(null);
  const [shake, setShake] = React.useState(false);

  const idRef = React.useRef(1);
  const loopRef = React.useRef<number | null>(null);
  const lastSpeedBumpAtRef = React.useRef(0);
  const toastTimerRef = React.useRef<number | null>(null);

  const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));

  const stopLoop = React.useCallback(() => {
    if (loopRef.current != null) {
      window.clearInterval(loopRef.current);
      loopRef.current = null;
    }
  }, []);

  const showToast = React.useCallback((text: string, kind: "good" | "bad") => {
    const id = idRef.current++;
    setToast({ id, text, kind });
    if (toastTimerRef.current != null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 650);
  }, []);

  const spawnItem = React.useCallback(() => {
    const x = 10 + Math.random() * 80; // keep within safe margins
    const r = Math.random();
    const kind: "flask" | "bomb" = r < 0.75 ? "flask" : "bomb"; // 75% flasks, 25% bombs
    setItem({ id: idRef.current++, x, y: -12, kind });
  }, []);

  const reset = React.useCallback(() => {
    stopLoop();
    if (toastTimerRef.current != null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setStatus("ready");
    setScore(0);
    setMisses(0);
    setPlayerX(50);
    setItem(null);
    setSpeed(0.55);
    setTickMs(18);
    setToast(null);
    setShake(false);
    idRef.current = 1;
    lastSpeedBumpAtRef.current = 0;
  }, [stopLoop]);

  const start = React.useCallback(() => {
    stopLoop();
    if (toastTimerRef.current != null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setStatus("playing");
    setScore(0);
    setMisses(0);
    setPlayerX(50);
    setItem(null);
    setSpeed(0.55);
    setTickMs(18);
    setToast(null);
    setShake(false);
    idRef.current = 1;
    lastSpeedBumpAtRef.current = 0;
    spawnItem();
  }, [spawnItem, stopLoop]);

  // Move player based on pointer X within the card
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (status !== "playing") return;
    const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
    const xPx = e.clientX - rect.left;
    const pct = (xPx / rect.width) * 100;
    setPlayerX(clamp(pct, 6, 94));
  };

  // Click/tap anywhere to jump the player there
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (status === "ready") {
      start();
      return;
    }
    if (status !== "playing") return;
    handlePointerMove(e);
  };

  // Game loop
  React.useEffect(() => {
    if (status !== "playing") return;

    stopLoop();
    loopRef.current = window.setInterval(() => {
      setItem((it) => {
        if (!it) return it;

        const nextY = it.y + speed;

        // Collision near "ground"
        const catchLineY = 82; // % from top
        const missLineY = 92;

        // When item reaches catch zone, decide interaction once (between 80-92)
        if (nextY >= catchLineY && nextY < missLineY) {
          const hitRadius = 10; // % width radius
          const dx = Math.abs(it.x - playerX);

          if (dx <= hitRadius) {
            if (it.kind === "flask") {
              // Caught flask => +10
              setScore((s) => s + 10);
              showToast("+10", "good");
              setSpeed((sp) => clamp(sp + 0.035, 0.55, 3.25));
            } else {
              // Caught bomb => lose 1 life
              setMisses((m) => {
                const nm = m + 1;
                showToast("BOOM! -1 ❤️", "bad");
                setShake(true);
                window.setTimeout(() => setShake(false), 180);
                if (nm >= 5) {
                  setStatus("over");
                  stopLoop();
                }
                return nm;
              });
              setSpeed((sp) => clamp(sp + 0.02, 0.55, 3.25));
            }
            // Spawn next
            return {
              id: idRef.current++,
              x: 10 + Math.random() * 80,
              y: -12,
              kind: Math.random() < 0.75 ? "flask" : "bomb",
            };
          }
        }

        // Fell past miss line
        if (nextY >= missLineY) {
          if (it.kind === "flask") {
            // Missed flask => lose 1 life
            setMisses((m) => {
              const nm = m + 1;
              showToast("Miss! -1 ❤️", "bad");
              setShake(true);
              window.setTimeout(() => setShake(false), 180);
              if (nm >= 5) {
                setStatus("over");
                stopLoop();
              }
              return nm;
            });
            setSpeed((sp) => clamp(sp + 0.02, 0.55, 3.25));
          } else {
            // Bomb missed => good (no penalty), but keep speed ramp pressure
            showToast("Nice dodge 😮‍💨", "good");
            setSpeed((sp) => clamp(sp + 0.015, 0.55, 3.25));
          }

          // Spawn next
          return {
            id: idRef.current++,
            x: 10 + Math.random() * 80,
            y: -12,
            kind: Math.random() < 0.75 ? "flask" : "bomb",
          };
        }

        return { ...it, y: nextY };
      });

      // Gentle time-based speed bump every ~3 seconds while playing
      const now = Date.now();
      if (lastSpeedBumpAtRef.current === 0) lastSpeedBumpAtRef.current = now;
      if (now - lastSpeedBumpAtRef.current >= 3000) {
        lastSpeedBumpAtRef.current = now;
        setSpeed((sp) => clamp(sp + 0.03, 0.55, 3.25));
      }
    }, tickMs);

    return () => stopLoop();
  }, [playerX, speed, status, stopLoop, tickMs, showToast]);

  // Spawn if missing for any reason
  React.useEffect(() => {
    if (status !== "playing") return;
    if (!item) spawnItem();
  }, [item, spawnItem, status]);

  // Cleanup
  React.useEffect(() => {
    return () => {
      stopLoop();
      if (toastTimerRef.current != null) window.clearTimeout(toastTimerRef.current);
    };
  }, [stopLoop]);

  const livesLeft = 5 - misses;

  const badge = (label: string, value: React.ReactNode) => (
    <div className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 backdrop-blur">
      <div className="text-[10px] uppercase tracking-wider text-white/55">{label}</div>
      <div className="text-lg font-extrabold text-white leading-tight">{value}</div>
    </div>
  );

  return (
    <div className="w-full flex justify-center">
      <div className="w-full max-w-[420px]">
        <div className="relative mx-auto aspect-[9/16] w-full overflow-hidden rounded-3xl border border-white/10 bg-emerald-900 shadow-[0_20px_80px_rgba(0,0,0,0.55)]">
          {/* Playfield */}
          <div
            className={[
              "relative z-10 h-full w-full p-4 select-none touch-none",
              shake ? "animate-[shake_0.18s_ease-in-out_1]" : "",
            ].join(" ")}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-white/55">Mad Catch</div>
                <div className="text-xl font-extrabold text-white leading-tight">Catch the Flasks 🧪</div>
                <div className="mt-1 text-[12px] text-white/65">
                  Catch flasks 🧪(+10). Avoid bombs 💣. </div>
                  <div className="mt-1 text-[12px] text-white/65">Miss 5 🧪= Game Over.</div>
              </div>

              <button
                type="button"
                onClick={reset}
                className="rounded-2xl border border-white/15 bg-white/5 px-3 py-2 text-[12px] font-bold text-white/90 backdrop-blur active:scale-[0.99] transition-transform"
              >
                Restart
              </button>
            </div>

            {/* HUD */}
            <div className="mt-3 flex items-center justify-between gap-2">
              {badge("Score", score)}
              {badge("Lives", <span>{Array.from({ length: clamp(livesLeft, 0, 5) }).map(() => "❤️")}</span>)}
              {badge("Speed", <span className="text-base font-extrabold">{speed.toFixed(2)}x</span>)}
            </div>

            {/* Instruction overlay */}
            {status === "ready" && (
              <div className="absolute inset-x-4 top-[28%] rounded-3xl border border-white/10 bg-emerald-900/80 p-5 text-center backdrop-blur">
                <div className="text-2xl font-extrabold text-white">Tap to Start</div>
                <div className="mt-2 text-sm text-white/70">
                  Catch flasks for <span className="font-bold text-white">+10</span>.
                  Avoid bombs (catching one costs <span className="font-bold text-white">1 life</span>).
                  You have <span className="font-bold text-white">5 lives</span>.
                </div>
                
                <div
  className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-emerald-900/80 px-4 py-3 text-sm font-extrabold text-white border border-white/80 shadow-[0_0_0_1px_rgba(255,255,255,0.6),0_6px_20px_rgba(0,0,0,0.35)]"
>
  Start Game <span className="text-lg">▶</span>
</div>


                
              </div>
            )}

            {/* Game Over overlay */}
            {status === "over" && (
              <div className="absolute inset-x-4 top-[22%] rounded-3xl border border-white/10 bg-emerald-900/85 p-5 text-center backdrop-blur">
                <div className="text-3xl font-extrabold text-white">GAME OVER 💥</div>
                <div className="mt-2 text-sm text-white/70">
                  Final Score: <span className="font-extrabold text-white">{score}</span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button
  type="button"
  onClick={start}
  className="rounded-2xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-extrabold text-white/90 backdrop-blur active:scale-[0.99] transition-transform"
>
  Play Again
</button>

<button
  type="button"
  onClick={reset}
  className="rounded-2xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-bold text-white/90 backdrop-blur active:scale-[0.99] transition-transform"
>
  Reset
</button>
                </div>
                <div className="mt-3 text-[12px] text-white/55">Tip: Don’t chase bombs 😄</div>
              </div>
            )}

            {/* Falling item */}
            {status === "playing" && item && (
              <div
                className="absolute"
                style={{
                  left: `${item.x}%`,
                  top: `${item.y}%`,
                  transform: "translate(-50%, 0)",
                }}
              >
                <div className="relative">
                  <div
                    className={[
                      "absolute -inset-4 rounded-full blur-xl",
                      item.kind === "flask" ? "bg-emerald-300/10" : "bg-rose-300/10",
                    ].join(" ")}
                  />
                  <img
                    src={item.kind === "flask" ? "https://madcatch.xyz/lab.png" : "https://madcatch.xyz/bomb1.png"}
                    alt={item.kind === "flask" ? "Falling flask" : "Falling bomb"}
                    className={[
                      "h-14 w-14 drop-shadow-[0_10px_18px_rgba(0,0,0,0.35)]",
                      item.kind === "bomb" ? "animate-[wiggle_0.55s_ease-in-out_infinite]" : "",
                    ].join(" ")}
                    draggable={false}
                  />
                </div>
              </div>
            )}

            {/* Player (scientist) */}
            <div className="absolute bottom-[8%]" style={{ left: `${playerX}%`, transform: "translate(-50%, 0)" }}>
              <div className="relative">
                <div className="absolute -inset-5 rounded-full bg-white/10 blur-2xl" />
                <img
                  src="https://madcatch.xyz/ms.png"
                  alt="Scientist"
                  className="relative h-20 w-20 drop-shadow-[0_14px_22px_rgba(0,0,0,0.45)]"
                  draggable={false}
                />
              </div>
            </div>

            {/* Catch zone hint */}
            <div className="pointer-events-none absolute inset-x-4 bottom-[18%]">
              <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-white/25 to-transparent" />
              <div className="mt-2 flex items-center justify-between text-[11px] text-white/45">
                <span>Catch line</span>
                <span>Miss line below</span>
              </div>
            </div>

            {/* Toast */}
            {toast && status === "playing" && (
              <div key={toast.id} className="pointer-events-none absolute left-1/2 top-[44%] -translate-x-1/2">
                <div
                  className={[
                    "rounded-2xl border px-4 py-2 text-sm font-extrabold backdrop-blur",
                    toast.kind === "good"
                      ? "border-emerald-300/30 bg-emerald-300/10 text-white"
                      : "border-rose-300/30 bg-rose-300/10 text-white",
                  ].join(" ")}
                >
                  {toast.text}
                </div>
              </div>
            )}

            {/* Footer hint */}
            <div className="absolute inset-x-4 bottom-4">
              <div className="rounded-2xl border border-white/10 bg-emerald-900/60 px-4 py-3 text-[12px] text-white/70 backdrop-blur">
                <div className="flex items-center justify-between">
                  <span>{status === "playing" ? "Move: drag or tap" : "Tap anywhere to start"}</span>
                  <span className="font-semibold text-white/85">Flask +10 · Bomb -1 ❤️</span>
                </div>
              </div>
            </div>

            {/* Local keyframes (Tailwind-safe inline) */}
            <style jsx>{`
              @keyframes shake {
                0% { transform: translateX(0); }
                25% { transform: translateX(-6px); }
                50% { transform: translateX(6px); }
                75% { transform: translateX(-4px); }
                100% { transform: translateX(0); }
              }
              @keyframes wiggle {
                0% { transform: rotate(-6deg); }
                50% { transform: rotate(6deg); }
                100% { transform: rotate(-6deg); }
              }
            `}</style>
          </div>
        </div>
      </div>
    </div>
  );
};
