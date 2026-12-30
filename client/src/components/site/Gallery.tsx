import { useState, type CSSProperties } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowLeft, ArrowRight, RotateCw, X } from "lucide-react";
import { useShots, type Shot } from "@/components/site/ProjectMedia";

const kindOf = (s: Shot) => (s.r < .7 ? "phones" : s.r > 1.25 ? "wide" : "square");

/** Posts sit side by side up to four, then in two even rows. */
const columns = (n: number) => (n < 5 ? n : Math.min(4, Math.ceil(n / 2)));

/** Shows every picture whole. Neighbours of the same kind share a row; a tap opens one full screen. */
export default function Gallery({ urls, title, tint }: { urls: string[]; title: string; tint: string }) {
  const shots = useShots(urls);
  const [open, setOpen] = useState(-1);
  const [from, setFrom] = useState(0);
  const [turned, setTurned] = useState(false);
  const step = (d: number) => setOpen((k) => (k + d + shots.length) % shots.length);

  const rows: { kind: string; items: { s: Shot; k: number }[] }[] = [];
  shots.forEach((s, k) => {
    const last = rows[rows.length - 1];
    if (last && last.kind === kindOf(s) && (kindOf(s) === "square" || last.items.length < 4)) last.items.push({ s, k });
    else rows.push({ kind: kindOf(s), items: [{ s, k }] });
  });

  return (
    <section className="shots-grid" aria-label="صور المشروع" style={{ "--c": tint } as CSSProperties}>
      {rows.map((row) => (
        <div key={row.items[0].k} className={`row ${row.kind}`} style={{ "--n": columns(row.items.length) } as CSSProperties} data-many={row.items.length > 3 || undefined}>
          {row.items.map(({ s, k }) => (
            <button key={s.url} type="button" className={s.cut ? "cut" : ""} onClick={() => setOpen(k)} aria-label={`كبّر الصورة ${k + 1}`} data-testid={`showcase-image-${k}`}>
              <img src={s.url} alt="" style={{ aspectRatio: s.r }} />
            </button>
          ))}
        </div>
      ))}

      <Dialog.Root open={open >= 0} onOpenChange={(v) => !v && setOpen(-1)}>
        <Dialog.Portal container={document.querySelector<HTMLElement>(".site")}>
          <Dialog.Content className="viewer" aria-describedby={undefined}
            onKeyDown={(e) => { if (e.key === "ArrowLeft") step(1); if (e.key === "ArrowRight") step(-1); }}>
            <div className="v-bar">
              <Dialog.Title>{title}</Dialog.Title>
              {shots[open]?.r > 1.25 && (
                <button type="button" className="turn" onClick={() => setTurned(!turned)} aria-pressed={turned} data-testid="button-turn"><RotateCw className="w-5 h-5" aria-hidden="true" />لفّ الصورة</button>
              )}
              <Dialog.Close aria-label="إغلاق" data-testid="button-close-viewer"><X className="w-5 h-5" /></Dialog.Close>
            </div>
            <div className="v-stage"
              onTouchStart={(e) => setFrom(e.touches.length === 1 ? e.touches[0].clientX : NaN)}
              onTouchEnd={(e) => {
                const d = e.changedTouches[0].clientX - from;
                // A zoomed-in page is being panned, not swiped.
                if (Math.abs(d) > 50 && (window.visualViewport?.scale ?? 1) < 1.05) step(d > 0 ? 1 : -1);
              }}>
              {shots[open] && <img key={open} className={turned && shots[open].r > 1.25 ? "turned" : ""} src={shots[open].url} alt={`${title}، صورة ${open + 1}`} />}
              {shots.length > 1 && (
                <div className="v-nav">
                  <button type="button" onClick={() => step(-1)} aria-label="السابقة"><ArrowRight className="w-5 h-5" /></button>
                  <span>{open + 1} من {shots.length}</span>
                  <button type="button" onClick={() => step(1)} aria-label="التالية"><ArrowLeft className="w-5 h-5" /></button>
                </div>
              )}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
  );
}
