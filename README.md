# 🌸 MangasRem

> Plataforma de lectura de manga y manhwa con enfoque en experiencia local-first, diseño minimalista y transiciones fluidas. Desarrollada con Next.js 16 (App Router), TypeScript y Tailwind CSS.

---

## 📖 Sobre el proyecto

MangasRem es un lector de manga/manhwa que consume el catálogo de MangaDex y permite a los usuarios explorar títulos, leer capítulos en múltiples modos (carrusel, vertical, webtoon), gestionar favoritos y enviar reportes. La autenticación es propia (sin Clerk ni proveedores externos de identidad) y se basa en sesiones con verificación de correo electrónico.

---

## ✨ Características principales

- **Catálogo de manga y manhwa:** Exploración con filtros por género, estado, orden y clasificación de contenido.
- **Lector de capítulos:** Tres modos de lectura (carrusel, vertical, webtoon) con zoom, navegación por teclado y fallback automático a imágenes de menor peso (`data-saver`) si una página falla.
- **Autenticación propia:** Registro con OTP anti-bot, inicio de sesión, recuperación de contraseña y verificación de correo electrónico (`isEmailVerified`).
- **Gating de cuenta:** Funciones sensibles (favoritos, reportes, cambio de contraseña, edición de perfil, eliminación de cuenta) requieren correo verificado; se bloquean en UI y API (HTTP 403) hasta completar la verificación.
- **Favoritos y reportes:** Sistema de títulos favoritos y formulario de reportes para usuarios autenticados y verificados.
- **Sesiones y seguridad:** Gestión de sesiones en base de datos con cookies `remai_session`, revisión de dispositivos activos y revocación de sesiones.
- **Proxy de imágenes:** Endpoint propio (`/api/proxy/pages`) con lista blanca de hosts, timeout, reintentos breves y caché controlada para evitar cachear URLs firmadas o rotativas de MangaDex.
- **Diseño responsivo:** Interfaz oscura optimizada para móvil, tablet y escritorio con acentos por formato (manga / manhwa).

---

## 🛠️ Stack técnico

| Capa | Tecnología |
|------|------------|
| Framework | Next.js 16.2.9 (App Router, Server Actions) |
| Lenguaje | TypeScript 5 |
| Estilos | Tailwind CSS 4 |
| Animaciones | Framer Motion |
| Carrusel | Embla Carousel |
| Base de datos | PostgreSQL + Prisma ORM |
| Correo transaccional | Nodemailer (SMTP) |
| Iconos | Lucide React, React Icons |
| Lint | ESLint 9 |
| Runtime | React 19, Node.js |

---

## 📦 Requisitos y puesta en marcha en local

### Requisitos previos

- Node.js 20+
- PostgreSQL local (o remoto) accesible
- Un servidor SMTP para envío de correos transaccionales (verificación, cambio de email, cambio de contraseña)

### Instalación

```bash
# 1. Clonar el repositorio
git clone https://github.com/iElaeht/RemAi.git
cd RemAi

# 2. Instalar dependencias
npm install

# 3. Configurar variables de entorno
cp .env.example .env.local
# Editar .env.local con tus valores reales (ver sección abajo)

# 4. Preparar la base de datos
npx prisma migrate dev --name init

# 5. Levantar el servidor de desarrollo
npm run dev
```

La aplicación estará disponible en `http://localhost:3000`.

### 🌐 Desarrollo local en red (`mangasremai.local`)

Para acceder desde otros dispositivos de la red local:

```bash
npm run dev:local
```

Esto levanta Next.js en `http://0.0.0.0:3000`. Luego:

1. Agrega en tu archivo `hosts`:
   ```
   127.0.0.1 mangasremai.local
   ```
2. Accede desde el navegador: `http://mangasremai.local:3000`

> ⚠️ `mangasremai.local` es un dominio de desarrollo local. No modifiques ni agregues `MangasRemAi.com` a menos que seas el propietario del dominio.

---

## 🔐 Variables de entorno

Crea un archivo `.env.local` en la raíz del proyecto con lo siguiente:

