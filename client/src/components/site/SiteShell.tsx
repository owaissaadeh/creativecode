import { useEffect, useLayoutEffect, type ReactNode } from "react";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { Home, LayoutGrid, Shapes, MessageCircle } from "lucide-react";
import { useSiteConfig } from "@/lib/siteConfig";
import Link from "./NavLink";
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
  { href: "/start", label: "ابدأ", long: "ابدأ مشروعك", icon: MessageCircle },
];

export const WHATSAPP = "https://wa.me/962791535520";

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
      <header className="site-head">
        <Link href="/" className="pill site-logo" aria-label={name}>
          {config.logo_url ? <img src={config.logo_url} alt={name} /> : name}
        </Link>
        <nav className="pill site-nav" aria-label="التنقل الرئيسي">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} data-testid={`nav-${n.href.slice(1) || "home"}`} aria-current={here === n.href ? "page" : undefined}>
              {here === n.href && <motion.i layoutId="nav-on" className="on" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}
              <span>{n.long || n.label}</span>
            </Link>
          ))}
        </nav>
        <a className="pill wa" href={WHATSAPP} target="_blank" rel="noopener noreferrer" aria-label="تواصل عبر واتساب" data-testid="button-whatsapp-float">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347zM12.05 21.785h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884zm8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" /></svg>
        </a>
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
      </nav>
    </div>
  );
}
