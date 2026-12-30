import { useState, type CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowLeft, X } from "lucide-react";
import type { PageItem } from "@shared/schema";
import { useSiteConfig } from "@/lib/siteConfig";
import Link from "@/components/site/NavLink";
import WhatsApp from "@/components/site/WhatsApp";
import { serviceArt, serviceType } from "@/components/site/art";
import { useOnScreen } from "@/components/site/useOnScreen";
import { useTitle } from "@/components/site/useTitle";

const plinths = import.meta.glob<string>("@/assets/hero/p-*.webp", { eager: true, import: "default" });
const LOOKS = [
  ["sky", "#c6e1ff"], ["lilac", "#d6cbfd"], ["mint", "#b4f0d8"], ["butter", "#ffdf8c"], ["coral", "#ffc2b7"], ["white", "#dde7f5"],
].map(([n, bg]) => ({ bg, plinth: Object.entries(plinths).find(([k]) => k.endsWith(`p-${n}.webp`))![1] }));
const lookOf = (i: number) => LOOKS[i % LOOKS.length];

export default function Services() {
  useTitle("خدماتنا");
  const config = useSiteConfig();
  const { data: items, isError } = useQuery<PageItem[]>({ queryKey: ["/api/content/items"] });
  const services = (items || []).filter((i) => i.itemType === "service");
  const [open, setOpen] = useState(-1);
  const { ref, visible } = useOnScreen<HTMLUListElement>();
  const s = services[open];

  return (
    <main className="page">
      <header className="p-head"><h1>خدماتنا</h1><p>اضغط على أي قطعة وشوف شو بنعمل فيها.</p></header>
      {(isError || (items && !services.length)) && <p className="empty">ما في خدمات معروضة حالياً.</p>}
      {services.length > 0 && (
        <ul ref={ref} className={`world ${visible ? "" : "paused"}`}>
          {services.map((x, i) => (
            <li key={x.id} style={{ "--k": i } as CSSProperties}>
              <button type="button" onClick={() => setOpen(i)} aria-haspopup="dialog" data-testid={`card-service-${x.id}`}>
                <span className="piece">
                  <img className="plinth" src={lookOf(i).plinth} alt="" />
                  <span className="float"><img src={serviceArt(x.icon)} alt="" /></span>
                </span>
                <strong>{x.title}</strong>
                <small>{x.subtitle}</small>
              </button>
            </li>
          ))}
        </ul>
      )}

      {(items || isError) && config.heroImages.length > 0 && (
        <section className="tile about">
          <div className="pics">{config.heroImages.slice(0, 3).map((u) => <img key={u} src={u} alt="" loading="lazy" />)}</div>
          <p>{config.heroSubtitle}</p>
          <div className="acts"><Link href="/start" className="btn btn-blue">{config.heroCtaText}<ArrowLeft className="w-5 h-5" aria-hidden="true" /></Link><WhatsApp /></div>
        </section>
      )}

      <Dialog.Root open={!!s} onOpenChange={(v) => !v && setOpen(-1)}>
        <AnimatePresence>
          {s && (
            <Dialog.Portal forceMount container={document.querySelector<HTMLElement>(".site")}>
              <Dialog.Overlay forceMount asChild>
                <motion.div className="veil" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
              </Dialog.Overlay>
              <Dialog.Content forceMount asChild aria-describedby={undefined}>
                <motion.div className="sheet" style={{ background: lookOf(open).bg }}
                  initial={{ y: "105%" }} animate={{ y: 0 }} exit={{ y: "105%", transition: { duration: .25, ease: "easeIn" } }}
                  transition={{ type: "spring", stiffness: 260, damping: 30 }}>
                  <div className="s-art"><motion.img key={s.id} src={serviceArt(s.icon)} alt=""
                    initial={{ scale: .4, rotate: -18, y: 60 }} animate={{ scale: 1, rotate: 0, y: 0 }} transition={{ type: "spring", stiffness: 170, damping: 13, delay: .08 }} /></div>
                  <div className="s-copy">
                    <Dialog.Title asChild><h2>{s.title}</h2></Dialog.Title>
                    {s.subtitle && <p className="sub">{s.subtitle}</p>}
                    <p>{s.description}</p>
                    {!!s.tags?.length && <div className="tags" dir="ltr">{s.tags.map((t) => <span key={t}>{t}</span>)}</div>}
                    <Link href={`/start?service=${serviceType(s.icon)}`} className="btn btn-ink">بدي هالخدمة<ArrowLeft className="w-5 h-5" aria-hidden="true" /></Link>
                  </div>
                  <Dialog.Close className="shut" aria-label="إغلاق"><X className="w-5 h-5" /></Dialog.Close>
                </motion.div>
              </Dialog.Content>
            </Dialog.Portal>
          )}
        </AnimatePresence>
      </Dialog.Root>
    </main>
  );
}
