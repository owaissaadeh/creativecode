import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { ArrowLeft, Home, LayoutGrid, Shapes, X } from "lucide-react";
import { useSiteConfig } from "@/lib/siteConfig";
import Link from "./NavLink";
import { WhatsAppIcon, WHATSAPP } from "./WhatsApp";
import "@fontsource-variable/alexandria";
import "@fontsource/ibm-plex-sans-arabic/arabic-400.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-500.css";
import "@fontsource/ibm-plex-sans-arabic/arabic-600.css";
import "@fontsource/ibm-plex-sans-arabic/latin-400.css";
import "@fontsource/ibm-plex-sans-arabic/latin-500.css";
import "@fontsource/ibm-plex-sans-arabic/latin-600.css";
import "@/site.css";

const NAV = [
  { href: "/", label: "الرئيسية", icon: Home },
  { href: "/work", label: "الأعمال", icon: LayoutGrid },
  { href: "/services", label: "الخدمات", icon: Shapes },
];

// New screens open at the top; the browser's back button returns to where the visitor was.
const places = new Map<string, number>();
let poppedTo: string | null = null;
// Registered before the router's own listener, so the target is known when the new screen renders.
window.addEventListener("popstate", () => { poppedTo = window.location.pathname; }, true);

export default function SiteShell({ children }: { children: ReactNode }) {
  const [path] = useLocation();
  const config = useSiteConfig();
  const name = config.logo_text || "Creative Code";
  const here = path.startsWith("/projects") ? "/work" : path;
  const focused = path === "/start";
  const head = useRef<HTMLElement>(null);

  // The bar tightens once the page moves; on phones it steps aside going down and returns going up.
  useEffect(() => {
    let last = window.scrollY;
    const move = () => {
      const y = Math.max(0, window.scrollY);
      const el = head.current;
      if (!el) return;
      el.toggleAttribute("data-moved", y > 24);
      if (Math.abs(y - last) < 8) return;
      el.toggleAttribute("data-away", y > last && y > 90);
      last = y;
    };
    move();
    window.addEventListener("scroll", move, { passive: true });
    return () => window.removeEventListener("scroll", move);
  }, [path]);

  useEffect(() => {
    window.history.scrollRestoration = "manual";
    return () => { window.history.scrollRestoration = "auto"; };
  }, []);
  useLayoutEffect(() => {
    window.scrollTo(0, poppedTo === path ? places.get(path) ?? 0 : 0);
    poppedTo = null;
    const save = () => { places.set(path, window.scrollY); };
    window.addEventListener("scroll", save, { passive: true });
    return () => window.removeEventListener("scroll", save);
  }, [path]);

  return (
    <div dir="rtl" className={`site ${focused ? "focused" : ""}`}>
      <header ref={head} className="site-head">
        <div className="head-bar">
          <Link href="/" className="site-logo" aria-label={name}>
            {config.logo_url ? <img src={config.logo_url} alt={name} /> : name}
          </Link>
          <nav className="site-nav" aria-label="التنقل الرئيسي">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} data-testid={`nav-${n.href.slice(1) || "home"}`} aria-current={here === n.href ? "page" : undefined}>
                {here === n.href && <motion.i layoutId="nav-on" className="on" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}
                <span>{n.label}</span>
              </Link>
            ))}
          </nav>
          <Link href="/start" className="head-cta" data-testid="nav-start" aria-current={focused ? "page" : undefined}>
            ابدأ مشروعك<i><ArrowLeft aria-hidden="true" /></i>
          </Link>
          {focused && <Link href="/" className="head-shut">إغلاق<X aria-hidden="true" /></Link>}
        </div>
      </header>
      {children}
      <nav className="dock" aria-label="التنقل السفلي">
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} aria-current={here === href ? "page" : undefined}>
            {here === href && <motion.i layoutId="dock-on" className="on" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
            <Icon aria-hidden="true" />
            <span>{label}</span>
          </Link>
        ))}
        <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" data-testid="button-whatsapp-dock"><WhatsAppIcon /><span>واتساب</span></a>
      </nav>
    </div>
  );
}
