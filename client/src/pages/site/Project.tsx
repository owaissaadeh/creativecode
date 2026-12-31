import type { CSSProperties } from "react";
import { useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, ArrowUpLeft } from "lucide-react";
import type { PageItem } from "@shared/schema";
import Link from "@/components/site/NavLink";
import WhatsApp from "@/components/site/WhatsApp";
import Gallery from "@/components/site/Gallery";
import ProjectMedia, { shotsOf, tintOf } from "@/components/site/ProjectMedia";
import { useTitle } from "@/components/site/useTitle";

/** Plain text from the admin panel. A blank line starts a new block, a line that ends with ":" is
 *  its heading, and lines that start with "-" or "•" are a list. */
function Story({ text }: { text: string }) {
  const blocks = text.split(/\n\s*\n/).map((b) => b.split("\n").map((l) => l.trim()).filter(Boolean)).filter((b) => b.length);
  return (
    <div className="story" data-testid="showcase-description">
      {blocks.map((lines, k) => {
        const head = lines.length > 1 && /[:：]$/.test(lines[0]) ? lines[0].slice(0, -1) : "";
        const rest = head ? lines.slice(1) : lines;
        const list = rest.filter((l) => /^[-•]\s/.test(l));
        const prose = rest.filter((l) => !/^[-•]\s/.test(l));
        return (
          <div key={k} className={head ? "part" : "lead"}>
            {head && <h2>{head}</h2>}
            {prose.length > 0 && <p>{prose.join("\n")}</p>}
            {list.length > 0 && <ul>{list.map((l) => <li key={l}>{l.replace(/^[-•]\s+/, "")}</li>)}</ul>}
          </div>
        );
      })}
    </div>
  );
}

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
        <div className="media"><ProjectMedia project={p} whole /></div>
      </section>

      <section className="tile p-text">
        {p.imageUrls?.[0] && <img src={p.imageUrls[0]} alt="" />}
        {p.description && <Story text={p.description} />}
        {!!p.tags?.length && <div className="tags">{p.tags.map((t) => <span key={t}>{t}</span>)}</div>}
        {p.link && <a href={p.link} target="_blank" rel="noopener" className="btn btn-ink visit" data-testid="link-project-site">افتح الموقع<ArrowUpLeft className="w-5 h-5" aria-hidden="true" /></a>}
      </section>

      {shots.length > 0 && <Gallery urls={shots} title={p.title} tint={tintOf(i)} />}

      <div className="p-end">
        <section className="tile cta">
          <h2>عجبك المشروع؟</h2>
          <div className="acts"><Link href="/start" className="btn btn-ink" data-testid="button-book-showcase">ابدأ مشروعك<ArrowLeft className="w-5 h-5" aria-hidden="true" /></Link><WhatsApp /></div>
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
