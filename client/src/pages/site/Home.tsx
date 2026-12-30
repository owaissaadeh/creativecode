import { useEffect, useState, type CSSProperties } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, CheckCircle, Clock, Star, Zap } from "lucide-react";
import type { PageItem } from "@shared/schema";
import { useSiteConfig } from "@/lib/siteConfig";
import SiteShell from "@/components/site/SiteShell";
import HeroScene from "@/components/site/HeroScene";
import ProjectMedia, { tintOf } from "@/components/site/ProjectMedia";
import { serviceArt, SERVICE_TYPES } from "@/components/site/art";
import { reducedMotion, useOnScreen } from "@/components/site/useOnScreen";

const FEATURE_ICONS: Record<string, typeof Zap> = { Zap, CheckCircle, Clock, Star };
const order = (i: number) => ({ "--i": i }) as CSSProperties;

/** Steps through `count` items while the tile is on screen. */
function useCycle(count: number, ms: number, on: boolean) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!on || count < 2 || reducedMotion()) return;
    const t = setTimeout(() => setI((v) => (v + 1) % count), ms);
    return () => clearTimeout(t);
  }, [i, count, ms, on]);
  return [count ? i % count : 0, setI] as const;
}

function CountUp({ value, go }: { value: string; go: boolean }) {
  const target = parseInt(value.replace(/\D/g, ""), 10);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!go || !target || reducedMotion()) return;
    let raf = 0; const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 1100);
      setN(Math.round(target * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [go, target]);
  return <b>{!target || reducedMotion() ? value : value.replace(/\d+/, String(n))}</b>;
}

function WorkTile({ projects }: { projects: PageItem[] }) {
  const { ref, visible, seen } = useOnScreen<HTMLElement>();
  const [i, setI] = useCycle(projects.length, 4600, visible);
  const p = projects[i];
  if (!p) return null;
  return (
    <section ref={ref} className="tile wide t-work" style={{ ...order(1), "--c": tintOf(i) } as CSSProperties}>
      <div className="cap">
        <div><h2>{p.title}</h2><p>{p.subtitle}</p></div>
        {projects.length > 1 && (
          <div className="dots">
            {projects.map((x, k) => (
              <button key={x.id} type="button" aria-label={x.title} aria-pressed={k === i} onClick={() => setI(k)}><i /></button>
            ))}
          </div>
        )}
      </div>
      <Link href={`/projects/${p.id}`} className="media" aria-label={`شاهد مشروع ${p.title}`} data-testid={`card-project-${p.id}`}>
        <AnimatePresence initial={false}>
          <motion.div key={p.id} style={{ position: "absolute", inset: 0 }} exit={{ opacity: 0, transition: { duration: .2 } }}>
            {seen && <ProjectMedia project={p} />}
          </motion.div>
        </AnimatePresence>
      </Link>
    </section>
  );
}

function ServicesTile({ services }: { services: PageItem[] }) {
  const { ref, visible } = useOnScreen<HTMLAnchorElement>();
  const [i] = useCycle(services.length, 2300, visible);
  const s = services[i];
  return (
    <Link ref={ref} href="/services" className="tile t-serv" style={order(2)}>
      <div className="art">
        <AnimatePresence initial={false}>
          {s && (
            <motion.img key={s.id} src={serviceArt(s.icon)} alt="" initial={{ opacity: 0, scale: .5, y: 40, rotate: -14 }} animate={{ opacity: 1, scale: 1, y: 0, rotate: 0 }}
              exit={{ opacity: 0, scale: .6, y: -34, transition: { duration: .22 } }} transition={{ type: "spring", stiffness: 210, damping: 16 }} />
          )}
        </AnimatePresence>
      </div>
      <h2>خدماتنا</h2>
      <span className="cur">{s?.title}</span>
    </Link>
  );
}

