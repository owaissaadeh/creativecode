import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from "react";
import { flushSync } from "react-dom";
import { animate } from "framer-motion";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { PageItem } from "@shared/schema";
import Link from "@/components/site/NavLink";
import ProjectMedia, { preload, tintOf } from "@/components/site/ProjectMedia";
import { reducedMotion, useOnScreen } from "@/components/site/useOnScreen";

/** Fanned pictures reach past their own frame, so neighbours wait this many widths away, fully out of sight. */
const APART = 1.4;

/** The projects on the home board. They change by themselves, and follow a finger, a mouse or a trackpad.
 *  The page reads right to left, so the next project waits on the left: +1 is a drag to the right. */
export default function WorkTile({ projects, style }: { projects: PageItem[]; style: CSSProperties }) {
  const { ref, visible, seen } = useOnScreen<HTMLElement>();
  const count = projects.length;
  const wrap = (k: number) => (k + count) % count;
  // `out` is the project fading away after a change that was not a slide.
  const [{ now, out }, setView] = useState({ now: 0, out: -1 });
  const [side, setSide] = useState(0);
  const [target, setTarget] = useState<number | null>(null);
  const [held, setHeld] = useState(false);
  const box = useRef<HTMLAnchorElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const at = useRef(0);
  const start = useRef({ x: 0, y: 0 });
  const trail = useRef<{ x: number; t: number }[]>([]);
  const dragged = useRef(false);
  const finish = useRef<(() => void) | null>(null);

  const place = (x: number) => { at.current = x; if (track.current) track.current.style.transform = x ? `translateX(${x}px)` : ""; };
  const jump = (k: number) => { if (k !== now) setView({ now: k, out: reducedMotion() ? -1 : now }); };

  /** Runs the track to the neighbour on side `d`, or back to rest when `d` is 0. */
  const settle = (d: number, speed = 0) => {
    const next = wrap(now + d);
    if (d) setTarget(next);
    let over = false;
    const end = () => {
      if (over) return;
      over = true; run.stop(); finish.current = null;
      flushSync(() => { if (d) setView({ now: next, out: -1 }); setSide(0); setTarget(null); });
      place(0);
    };
    const run = animate(at.current, d * APART * (box.current?.offsetWidth || 0), {
      type: "spring", stiffness: 260, damping: 32, velocity: speed * 1000, restDelta: .5, onUpdate: place, onComplete: end,
    });
    finish.current = end;
  };
  const step = (d: number) => {
    if (count < 2) return;
    if (finish.current) return finish.current();
    if (reducedMotion()) return jump(wrap(now + d));
    setSide(d);
    settle(d);
  };

  useEffect(() => {
    if (!visible || held || side || count < 2 || reducedMotion()) return;
    const t = setTimeout(() => setView({ now: wrap(now + 1), out: now }), 4600);
    return () => clearTimeout(t);
  }, [visible, held, side, now, count]);

  useEffect(() => {
    if (seen && count > 1) [wrap(now + 1), wrap(now - 1)].forEach((k) => preload(projects[k]));
  }, [seen, now, count]);

  // Trackpads: one sideways push moves one project, however long its momentum lasts.
  const stepNow = useRef(step);
  stepNow.current = step;
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let sum = 0, used = false, quiet = 0;
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      clearTimeout(quiet);
      quiet = window.setTimeout(() => { sum = 0; used = false; }, 140);
      sum += e.deltaX;
      if (!used && Math.abs(sum) > 40) { used = true; stepNow.current(sum < 0 ? 1 : -1); }
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => { el.removeEventListener("wheel", wheel); clearTimeout(quiet); };
  }, [count > 0]);

  if (!count) return null;

  const down = (e: PointerEvent) => {
    if (count < 2 || !e.isPrimary || e.button) return;
    finish.current?.();
    dragged.current = false;
    start.current = { x: e.clientX, y: e.clientY };
    trail.current = [{ x: e.clientX, t: e.timeStamp }];
    setHeld(true);
  };
  const move = (e: PointerEvent) => {
    if (!held) return;
    const dx = e.clientX - start.current.x;
    // The last tenth of a second tells a flick from a slow drag.
    trail.current = [...trail.current.filter((q) => e.timeStamp - q.t < 100), { x: e.clientX, t: e.timeStamp }];
    if (!dragged.current) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - start.current.y)) return;
      dragged.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (reducedMotion()) return;
    if (Math.sign(dx) !== side) setSide(Math.sign(dx));
    place(dx);
  };
  const up = (e: PointerEvent) => {
    if (!held) return;
    setHeld(false);
    if (!dragged.current) return;
    // The click that ends a drag must not open the project.
    setTimeout(() => { dragged.current = false; }, 0);
    const dx = e.clientX - start.current.x;
    const from = trail.current.find((q) => e.timeStamp - q.t < 100);
    const speed = from ? (e.clientX - from.x) / Math.max(16, e.timeStamp - from.t) : 0;
    const go = e.type === "pointerup" && (Math.abs(dx) > (box.current?.offsetWidth || 0) * .22 || (Math.abs(dx) > 24 && speed * dx > 0 && Math.abs(speed) > .25));
    if (reducedMotion()) { if (go) jump(wrap(now + Math.sign(dx))); return; }
    settle(go ? Math.sign(dx) : 0, speed);
  };

  const shown = target ?? now;
  const p = projects[shown];
  const layers = [{ k: now, left: 0, cls: "" }];
  if (side) layers.push({ k: wrap(now + side), left: -side * APART * 100, cls: "beside" });
  if (out >= 0 && !layers.some((l) => l.k === out)) layers.unshift({ k: out, left: 0, cls: "out" });

  return (
    <section ref={ref} className="tile wide t-work" data-card style={{ ...style, "--c": tintOf(shown) } as CSSProperties}>
      <div className="cap">
        <div><h2>{p.title}</h2><p>{p.subtitle}</p></div>
        {count > 1 && (
          <div className="dots">
            {projects.map((x, k) => (
              <button key={x.id} type="button" aria-label={x.title} aria-pressed={k === shown} onClick={() => { finish.current?.(); jump(k); }}><i /></button>
            ))}
          </div>
        )}
      </div>
      <Link ref={box} grow href={`/projects/${p.id}`} className="media" aria-label={`شاهد مشروع ${p.title}`} data-testid={`card-project-${p.id}`}
        draggable={false} onDragStart={(e) => e.preventDefault()}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={(e) => { if (e.target === e.currentTarget) up(e); }}
        onClick={(e: MouseEvent) => { if (dragged.current) e.preventDefault(); }}>
        <div ref={track} className="reel">
          {layers.map((l) => (
            <div key={projects[l.k].id} className={`layer ${l.cls}`} style={{ left: `${l.left}%` }}
              onAnimationEnd={(e) => { if (l.cls === "out" && e.target === e.currentTarget) setView((v) => ({ ...v, out: -1 })); }}>
              {seen && <ProjectMedia project={projects[l.k]} still={l.cls === "beside"} />}
            </div>
          ))}
        </div>
      </Link>
      {count > 1 && (
        <div className="turns">
          <button type="button" onClick={() => step(-1)} aria-label="المشروع السابق" data-testid="work-prev"><ArrowRight className="w-5 h-5" aria-hidden="true" /></button>
          <button type="button" onClick={() => step(1)} aria-label="المشروع التالي" data-testid="work-next"><ArrowLeft className="w-5 h-5" aria-hidden="true" /></button>
        </div>
      )}
    </section>
  );
}
