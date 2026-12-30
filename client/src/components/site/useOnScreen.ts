import { useEffect, useState } from "react";

/** `visible` follows the element; `seen` stays true after its first appearance. */
export function useOnScreen<T extends Element>(margin = "0px") {
  // State, not a ref object: the element may only mount once its data has arrived.
  const [el, ref] = useState<T | null>(null);
  const [visible, setVisible] = useState(false);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      setVisible(e.isIntersecting);
      if (e.isIntersecting) setSeen(true);
    }, { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [el, margin]);
  return { ref, visible, seen };
}

export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
