export function createRouteMatcher(routes: string[]) {
  const patterns = routes.map((route) => {
    const regexStr = route
      .replace(/\(\(.*?\)\)/g, "")
      // (.*) es un comodín que debe incluir slashes (rutas anidadas como /api/auth/register)
      .replace(/\(.\*\)/g, ".*")
      .replace(/\*/g, ".*")
      .replace(/\([^)]*\)/g, "[^/]+")
      .replace(/\//g, "\\/");
    return new RegExp(`^${regexStr}$`);
  });

  return (request: { url: string }) => {
    const pathname = new URL(request.url).pathname;
    return patterns.some((re) => re.test(pathname));
  };
}