```env
# --- Seguridad (general) ---
NEXT_PUBLIC_SECURITY_ENABLED="true"

# --- Base de datos (Prisma / PostgreSQL) ---
DATABASE_URL="postgresql://postgres:tu_password@localhost:5432/MangasRemAi?schema=public"

# --- Correo transaccional (SMTP) ---
SMTP_HOST="smtp.tu-proveedor.com"
SMTP_PORT="465"
SMTP_SECURE="true"
SMTP_USER="tu_correo@tu-dominio.com"
SMTP_PASS="tu_contraseña_o_token_de_aplicacion"
MAIL_FROM="MangasRem <noreply@tu-dominio.com>"

# --- URL pública de la app ---
NEXT_PUBLIC_APP_URL="http://localhost:3000"

# --- Debug de auth local (solo desarrollo) ---
LOCAL_AUTH_DEBUG="true"
```

> ⚠️ No expongas `SMTP_PASS`, `DATABASE_URL` ni ningún secreto en el repositorio. `.env.local` debe estar en `.gitignore`.

---

## 📂 Estructura de carpetas clave

```
RemAi/
├── app/                          # Rutas App Router (Next.js)
│   ├── (auth)/                   # Páginas de autenticación (login, register, forgot-password)
│   ├── (main)/                   # Páginas principales (discover, biblioteca, details, settings, watch)
│   │   ├── biblioteca/           # Catálogo unificado (/biblioteca/mangas, /biblioteca/manhwas)
│   │   ├── discover/             # Página de descubrimiento
│   │   ├── details/              # Detalle de manga/manhwa
│   │   ├── settings/             # Configuración de cuenta (perfil, contraseña, correo, sesiones)
│   │   ├── watch/                # Lector de capítulos
│   │   └── favorites/            # Listado de favoritos
│   ├── api/                      # API Routes
│   │   ├── auth/                 # Autenticación (login, register, verify, reset, sesiones)
│   │   ├── read/[id]/            # Lector de capítulo (MangaDex at-home server)
│   │   ├── chapter/              # Listado de capítulos de un manga
│   │   ├── proxy/pages/          # Proxy de imágenes con whitelist y timeout
│   │   ├── favorites/            # Gestión de favoritos (requiere email verificado)
│   │   ├── feedback/             # Reportes de usuarios (requiere email verificado)
│   │   ├── mangas/               # Catálogo de mangas (MangaDex)
│   │   ├── manhwas/              # Catálogo de manhwas (MangaDex)
│   │   ├── comments/             # Comentarios de títulos
│   │   ├── search/               # Búsqueda de títulos
│   │   └── media/[...path]/      # Archivos multimedia locales
│   ├── actions/                  # Server Actions (comentarios, subida de media)
│   ├── feedback/                 # Página de reportes
│   ├── legal/                    # Privacidad y términos
│   ├── ControlPanel/             # Panel de administración (staff)
│   ├── page.tsx                  # Homepage (showcase)
│   ├── layout.tsx                # Layout raíz con AuthProvider
│   └── globals.css               # Estilos globales
├── components/
│   ├── reader/                   # Lector (WatchReader, ReaderView, Carousel, Vertical, Webtoon, ResilientChapterImage)
│   ├── biblioteca/               # LibraryContent, LibraryFilters, LibraryGrid
│   ├── manga/                    # MangaView, detalles, capítulos, comentarios
│   ├── settings/                 # Secciones de ajustes (perfil, contraseña, correo, sesiones, danger zone)
│   ├── favorites/                # Lista de favoritos del usuario
│   ├── layout/                   # Navbar, Footer, CookieBanner
│   ├── common/                   # NavbarSearch, Pagination, MediaCard, MangaSlider
│   └── profile/                  # Perfil de usuario, bio, avatar
├── context/
│   └── AuthContext.tsx           # Contexto de autenticación y sesión
├── lib/
│   ├── auth/
│   │   ├── auth.service.ts       # Lógica de auth: registro, login, OTP, verificación de correo
│   │   ├── session.ts            # Gestión de sesiones en BD
│   │   ├── safeRedirect.ts       # Utilidad anti open-redirect
│   │   └── route-matcher.ts      # Matcher de rutas para middleware
│   ├── mangadex.ts               # Cliente MangaDex
│   ├── mangadex-cache.ts         # Caché en memoria con TTL y deduplicación
│   ├── anilist.ts                # Cliente AniList (calificaciones)
│   ├── biblioteca/catalogService.ts
│   ├── mailer.ts                 # Plantillas de correo transaccional
│   └── storage/localMedia.ts     # Almacenamiento de medios locales
├── prisma/
│   └── schema.prisma             # Esquema de base de datos (usuarios, sesiones, códigos de verificación)
├── hooks/
│   ├── useMedia.ts               # Hook para consumo paginado del catálogo
│   └── useZoom.ts                # Control de zoom del lector
├── types/
│   ├── mangadex.ts               # Tipos de respuestas de MangaDex
│   ├── comment.ts                # Tipos de comentarios
│   └── library.ts                # Tipos de biblioteca
├── data/
│   └── tagDictionary.ts          # Diccionario de géneros y etiquetas
├── next.config.ts                # Configuración de Next.js (redirects, imágenes)
├── middleware.ts                 # Middleware de protección de rutas y sesiones
├── package.json                  # Scripts y dependencias
└── tsconfig.json                 # Configuración de TypeScript
```

