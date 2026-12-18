# RemAi — Handoff / Checkpoint

## Fecha
2026-12-18

## Estado general del proyecto
El proyecto RemAi funciona **100% sobre PostgreSQL local (`MangasRemAi`) con Prisma, Auth local y almacenamiento en `uploads/users/`**. Todas las integraciones heredadas (Clerk, Supabase, Cloudinary, DeepL) han sido eliminadas. `tsc --noEmit` pasa con **0 errores**.

## Fases completadas

### Fase 1: Auth local con Prisma
- `lib/auth/crypto.ts`: hash/verify de contraseñas con `scrypt` + salt aleatorio + `timingSafeEqual`
- `lib/auth/auth.service.ts`: OTP de 6 dígitos generado con `crypto.randomInt`, hasheado con SHA-256 (`codeHash`), TTL 10 min, rate-limiting 5 intentos, bloqueo 10 min (`lockedUntil`)
- `lib/auth/session.ts`: cookie `remai_session` (`httpOnly: true`, `sameSite: "lax"`, `secure` solo producción, TTL 14 días), token hasheado en `Session`, `getClientMeta` (IP + User-Agent), `logActivity` en `ActivityLog`
- `lib/mailer.ts`: transporte SMTP con nodemailer (Gmail `smtp.gmail.com:465`, `secure: true`), fallback de consola `[MAILER_DEV_FALLBACK]` en desarrollo si faltan credenciales SMTP, plantillas dark-mode para registro, restablecimiento de contraseña y recordatorio de cuenta
- `tls: { rejectUnauthorized: false }` condicional solo en `NODE_ENV === "development"`

### Fase 2: Migración completa a 100% local
- Eliminadas integraciones: Clerk, Supabase (`lib/supabase.ts`), Cloudinary (`lib/cloudinary.ts`, `app/actions/Cloudinary.ts`), DeepL (`lib/translator.ts`), tabla/modelo `manga_translations`
- Base de datos `MangasRemAi` con exactamente 7 tablas:
  - `users`, `sessions`, `verification_codes`, `activity_logs`, `favorites`, `comments`, `feedback`
- Almacenamiento local bajo `uploads/users/<userId>/{avatar,banner,comments}`
- Archivos servidos por `app/api/media/[...path]/route.ts` con validación anti path-traversal y `Content-Type` correcto
- Endpoints de auth: `/api/auth/register`, `/api/auth/verify-2fa`, `/api/auth/resend-2fa`, `/api/auth/cancel-2fa`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`, `/api/auth/forgot-password` (y `/verify`, `/reset`, `/resend`)
- UI conectada: `/login`, `/register` (con paso OTP), `/forgot-password` (flujo 3 pasos), `context/AuthContext.tsx` + `useAuth` hook
- Middleware protege `/ControlPanel` (solo `OWNER`/`ADMIN`/`STAFF`), `/favorites` y `/feedback` sin Clerk

## Qué falta probar al volver (pendientes exactos)
1. Flujo E2E completo en navegador: `/register` (correo OTP real de Gmail) → `/login` → favoritos/comentarios con imagen/GIF → `/forgot-password` → `/logout`
2. Verificación de protección de rutas y roles en `/ControlPanel`, `/favorites` y `/feedback`
3. Confirmar que `GET /api/auth/me` no expone campos sensibles (`passwordHash`)
4. Confirmar que el borrado de archivos antiguos en `uploads/users/` funciona correctamente

## Reglas importantes
- `.env` y `/uploads/` **nunca** se suben a Git (están en `.gitignore`)
- Mantener descripciones directas de MangaDex y AniList (sin traductor DeepL)
- No eliminar `prisma/schema.prisma`, `lib/prisma.ts` ni `lib/auth/` sin revisar dependencias

## Revisión de Git (estado antes del commit)

Ejecutar estos comandos antes de hacer commit:

```bash
git status
```

Confirma explícitamente que `.env` y `/uploads/` **NO** aparezcan en staging ni en "untracked files". Ambos están en `.gitignore`:
- `.env*` (línea 34 de `.gitignore`)
- `/uploads/` (línea 35 de `.gitignore`)

## Comando de commit (copiar y pegar, NO ejecutar `git push`)

```bash
git add HANDOFF.md app/ actions/ lib/ prisma/ context/ components/ next.config.ts .env.example package.json package-lock.json && git commit -m "refactor(core): complete local auth, prisma and media migration"
```

**No ejecutes `git push`.** Solo el `git add` y `git commit`. Tú decides cuándo hacer push.
