/**
 * Valida que una URL de redirección (`callbackUrl`) sea segura y apunte al mismo origen.
 * Evita open redirect: rechaza protocolos externos, `//` (protocolo relativo) y rutas absolutas de otros hosts.
 */
export function isSafeCallbackUrl(url: string | null): boolean {
  if (!url) return false;
  if (!url.startsWith("/")) return false;
  if (url.startsWith("//")) return false;

  try {
    const parsed = new URL(url, window.location.origin);
    return (
      parsed.origin === window.location.origin &&
      parsed.pathname.startsWith("/")
    );
  } catch {
    return false;
  }
}
