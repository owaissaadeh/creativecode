import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import type { PageItem } from "@shared/schema";

export type Shot = { url: string; r: number; cut?: boolean };
/** True for artwork on a transparent background: it needs no card around it. */
function isCutout(i: HTMLImageElement) {
  const c = document.createElement("canvas");
  c.width = c.height = 8;
  const g = c.getContext("2d");
  try {
    g!.drawImage(i, 0, 0, 8, 8);
    return g!.getImageData(0, 0, 1, 1).data[3] < 10;
  } catch { return false; }
}
const cache = new Map<string, Promise<Shot | null>>();
const measure = (url: string) => {
  if (!cache.has(url)) cache.set(url, new Promise((done) => {
    const i = new Image();
    i.onload = () => done({ url, r: i.naturalWidth / i.naturalHeight, cut: isCutout(i) });
    i.onerror = () => done(null);
    i.src = url;
  }));
  return cache.get(url)!;
};

/** imageUrls[0] is the client's logo; the rest are pictures of the work. */
export const shotsOf = (p: PageItem) => (p.imageUrls || []).slice(1);

export const TINTS = ["#bcd6ff", "#c3f0de", "#f3dfd2", "#ffe29a", "#d9cffd"];
export const tintOf = (i: number) => TINTS[Math.max(0, i) % TINTS.length];

/** Fetches a project's first pictures ahead of time. */
export const preload = (p?: PageItem) => { if (p) shotsOf(p).slice(0, 5).forEach(measure); };

/** The pictures with their real proportions, once they have loaded. */
export function useShots(urls: string[]) {
  const [shots, setShots] = useState<Shot[]>([]);
  const key = urls.join("|");
  useEffect(() => {
    let on = true;
    Promise.all(key.split("|").filter(Boolean).map(measure)).then((s) => on && setShots(s.filter(Boolean) as Shot[]));
    return () => { on = false; };
  }, [key]);
  return shots;
}

/** `whole` keeps every phone fully inside the frame instead of letting it run off the edge.
 *  Phone screenshots fan out as phones, wide ones sit in a browser window, posts fan out as cards.
 *  `still` shows everything already in place, without the entrance. */
export default function ProjectMedia({ project, whole, still }: { project: PageItem; whole?: boolean; still?: boolean }) {
  const own = shotsOf(project);
  const shots = useShots((own.length ? own : (project.imageUrls || []).slice(0, 1)).slice(0, 5));

  // Very tall pictures are full-page website captures, not phones: show their top in a window.
  const phones = shots.filter((s) => s.r >= .4 && s.r < .7).slice(0, 3);
  const wide = shots.filter((s) => s.r > 1.25 || s.r < .4).slice(0, 2);
  const posts = shots.filter((s) => !s.cut && s.r >= .7 && s.r <= 1.25).slice(0, 3);
  const from = <T,>(o: T) => (still ? false as const : o);
  const spring = (i: number) => ({ type: "spring" as const, stiffness: 130, damping: 17, delay: i * .08 });

  // A platform with a site and an app: the window at the back, the phones in front of it.
  if (phones.length && shots[0].r > 1.25) {
    return (
      <div className="shots both">
        <motion.div className="screen" initial={from({ x: "-50%", y: 160, opacity: 0 })} animate={{ x: "-50%", y: 0, opacity: 1 }} transition={spring(0)}>
          <img src={wide[0].url} alt="" style={{ aspectRatio: wide[0].r }} />
        </motion.div>
        {phones.slice(0, 2).map((s, i) => (
          <motion.img key={s.url} src={s.url} alt="" className="phone"
            initial={from({ x: "-50%", y: "60%", rotate: 0 })} animate={{ x: "-50%", y: "0%", rotate: i ? 4 : -4 }} transition={spring(i + 1)} />
        ))}
      </div>
    );
  }
  if (phones.length) {
    const slots = phones.length === 1 ? [[0, 0]] : phones.length === 2 ? [[-27, -5], [27, 5]] : [[0, 0], [whole ? -56 : -88, -7], [whole ? 56 : 88, 7]];
    return (
      <div className={`shots ${whole ? "whole" : ""}`}>
        {phones.map((s, i) => (
          <motion.img key={s.url} src={s.url} alt="" className="phone" style={{ zIndex: 3 - i }}
            initial={from({ x: "-50%", y: "70%", rotate: 0 })}
            animate={{ x: `${-50 + slots[i][0]}%`, y: i ? (whole ? "2%" : "7%") : "0%", rotate: slots[i][1] }} transition={spring(i)} />
        ))}
      </div>
    );
  }
  if (wide.length) {
    return (
      <div className="shots">
        {wide.map((s, i) => (
          <motion.div key={s.url} className="screen" style={{ zIndex: 2 - i, width: "78%", top: i ? "max(7cqh, 50cqh - 34cqw)" : wide.length > 1 ? "max(24cqh, 50cqh - 14cqw)" : "max(12cqh, 50cqh - 26cqw)" }}
            initial={from({ x: "-50%", y: 160, opacity: 0 })}
            animate={{ x: i ? "-40%" : "-58%", y: 0, opacity: 1 }} transition={spring(i)}>
            <img src={s.url} alt="" style={{ aspectRatio: s.r < .4 ? 1.6 : s.r }} />
          </motion.div>
        ))}
      </div>
    );
  }
  if (posts.length === 3 && !shots[0].cut) {
    const slots = [[0, 0], [-58, -7], [58, 7]];
    return (
      <div className={`shots posts ${whole ? "whole" : ""}`}>
        {posts.map((s, i) => (
          <motion.img key={s.url} src={s.url} alt="" className="post" style={{ zIndex: 3 - i, aspectRatio: s.r }}
            initial={from({ x: "-50%", y: "70%", rotate: 0, scale: 1 })}
            animate={{ x: `${-50 + slots[i][0]}%`, y: i ? "4%" : "0%", rotate: slots[i][1], scale: i ? .9 : 1 }} transition={spring(i)} />
        ))}
      </div>
    );
  }
  if (shots[0]?.cut) {
    return (
      <div className="shots">
        <motion.img src={shots[0].url} alt="" className="cut" initial={from({ y: 90, scale: .9, opacity: 0 })} animate={{ y: 0, scale: 1, opacity: 1 }} transition={spring(0)} />
      </div>
    );
  }
  return (
    <div className="shots">
      {shots.slice(0, 1).map((s) => (
        <motion.div key={s.url} className="card" style={{ width: "min(74%, 340px)", top: "9%" }}
          initial={from({ x: "-50%", y: 160, rotate: 0, opacity: 0 })} animate={{ x: "-50%", y: 0, rotate: -4, opacity: 1 }} transition={spring(0)}>
          <img src={s.url} alt="" />
        </motion.div>
      ))}
    </div>
  );
}
