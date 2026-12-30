import { useEffect, useState, type CSSProperties } from "react";
import { useOnScreen } from "./useOnScreen";
import scene from "@/assets/hero/scene.json";

type Look = "day" | "night";
const files = import.meta.glob<string>("@/assets/hero/{base,cloud,blob,phone,gear,loop,ball}.webp", { eager: true, import: "default" });
const src = (n: string) => Object.entries(files).find(([k]) => k.endsWith(`/${n}.webp`))![1];

// Back to front. drop = entrance delay, t/amp = idle float.
const LAYERS = [
  { n: "base", drop: 0, t: 0, amp: 0 },
  { n: "cloud", drop: .3, t: 3.4, amp: -9 },
  { n: "blob", drop: .22, t: 2.8, amp: -7 },
  { n: "phone", drop: .16, t: 3.1, amp: -6 },
  { n: "gear", drop: .28, t: 0, amp: 0 },
  { n: "loop", drop: .4, t: 3.7, amp: -8 },
] as const;

const box = ([x, y, w, h]: number[]): CSSProperties => ({ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` });

// The ball eases to a stop at each end of the loop, like a marble rolling back and forth.
const n = scene.path.length - 1;
const ROLL = `@keyframes roll{${scene.path.map(([x, y], i) =>
  `${((Math.acos(1 - (2 * i) / n) / Math.PI) * 100).toFixed(2)}%{transform:translate(${x}%,${y}%)}`).join("")}}`;

export default function HeroScene(_: { look?: Look }) {
  const { ref, visible } = useOnScreen<HTMLDivElement>();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let on = true;
    const all = Promise.all([...LAYERS.map((l) => l.n), "ball"].map((k) => {
      const i = new Image(); i.src = src(k);
      return i.decode().catch(() => {});
    }));
    all.then(() => on && setReady(true));
    return () => { on = false; };
  }, []);

  return (
    <div ref={ref} className="scene" data-off={ready && !visible} style={{ "--ratio": scene.ratio } as CSSProperties} aria-hidden="true">
      <style>{ROLL}</style>
      {ready && LAYERS.map((l) => {
        const img = <img src={src(l.n)} alt="" draggable={false} className={l.n === "gear" ? "spin" : undefined} />;
        const ball = l.n === "loop";
        const at = scene.layers[l.n];
        const b = scene.layers.ball;
        return (
          <div key={l.n} style={ball ? { inset: 0 } : box(at)}>
            <div className="drop" style={{ "--d": `${l.drop}s` } as CSSProperties}>
              <div className={l.t ? "hover" : undefined} style={{ "--t": `${l.t}s`, "--amp": `${l.amp}px`, position: "relative", height: "100%" } as CSSProperties}>
                {ball ? (
                  <>
                    <div style={{ position: "absolute", ...box(at) }}>{img}</div>
                    <div className="run" style={{ animation: "roll 5.5s linear 1.1s infinite alternate" }}>
                      <div style={{ position: "absolute", ...box(b) }}><img src={src("ball")} alt="" /></div>
                    </div>
                  </>
                ) : img}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
