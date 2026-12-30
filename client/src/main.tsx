import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(<App />);

// Screens load on demand: a tab left open across a deploy asks for files that no longer exist.
window.addEventListener("vite:preloadError", (e) => {
  const last = Number(sessionStorage.getItem("chunk-reload") || 0);
  if (Date.now() - last < 30_000) return;
  sessionStorage.setItem("chunk-reload", String(Date.now()));
  e.preventDefault();
  window.location.reload();
});
