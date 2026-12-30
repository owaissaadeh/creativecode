import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import type { PageItem } from "@shared/schema";

type Shot = { url: string; r: number };
const cache = new Map<string, Promise<Shot | null>>();
const measure = (url: string) => {
  if (!cache.has(url)) cache.set(url, new Promise((done) => {
    const i = new Image();
    i.onload = () => done({ url, r: i.naturalWidth / i.naturalHeight });
    i.onerror = () => done(null);
    i.src = url;
  }));
  return cache.get(url)!;
};

/** imageUrls[0] is the client's logo; the rest are pictures of the work. */
export const shotsOf = (p: PageItem) => (p.imageUrls || []).slice(1);

export const TINTS = ["#bcd6ff", "#c3f0de", "#f3dfd2", "#ffe29a", "#d9cffd"];
export const tintOf = (i: number) => TINTS[Math.max(0, i) % TINTS.length];

/** Phone screenshots fan out as phones, wide ones sit in a browser window, square ones as cards. */
export default function ProjectMedia({ project }: { project: PageItem }) {
  const [shots, setShots] = useState<Shot[]>([]);
  const key = shotsOf(project).join("|") || project.imageUrls?.[0] || "";
  useEffect(() => {
    let on = true;
    Promise.all(key.split("|").filter(Boolean).map(measure)).then((s) => on && setShots(s.filter(Boolean) as Shot[]));
    return () => { on = false; };
  }, [key]);

  // Very tall pictures are full-page website captures, not phones: show their top in a window.
  const phones = shots.filter((s) => s.r >= .4 && s.r < .7).slice(0, 3);
  const wide = shots.filter((s) => s.r > 1.25 || s.r < .4).slice(0, 2);
  const spring = (i: number) => ({ type: "spring" as const, stiffness: 130, damping: 17, delay: i * .08 });

  if (phones.length) {
    const slots = phones.length === 1 ? [[0, 0]] : phones.length === 2 ? [[-27, -5], [27, 5]] : [[0, 0], [-88, -7], [88, 7]];
    return (
      <div className="shots">
        {phones.map((s, i) => (
          <motion.img key={s.url} src={s.url} alt="" className="phone" style={{ zIndex: 3 - i }}
            initial={{ x: "-50%", y: "70%", rotate: 0 }}
            animate={{ x: `${-50 + slots[i][0]}%`, y: i ? "7%" : "0%", rotate: slots[i][1] }} transition={spring(i)} />
        ))}
      </div>
    );
  }
  if (wide.length) {
    return (
      <div className="shots">
        {wide.map((s, i) => (
          <motion.div key={s.url} className="screen" style={{ zIndex: 2 - i, width: "78%", top: i ? "max(7cqh, 50cqh - 34cqw)" : wide.length > 1 ? "max(24cqh, 50cqh - 14cqw)" : "max(12cqh, 50cqh - 26cqw)" }}
            initial={{ x: "-50%", y: 160, opacity: 0 }}
            animate={{ x: i ? "-40%" : "-58%", y: 0, opacity: 1 }} transition={spring(i)}>
            <img src={s.url} alt="" />
          </motion.div>
        ))}
      </div>
    );
  }
  return (
    <div className="shots">
      {shots.slice(0, 1).map((s) => (
        <motion.div key={s.url} className="card" style={{ width: "min(74%, 340px)", top: "9%" }}
          initial={{ x: "-50%", y: 160, rotate: 0, opacity: 0 }} animate={{ x: "-50%", y: 0, rotate: -4, opacity: 1 }} transition={spring(0)}>
          <img src={s.url} alt="" />
        </motion.div>
      ))}
    </div>
  );
}
