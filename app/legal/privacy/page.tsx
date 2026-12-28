import Link from "next/link";
import Navbar from "@/components/layout/Navbar";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Política de Privacidad | MangasRem",
};

const SECTIONS = [
  { id: "datos", label: "1. Datos" },
  { id: "verificacion", label: "2. OTP y verificación" },
  { id: "uso", label: "3. Uso" },
  { id: "cookies", label: "4. Sesiones y cookies" },
  { id: "derechos", label: "5. Derechos" },
  { id: "contacto", label: "6. Contacto" },
];

export default function PrivacyPolicy() {
  return (
    <div className="min-h-screen bg-[#0b1120] text-slate-100">
      <Navbar />

      <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-16">
        <header className="mb-8 text-center sm:text-left">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-amber-300/20 bg-amber-400/[0.06] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-200">
            Marco Legal
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Política de Privacidad
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Última actualización: 28 de diciembre de 2026
          </p>

          <nav
            aria-label="Secciones de la política"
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
          <section id="datos" className="space-y-2.5 scroll-mt-24">
            <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-amber-300">
              1. Información que recopilamos
            </h2>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              En MangasRem recopilamos únicamente los datos necesarios para operar
              tu cuenta: correo electrónico, nombre de usuario, rol, estado de
              verificación de correo (<code className="text-amber-200">isEmailVerified</code>)
              y preferencias opcionales de perfil (avatar, banner o biografía).
            </p>
          </section>

          <section
            id="verificacion"
            className="space-y-2.5 border-t border-slate-800/70 pt-6 scroll-mt-24"
          >
            <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-amber-300">
              2. Códigos OTP y verificación de correo
            </h2>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              Durante el registro enviamos códigos OTP de 6 dígitos con fines
              anti-bot y de seguridad; los códigos se almacenan hasheados y con
              vigencia limitada. Confirmar el OTP inicial habilita la sesión para
              lectura, mientras que la verificación de correo en Configuración
              desbloquea funciones sensibles como Favoritos, Reportes, cambio de
              contraseña, edición de perfil y eliminación de cuenta.
            </p>
          </section>

          <section
            id="uso"
            className="space-y-2.5 border-t border-slate-800/70 pt-6 scroll-mt-24"
          >
            <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-amber-300">
              3. Uso de la información
            </h2>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              Utilizamos tus datos exclusivamente para autenticar sesiones,
              proteger endpoints sensibles, gestionar listas de favoritos y
              atender reportes enviados desde el Centro de Ayuda. No vendemos ni
              cedemos tu información personal a terceros con fines publicitarios.
            </p>
          </section>

          <section
            id="cookies"
            className="space-y-2.5 border-t border-slate-800/70 pt-6 scroll-mt-24"
          >
            <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-amber-300">
              4. Cookies, sesiones y dispositivos
            </h2>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              Empleamos cookies de sesión estrictamente necesarias para mantener
              tu acceso activo y registrar sesiones vigentes. Puedes revisar o
              cerrar dispositivos desde Configuración y actualizar el estado de
              tu sesión en tiempo real tras verificar tu correo.
            </p>
          </section>

          <section
            id="derechos"
            className="space-y-2.5 border-t border-slate-800/70 pt-6 scroll-mt-24"
          >
            <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-amber-300">
              5. Seguridad y derechos del usuario
            </h2>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              Aplicamos controles de acceso en interfaz y API (incluyendo
              bloqueos <code className="text-amber-200">403</code> cuando el
              correo no está verificado). Una vez verificada tu cuenta, puedes
              editar tu perfil, cambiar tu contraseña o solicitar la eliminación
              definitiva de tu cuenta desde Configuración.
            </p>
          </section>

          <section
            id="contacto"
            className="space-y-2.5 border-t border-slate-800/70 pt-6 scroll-mt-24"
          >
            <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-amber-300">
              6. Contacto
            </h2>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              Para dudas sobre privacidad o solicitudes de soporte, escríbenos
              desde el{" "}
              <Link
                href="/feedback"
                className="font-medium text-amber-300 underline-offset-4 hover:underline"
              >
                Centro de Ayuda
              </Link>{" "}
              o a través de nuestros canales oficiales de la comunidad.
            </p>
          </section>

          <footer className="flex flex-col gap-3 border-t border-slate-800/80 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <span>&copy; 2026 MangasRem. Todos los derechos reservados.</span>
            <Link
              href="/legal/terms"
              className="text-amber-300/90 hover:text-amber-200"
            >
              Ver Términos de Uso →
            </Link>
          </footer>
        </div>
      </main>
    </div>
  );
}