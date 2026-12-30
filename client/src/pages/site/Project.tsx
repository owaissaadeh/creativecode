import type { CSSProperties } from "react";
import { useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { PageItem } from "@shared/schema";
import Link from "@/components/site/NavLink";
import ProjectMedia, { shotsOf, tintOf } from "@/components/site/ProjectMedia";
import { useTitle } from "@/components/site/useTitle";

export default function Project() {
  const { id } = useParams<{ id: string }>();
  const list = useQuery<PageItem[]>({ queryKey: ["/api/content/items"] });
  const projects = (list.data || []).filter((i) => i.itemType === "project");
  const i = projects.findIndex((p) => p.id === id);
  const p = projects[i];
  useTitle(p?.title);

  if (list.isPending) return <main className="page"><div className="tile p-hero" /></main>;
  if (!p) {
    return (
      <main className="page">
        <section className="tile cta"><h2>المشروع غير موجود</h2><Link href="/work" className="btn btn-ink">كل المشاريع</Link></section>
      </main>
    );
  }
  const next = projects[(i + 1) % projects.length];
  const shots = shotsOf(p);

  return (
    <main className="page" key={p.id}>
      <section className="tile p-hero" style={{ "--c": tintOf(i) } as CSSProperties}>
        <div className="cap">
          <Link href="/work" className="back" data-testid="button-back-projects"><ArrowRight className="w-5 h-5" aria-hidden="true" />الأعمال</Link>
          <h1 data-testid="showcase-title">{p.title}</h1>
          {p.subtitle && <p>{p.subtitle}</p>}
        </div>
        <div className="media"><ProjectMedia project={p} /></div>
      </section>

      <section className="tile p-text">
        {p.imageUrls?.[0] && <img src={p.imageUrls[0]} alt="" />}
        {p.description && <p data-testid="showcase-description">{p.description}</p>}
        {!!p.tags?.length && <div className="tags">{p.tags.map((t) => <span key={t}>{t}</span>)}</div>}
      </section>

      {shots.length > 0 && (
        <section className="reel" aria-label="صور المشروع" tabIndex={0}>
          {shots.map((u, k) => (
            <motion.a key={u} href={u} target="_blank" rel="noopener noreferrer" aria-label={`صورة ${k + 1} بالحجم الكامل`} initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }} transition={{ type: "spring", stiffness: 140, damping: 20, delay: Math.min(k, 3) * .07 }}>
              <img src={u} alt="" loading="lazy" data-testid={`showcase-image-${k}`} />
            </motion.a>
          ))}
        </section>
      )}

      <div className="p-end">
        <section className="tile cta">
          <h2>عجبك المشروع؟</h2>
          <Link href="/start" className="btn btn-ink" data-testid="button-book-showcase">ابدأ مشروعك<ArrowLeft className="w-5 h-5" aria-hidden="true" /></Link>
        </section>
        {next && next.id !== p.id && (
          <section className="tile p-next" style={{ "--c": tintOf(i + 1 >= projects.length ? 0 : i + 1) } as CSSProperties}>
            <Link href={`/projects/${next.id}`}>
              <span>المشروع التالي</span><h2>{next.title}</h2>
              {next.imageUrls?.[0] && <img src={next.imageUrls[0]} alt="" loading="lazy" />}
            </Link>
          </section>
        )}
      </div>
    </main>
  );
}
