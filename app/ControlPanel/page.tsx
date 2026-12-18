import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";

const ALLOWED_ROLES = ["OWNER", "ADMIN", "STAFF"];

export default async function ControlPanelPage() {
  const session = await getSession();

  if (!session || !ALLOWED_ROLES.includes(session.role)) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen bg-[#0b1120] text-white p-6">
      <header className="mb-8 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Panel de Control</h1>
        <div className="text-sm text-neutral-400">
          Rol detectado: <span className="text-sky-400 font-mono">{session.role}</span>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <section className="bg-white/5 border border-white/10 rounded-xl p-6">
          <h3 className="text-sm font-semibold text-neutral-300 uppercase tracking-wider mb-4">
            Usuarios
          </h3>
          <p className="text-neutral-500 text-sm">
            Gestión de cuentas, roles y verificación de correo.
          </p>
        </section>

        <section className="bg-white/5 border border-white/10 rounded-xl p-6">
          <h3 className="text-sm font-semibold text-neutral-300 uppercase tracking-wider mb-4">
            Contenido
          </h3>
          <p className="text-neutral-500 text-sm">
            Moderación de comentarios, favoritos y feedback.
          </p>
        </section>

        <section className="bg-white/5 border border-white/10 rounded-xl p-6">
          <h3 className="text-sm font-semibold text-neutral-300 uppercase tracking-wider mb-4">
            Logs de actividad
          </h3>
          <p className="text-neutral-500 text-sm">
            Auditoría de acciones y accesos del panel.
          </p>
        </section>
      </div>

      <footer className="mt-8 text-xs text-neutral-600">
        Panel de administración con Auth local + Prisma.
      </footer>
    </div>
  );
}
