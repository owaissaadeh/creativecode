import windowArt from "@/assets/hero/s-window.webp";
import aiArt from "@/assets/hero/s-ai.webp";
import gearsArt from "@/assets/hero/s-gears.webp";
import cubesArt from "@/assets/hero/s-cubes.webp";
import cloudArt from "@/assets/hero/s-cloud.webp";
import phoneArt from "@/assets/hero/s-phone.webp";

/** 3D picture for the icon name an admin picks for a service in the content manager. */
const ART: Record<string, string> = {
  Code2: windowArt, Globe: windowArt, Brain: aiArt, Bot: aiArt, Zap: gearsArt, Truck: gearsArt,
  Settings2: cubesArt, Layers: cubesArt, Cloud: cloudArt, Smartphone: phoneArt,
};
export const serviceArt = (icon?: string | null) => ART[icon || ""] || cubesArt;

export const SERVICE_TYPES = [
  { value: "website", label: "موقع ويب", art: windowArt },
  { value: "mobile", label: "تطبيق موبايل", art: phoneArt },
  { value: "ai", label: "ذكاء اصطناعي", art: aiArt },
  { value: "system", label: "نظام إدارة", art: cubesArt },
  { value: "automation", label: "أتمتة العمليات", art: gearsArt },
  { value: "consulting", label: "استشارة تقنية", art: cloudArt },
];
