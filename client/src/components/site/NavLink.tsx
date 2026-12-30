import { forwardRef, type AnchorHTMLAttributes, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { Link, useLocation } from "wouter";
import { reducedMotion } from "./useOnScreen";

type Doc = Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } };
type Props = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; grow?: boolean };

/**
 * A link that blends between screens where the browser can. With `grow`, the nearest
 * [data-card] expands into the next page's .p-hero (they share a view-transition name).
 */
const NavLink = forwardRef<HTMLAnchorElement, Props>(function NavLink({ grow, onClick, ...rest }, ref) {
  const [, navigate] = useLocation();
  const click = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    const doc = document as Doc;
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (!doc.startViewTransition || reducedMotion()) return;
    e.preventDefault();
    const card = grow ? e.currentTarget.closest<HTMLElement>("[data-card]") : null;
    if (card) card.style.setProperty("view-transition-name", "project");
    doc.startViewTransition(() => {
      card?.style.removeProperty("view-transition-name");
      flushSync(() => navigate(rest.href));
    }).finished.catch(() => {});
  };
  return <Link {...rest} ref={ref} onClick={click} />;
});

export default NavLink;