---

## 🔐 Flujo de autenticación y verificación de correo

1. **Registro:** El usuario se registra con email/usuario y contraseña. Se genera un OTP de 6 dígitos enviado por correo. La cuenta se crea con `isEmailVerified: false`.
2. **Verificación de correo:** El usuario ingresa el OTP en `/api/auth/register/verify`. Esto habilita la sesión (anti-bot) pero **no** marca el correo como verificado aún.
3. **Verificación definitiva:** Desde `/settings/account` (sección Correo), el usuario solicita y verifica un código para marcar `isEmailVerified: true`.
4. **Gating:** Mientras `isEmailVerified === false`, el usuario puede navegar y leer, pero no puede usar favoritos, reportes, cambiar contraseña, editar perfil ni eliminar su cuenta. La API devuelve 403 en esas rutas y la UI las muestra deshabilitadas con tooltip informativo.

---

## 🖥️ Scripts disponibles

```bash
npm run dev       # Servidor de desarrollo (localhost:3000)
npm run dev:local # Servidor de desarrollo en red (0.0.0.0:3000, para mangasremai.local)
npm run build     # Build de producción
npm run start     # Servidor de producción
npm run lint      # Ejecutar ESLint
```

---

## ☁️ Despliegue

1. Importa el repositorio de GitHub (`iElaeht/RemAi`) en tu plataforma de despliegue (Vercel, Railway, etc.).
2. Configura el **Root Directory** si el repo contiene otros proyectos.
3. Añade las variables de entorno del panel de despliegue (ver sección 🔐).
4. Ejecuta `npx prisma migrate deploy` en el entorno de producción para aplicar migraciones.
5. Haz deploy.

---

## 🔌 Notas de acceso remoto (opcional / futuro homelab)

Para acceder a la instancia local desde fuera de tu red sin exponer puertos directamente, se puede usar:

- **Tailscale:** Red mesh privada que permite acceder a `http://mangasremai.local:3000` desde cualquier dispositivo con Tailscale instalado, sin abrir puertos en el router.
- **Túnel SSH:** `ssh -L 3000:localhost:3000 usuario@servidor` para acceso temporal.
- **Proxy inverso (futuro):** En un entorno homelab estable, se podría montar un reverse proxy (Nginx / Caddy) con SSL delante de Next.js.

Esta sección es opcional y se ajusta según la infraestructura de despliegue.

---

## 👤 Autor

Desarrollado por **[iElaeht]** (https://github.com/iElaeht).

---

## 📄 Licencia

Este proyecto está bajo la licencia **MIT**. Consulta el archivo [LICENSE](LICENSE) para más detalles.
