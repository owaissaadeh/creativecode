import { useEffect } from "react";

const HOME = "Creative Code — حلول تقنية مبتكرة";

export function useTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} — Creative Code` : HOME;
    return () => { document.title = HOME; };
  }, [title]);
}
