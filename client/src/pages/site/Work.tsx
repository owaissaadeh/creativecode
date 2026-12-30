import { useRef, type CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion, useScroll, useTransform } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import type { PageItem } from "@shared/schema";
import Link from "@/components/site/NavLink";
import WhatsApp from "@/components/site/WhatsApp";
import ProjectMedia, { tintOf } from "@/components/site/ProjectMedia";
import { useOnScreen } from "@/components/site/useOnScreen";
import { useTitle } from "@/components/site/useTitle";

function Card({ project, i, last }: { project: PageItem; i: number; last: boolean }) {
  const slot = useRef<HTMLDivElement>(null);
  const { ref, seen } = useOnScreen<HTMLElement>("0px 0px -12% 0px");
  // While the next card slides over this one, it sinks back a little.
  const { scrollYProgress } = useScroll({ target: slot, offset: ["start start", "end start"] });
  const scale = useTransform(scrollYProgress, [0, 1], [1, last ? 1 : .92]);
  return (
    <div ref={slot} className="w-slot">
      <motion.article ref={ref} data-card className="w-card" style={{ scale, "--c": tintOf(i) } as unknown as CSSProperties}>
        <Link grow href={`/projects/${project.id}`} className="w-link" data-testid={`card-project-${project.id}`}>
          <div className="w-copy">
            <h2>{project.title}</h2>
            {project.subtitle && <p>{project.subtitle}</p>}
            <span className="btn btn-ink">شوف المشروع<ArrowLeft className="w-5 h-5" aria-hidden="true" /></span>
          </div>
          <div className="w-media">{seen && <ProjectMedia project={project} />}</div>
        </Link>
      </motion.article>
    </div>
  );
}

export default function Work() {
  useTitle("أعمالنا");
  const { data: items, isError } = useQuery<PageItem[]>({ queryKey: ["/api/content/items"] });
  const projects = (items || []).filter((i) => i.itemType === "project");
  return (
    <main className="page">
      <header className="p-head"><h1>أعمالنا</h1><p>مشاريع صممناها وبنيناها لعملائنا.</p></header>
      {(isError || (items && !projects.length)) && <p className="empty">ما في مشاريع معروضة حالياً.</p>}
      {projects.map((p, i) => <Card key={p.id} project={p} i={i} last={i === projects.length - 1} />)}
      <section className="tile cta">
        <h2>مشروعك الجاي؟</h2>
        <div className="acts"><Link href="/start" className="btn btn-ink">ابدأ مشروعك<ArrowLeft className="w-5 h-5" aria-hidden="true" /></Link><WhatsApp /></div>
      </section>
    </main>
  );
}
