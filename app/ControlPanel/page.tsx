import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

const ALLOWED_ROLES = ["OWNER", "ADMIN", "STAFF"];

export default async function ControlPanelPage() {
  // Esqueleto de guard de rol. Durante la migración se seguirá usando Clerk
  // (auth() de @clerk/nextjs/server) y posteriormente se sustituirá por la
  // sesión local basada en Prisma Session + lib/auth/crypto.
  //
  // NOTA TÉCNICA: las guardas anti-redirección para /ControlPanel, /favorites
  // y /feedback deben añadirse en middleware.ts (o en un proxy.ts dedicado) para
  // evitar que un usuario sin rol adecuado acceda directamente por URL y, si no
  // está autenticado, sea redirigido a /login en lugar de mostrar un error 403.
  //
  // Ejemplo de middleware a añadir:
  //   const isControlPanelRoute = createRouteMatcher(["/ControlPanel/(.*)"]);
  //   if (isControlPanelRoute(request) && !hasAllowedRole(auth)) {
  //     return redirect("/login");
  //   }

  const { sessionClaims } = await auth();
  const role = (sessionClaims as { role?: string } | null)?.role ?? "USER";

  if (!ALLOWED_ROLES.includes(role)) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-50 p-6">
      <header className="mb-8 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Panel de Control</h1>
        <div className="text-sm text-neutral-400">
          Rol detectado: <span className="text-sky-400 font-mono">{role}</span>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <section className="bg-neutral-900/50 border border-neutral-700 rounded-xl p-6">
          <h3 className="text-sm font-semibold text-neutral-300 uppercase tracking-wider mb-4">
            Usuarios
          </h3>
          <p className="text-neutral-500 text-sm">
            Gestión de cuentas, roles y verificación de correo.
          </p>
        </section>

        <section className="bg-neutral-900/50 border border-neutral-700 rounded-xl p-6">
          <h3 className="text-sm font-semibold text-neutral-300 uppercase tracking-wider mb-4">
            Contenido
          </h3>
          <p className="text-neutral-500 text-sm">
            Moderación de comentarios, favoritos y feedback.
          </p>
        </section>

        <section className="bg-neutral-900/50 border border-neutral-700 rounded-xl p-6">
          <h3 className="text-sm font-semibold text-neutral-300 uppercase tracking-wider mb-4">
            Logs de actividad
          </h3>
          <p className="text-neutral-500 text-sm">
            Auditoría de acciones y accesos del panel.
          </p>
        </section>
      </div>

      <footer className="mt-8 text-xs text-neutral-600">
        Esqueleto de panel de administración — integración Clerk aún activa en paralelo.
      </footer>
    </div>
  );
}