function ClientsTile({ projects, text }: { projects: PageItem[]; text: string }) {
  const { ref, visible } = useOnScreen<HTMLElement>();
  return (
    <section ref={ref} className={`tile t-cli ${visible ? "" : "paused"}`} style={order(3)}>
      <div className="logos">
        {projects.filter((p) => p.imageUrls?.[0]).slice(0, 3).map((p, k) => (
          <Link key={p.id} href={`/projects/${p.id}`} style={{ "--k": k } as CSSProperties} data-testid={`client-logo-${p.id}`}>
            <img src={p.imageUrls![0]} alt={p.title} />
          </Link>
        ))}
      </div>
      <h2>عملاؤنا</h2>
      <p>{text}</p>
    </section>
  );
}

function StatsTile({ stats, rating }: { stats: { value: string; label: string }[]; rating: string }) {
  const { ref, seen } = useOnScreen<HTMLElement>("0px 0px -60px 0px");
  const nums = stats.map((s) => parseInt(s.value.replace(/\D/g, ""), 10) || 0);
  const max = Math.max(...nums, 1);
  return (
    <section ref={ref} className="tile wide t-stats" style={order(4)}>
      <div className={`bars ${seen ? "up" : "wait"}`}>
        {stats.slice(0, 3).map((s, k) => (
          <div key={k} className="bar" style={{ "--h": `${56 + 44 * (nums[k] / max)}%`, "--k": k } as CSSProperties}>
            <CountUp value={s.value} go={seen} /><span>{s.label}</span>
          </div>
        ))}
      </div>
      {rating && <p className="foot"><Star className="w-4 h-4 shrink-0 fill-current" aria-hidden="true" />{rating}</p>}
    </section>
  );
}

export default function Home() {
  const config = useSiteConfig();
  const { isPending } = useQuery({ queryKey: ["/api/content/config"] });
  const { data: items = [] } = useQuery<PageItem[]>({ queryKey: ["/api/content/items"] });
  const projects = items.filter((i) => i.itemType === "project");
  const services = items.filter((i) => i.itemType === "service");
  const words = [config.heroTitleBefore, config.heroTitleAccent, config.heroTitleAfter];

  return (
    <SiteShell>
      <main className="board">
        <section className="tile wide t-hero" style={order(0)}>
          <div className="stage"><HeroScene /></div>
          {!isPending && (
            <>
              <div className="feats">
                {config.heroFeatures.map((f, k) => {
                  const Icon = FEATURE_ICONS[f.icon] || Zap;
                  return <span key={k} style={{ "--k": k } as CSSProperties}><Icon className="w-4 h-4" style={{ color: "var(--blue)" }} aria-hidden="true" />{f.label}</span>;
                })}
              </div>
              <motion.div className="copy" initial={{ opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .7, ease: [.16, 1, .3, 1] }}>
                <h1>{words[0]} <em>{words[1]}</em> {words[2]}</h1>
                <p>{config.heroSubtitle}</p>
                <div className="acts">
                  <Link href="/start" className="btn btn-blue" data-testid="button-hero-cta">{config.heroCtaText}<ArrowLeft className="w-5 h-5" aria-hidden="true" /></Link>
                  <Link href="/work" className="btn btn-soft" data-testid="button-hero-projects">{config.heroSecondaryText}</Link>
                  <span className="note">{config.heroAnnotationText}</span>
                </div>
              </motion.div>
            </>
          )}
        </section>
        <WorkTile projects={projects} />
        <ServicesTile services={services} />
        {projects.length > 0 && <ClientsTile projects={projects} text={config.clientsStatText} />}
        {!isPending && <StatsTile stats={config.heroStats} rating={config.heroRatingText} />}
        <section className="tile wide t-chat" style={order(5)}>
          <h2 className="say">شو بدك نبني سوا؟</h2>
          <div className="picks">
            {SERVICE_TYPES.map((s) => <Link key={s.value} href={`/start?service=${s.value}`}>{s.label}</Link>)}
          </div>
        </section>
        <footer className="site-foot">© {new Date().getFullYear()} {config.logo_text || "Creative Code"}. جميع الحقوق محفوظة.</footer>
      </main>
    </SiteShell>
  );
}
