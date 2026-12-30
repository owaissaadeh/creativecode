export function injectFavicon(html: string, faviconUrl: string | null | undefined): string {
  if (!faviconUrl) return html;
  // An icon uploaded in the admin panel replaces every built-in one.
  let placed = false;
  return html.replace(/<link\s+rel="icon"[^>]*>/g, () => {
    if (placed) return "";
    placed = true;
    return `<link rel="icon" href="${faviconUrl}">`;
  });
}
