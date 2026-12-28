import Link from "next/link";
import Navbar from "@/components/layout/Navbar";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Términos de Uso | MangasRem",
};

const SECTIONS = [
  { id: "aceptacion", label: "1. Aceptación" },
  { id: "servicio", label: "2. Servicio y catálogo" },
  { id: "cuentas", label: "3. Cuentas y verificación" },
  { id: "conducta", label: "4. Conducta" },
  { id: "responsabilidad", label: "5. Responsabilidad" },
  { id: "propiedad", label: "6. Propiedad" },
  { id: "cambios", label: "7. Modificaciones" },
];

export default function TermsOfUse() {
  return (
    <div className="min-h-screen bg-[#0b1120] text-slate-100">
      <Navbar />

      <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-16">
        <header className="mb-8 text-center sm:text-left">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-amber-300/20 bg-amber-400/[0.06] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-200">
            Marco Legal
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Términos de Uso
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Última actualización: 28 de diciembre de 2026
          </p>

          <nav
            aria-label="Secciones de los términos"
            className="mt-6 flex flex-wrap gap-2"
          >
            {SECTIONS.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className="rounded-lg border border-slate-800 bg-[#0d131f]/80 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-amber-300/40 hover:text-amber-200"
              >
                {item.label}
              </a>
            ))}
          </nav>
        </header>

        <div className="space-y-6 rounded-2xl border border-slate-800/80 bg-[#0d131f]/90 p-6 shadow-2xl sm:p-8">
          <section id="aceptacion" className="space-y-2.5 scroll-mt-24">
            <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-amber-300">
              1. Aceptación de los términos
            </h2>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              Al acceder o utilizar MangasRem aceptas estos Términos de Uso. Si
              no estás de acuerdo con alguna condición, debes abstenerte de usar
              la plataforma.
            </p>
          </section>

          <section
            id="servicio"
            className="space-y-2.5 border-t border-slate-800/70 pt-6 scroll-mt-24"
          >
            <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-amber-300">
              2. Naturaleza del servicio y biblioteca
            </h2>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              MangasRem centraliza la navegación del catálogo bajo{" "}
              <Link
                href="/biblioteca/mangas"
                className="text-amber-300 hover:underline"
              >
                /biblioteca/mangas
              </Link>{" "}
              y{" "}
              <Link
                href="/biblioteca/manhwas"
                className="text-amber-300 hover:underline"
              >
                /biblioteca/manhwas
              </Link>{" "}
              (manteniendo redirecciones desde rutas heredadas) e integra
              fuentes y APIs externas como MangaDex. No alojamos ni reclamamos
              titularidad sobre obras de terceros mostradas en el visor.
            </p>
          </section>

          <section
            id="cuentas"
            className="space-y-2.5 border-t border-slate-800/70 pt-6 scroll-mt-24"
          >
            <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-amber-300">
              3. Cuentas, OTP y control de acceso
            </h2>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              El registro requiere validación anti-bot mediante código OTP. Las
              cuentas con correo pendiente de verificación pueden explorar el
              catálogo público, pero tienen restringidas acciones como
              Favoritos, Reportes, cambios de contraseña o perfil y eliminación
              de cuenta hasta completar la verificación de correo.
            </p>
          </section>

          <section
            id="conducta"
            className="space-y-2.5 border-t border-slate-800/70 pt-6 scroll-mt-24"
          >
            <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-amber-300">
              4. Conducta del usuario
            </h2>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              El uso está limitado a fines personales y no comerciales. Queda
              prohibido el scraping automatizado, el abuso de endpoints de OTP o
              reportes, la elusión de controles de verificación y cualquier
              intento de comprometer la integridad del servicio.
            </p>
          </section>

          <section
            id="responsabilidad"
            className="space-y-2.5 border-t border-slate-800/70 pt-6 scroll-mt-24"
          >
            <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-amber-300">
              5. Limitación de responsabilidad
            </h2>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              El servicio se ofrece tal cual, sin garantía de disponibilidad
              ininterrumpida. No somos responsables por caídas, cambios de
              esquema o latencia originados en APIs o proveedores externos.
            </p>
          </section>

          <section
            id="propiedad"
            className="space-y-2.5 border-t border-slate-800/70 pt-6 scroll-mt-24"
          >
            <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-amber-300">
              6. Propiedad intelectual
            </h2>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              La interfaz, arquitectura, código fuente e identidad de MangasRem
              pertenecen a su desarrollador; el uso de la plataforma no otorga
              licencia ni derechos sobre dichos activos.
            </p>
          </section>

          <section
            id="cambios"
            className="space-y-2.5 border-t border-slate-800/70 pt-6 scroll-mt-24"
          >
            <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-amber-300">
              7. Modificaciones
            </h2>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              Podemos actualizar estos términos cuando cambie el producto o la
              normativa aplicable. Continuar usando MangasRem tras su publicación
              implica aceptar la versión vigente.
            </p>
          </section>

          <footer className="flex flex-col gap-3 border-t border-slate-800/80 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <span>&copy; 2026 MangasRem. Todos los derechos reservados.</span>
            <Link
              href="/legal/privacy"
              className="text-amber-300/90 hover:text-amber-200"
            >
              Ver Política de Privacidad →
            </Link>
          </footer>
        </div>
      </main>
    </div>
  );
}