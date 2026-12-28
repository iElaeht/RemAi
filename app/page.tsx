"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import {
  User,
  Compass,
  Sparkles,
  Layers,
  ShieldCheck,
  ArrowUpRight,
  BookOpen,
  Smartphone,
  Library,
  ChevronDown,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import Footer from "@/components/layout/Footer";
import UserProfileMenu, {
  FreezeGif,
  isSafeMediaUrl,
} from "@/components/profile/UserProfileMenu";

interface ShowcaseTitle {
  id: string;
  title: string;
  tag: string;
  summary: string;
  coverUrl: string;
  href: string;
}

interface AuthUserWithMedia {
  email?: string;
  username?: string | null;
  role?: string;
  isEmailVerified?: boolean;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
  bannerColor?: string | null;
}

const FALLBACK_MANGAS: ShowcaseTitle[] = [
  {
    id: "berserk-ref",
    title: "Berserk",
    tag: "Seinen · Dark Fantasy",
    summary: "Tinta densa, duelos implacables y una travesía marcada por el destino.",
    coverUrl: "https://cdn.myanimelist.net/images/manga/1/157897l.jpg",
    href: "/biblioteca/mangas",
  },
  {
    id: "vagabond-ref",
    title: "Vagabond",
    tag: "Seinen · Histórico",
    summary: "El camino de Musashi entre el pincel, la espada y el silencio.",
    coverUrl: "https://cdn.myanimelist.net/images/manga/1/259070l.jpg",
    href: "/biblioteca/mangas",
  },
  {
    id: "monster-ref",
    title: "Monster",
    tag: "Thriller · Psicológico",
    summary: "Un cirujano persigue la sombra moral de una decisión pasada.",
    coverUrl: "https://cdn.myanimelist.net/images/manga/3/258224l.jpg",
    href: "/biblioteca/mangas",
  },
  {
    id: "vinland-saga-ref",
    title: "Vinland Saga",
    tag: "Aventura · Drama",
    summary: "De las costas heladas a la búsqueda de una tierra sin cadenas.",
    coverUrl: "https://cdn.myanimelist.net/images/manga/2/188925l.jpg",
    href: "/biblioteca/mangas",
  },
];

const FALLBACK_MANHWAS: ShowcaseTitle[] = [
  {
    id: "solo-leveling-ref",
    title: "Solo Leveling",
    tag: "Acción · Fantasía",
    summary: "Un cazador de rango más bajo despierta un sistema sin límites.",
    coverUrl: "https://cdn.myanimelist.net/images/manga/3/222295l.jpg",
    href: "/biblioteca/manhwas",
  },
  {
    id: "omniscient-reader-ref",
    title: "Omniscient Reader's Viewpoint",
    tag: "Fantasía · Drama",
    summary: "El único lector que conoce el final de una novela convertida en mundo.",
    coverUrl: "https://cdn.myanimelist.net/images/manga/3/246148l.jpg",
    href: "/biblioteca/manhwas",
  },
  {
    id: "tower-of-god-ref",
    title: "Tower of God",
    tag: "Aventura · Misterio",
    summary: "Ascender cada piso exige alianzas frágiles y pruebas mortales.",
    coverUrl: "https://cdn.myanimelist.net/images/manga/1/195515l.jpg",
    href: "/biblioteca/manhwas",
  },
  {
    id: "tbate-ref",
    title: "The Beginning After The End",
    tag: "Isekai · Acción",
    summary: "Una segunda vida con memoria intacta en un continente mágico.",
    coverUrl: "https://cdn.myanimelist.net/images/manga/2/253057l.jpg",
    href: "/biblioteca/manhwas",
  },
];

const PILLARS = [
  {
    icon: Layers,
    title: "Manga y Manhwa separados con criterio",
    description:
      "Cada formato conserva su lectura natural sin mezclar fichas, etiquetas ni hábitos de navegación.",
  },
  {
    icon: Sparkles,
    title: "Edición pensada para el detalle",
    description:
      "Tipografía limpia, contrastes calibrados para sesiones largas y transiciones suaves entre capítulos.",
  },
  {
    icon: ShieldCheck,
    title: "Cuenta y acceso sin fricción",
    description:
      "Verificación por correo, sesiones cuidadas y una entrada directa para conservar tu historial.",
  },
];

const REVEAL_VARIANTS = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] as const },
  },
};

type AniListMediaItem = {
  id: number;
  title?: { english?: string | null; romaji?: string | null };
  genres?: string[] | null;
  description?: string | null;
  coverImage?: { extraLarge?: string | null; large?: string | null };
};

async function fetchAniListByFormat(
  format: "MANGA" | "MANHWA",
  fallback: ShowcaseTitle[],
): Promise<ShowcaseTitle[]> {
  const query = `
    query ($country: CountryCode, $perPage: Int) {
      Page(page: 1, perPage: $perPage) {
        media(type: MANGA, countryOfOrigin: $country, sort: POPULARITY_DESC) {
          id
          title { english romaji }
          genres
          description(asHtml: false)
          coverImage { extraLarge large }
        }
      }
    }
  `;

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 4500);

  try {
    const res = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        query,
        variables: {
          country: format === "MANGA" ? "JP" : "KR",
          perPage: 4,
        },
      }),
    });

    if (!res.ok) return fallback;

    const json = (await res.json()) as {
      data?: { Page?: { media?: AniListMediaItem[] } };
    };
    const items = json.data?.Page?.media;
    if (!Array.isArray(items) || items.length === 0) return fallback;

    const baseHref = format === "MANGA" ? "/biblioteca/mangas" : "/biblioteca/manhwas";

    return items.map((media, index) => {
      const title =
        media.title?.english ||
        media.title?.romaji ||
        fallback[index]?.title ||
        "Título";
      const genres = (media.genres ?? []).slice(0, 2);
      const tag =
        genres.length > 0
          ? genres.join(" · ")
          : fallback[index]?.tag || format;
      const cleanDesc = (media.description ?? "")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      const summary =
        cleanDesc.length > 110
          ? `${cleanDesc.slice(0, 107).trim()}...`
          : cleanDesc || fallback[index]?.summary || "";
      const coverUrl =
        media.coverImage?.extraLarge ||
        media.coverImage?.large ||
        fallback[index]?.coverUrl ||
        "";

      return {
        id: String(media.id),
        title,
        tag,
        summary,
        coverUrl,
        href: baseHref,
      };
    });
  } catch {
    return fallback;
  } finally {
    window.clearTimeout(timeout);
  }
}

function ShowcaseGrid({
  id,
  badge,
  title,
  subtitle,
  items,
  icon: Icon,
}: {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  items: ShowcaseTitle[];
  icon: typeof BookOpen;
}) {
  return (
    <motion.section
      id={id}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: "some" }}
      variants={REVEAL_VARIANTS}
      className="mx-auto max-w-7xl px-4 py-10 sm:px-8 sm:py-16 md:px-14 lg:px-20 lg:py-20"
    >
      <div className="mb-6 flex flex-col justify-between gap-2.5 border-b border-white/10 pb-4 sm:mb-10 sm:gap-4 sm:pb-6 md:flex-row md:items-end">
        <div className="space-y-1 sm:space-y-2">
          <div className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-rose-400 sm:text-xs">
            <Icon size={13} />
            <span>{badge}</span>
          </div>
          <h2 className="text-xl font-bold tracking-tight text-white sm:text-4xl md:text-5xl">
            {title}
          </h2>
        </div>
        <p className="max-w-md text-xs text-neutral-400 sm:text-sm">
          {subtitle}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4 lg:gap-6">
        {items.map((item, idx) => (
          <motion.article
            key={item.id}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: "some" }}
            transition={{
              duration: 0.4,
              delay: idx * 0.05,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="group relative flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0d111a]/80 transition-colors hover:border-rose-400/40 sm:rounded-2xl"
          >
            <Link href={item.href} className="flex flex-1 flex-col">
              <div className="relative aspect-[2/3] w-full overflow-hidden bg-neutral-900 sm:aspect-[3/4]">
                <img
                  src={item.coverUrl}
                  alt={`${item.title} — ${badge.toLowerCase()}`}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0d111a] via-transparent to-transparent" />
                <span className="absolute left-2 top-2 rounded-full border border-white/15 bg-[#07090f]/75 px-2 py-0.5 text-[9px] font-semibold tracking-wider text-rose-200 backdrop-blur-sm sm:left-3 sm:top-3 sm:px-2.5 sm:text-[10px]">
                  {badge}
                </span>
              </div>

              <div className="flex flex-1 flex-col space-y-1.5 p-3 sm:space-y-2 sm:p-5">
                <p className="line-clamp-1 text-[10px] font-medium text-rose-300/90 sm:text-[11px]">
                  {item.tag}
                </p>
                <h3 className="line-clamp-1 text-sm font-bold text-white sm:text-lg">
                  {item.title}
                </h3>
                <p className="line-clamp-2 text-[11px] leading-snug text-neutral-400 sm:line-clamp-3 sm:text-xs sm:leading-relaxed">
                  {item.summary}
                </p>
              </div>
            </Link>
          </motion.article>
        ))}
      </div>
    </motion.section>
  );
}

export default function HomePage() {
  const { isAuthenticated, isLoading, user, signOut } = useAuth();
  const typedUser = user as AuthUserWithMedia | null;

  const [isScrolled, setIsScrolled] = useState(false);
  const [mangas, setMangas] = useState<ShowcaseTitle[]>(FALLBACK_MANGAS);
  const [manhwas, setManhwas] = useState<ShowcaseTitle[]>(FALLBACK_MANHWAS);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isAvatarHovered, setIsAvatarHovered] = useState(false);
  const [brokenAvatarSrc, setBrokenAvatarSrc] = useState<string | null>(null);
  const [menuPosition, setMenuPosition] = useState<{
    top: number;
    left: number;
  } | null>(null);

  const profileBtnRef = useRef<HTMLButtonElement>(null);

  const customAvatarUrl = isSafeMediaUrl(typedUser?.avatarUrl);
  const customBannerUrl = isSafeMediaUrl(typedUser?.bannerUrl);
  const showAvatarImage =
    Boolean(customAvatarUrl) && brokenAvatarSrc !== customAvatarUrl;

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    let active = true;

    void Promise.all([
      fetchAniListByFormat("MANGA", FALLBACK_MANGAS),
      fetchAniListByFormat("MANHWA", FALLBACK_MANHWAS),
    ]).then(([nextMangas, nextManhwas]) => {
      if (!active) return;
      setMangas(nextMangas);
      setManhwas(nextManhwas);
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isProfileMenuOpen) return;

    const syncPosition = () => {
      const btn = profileBtnRef.current;
      if (!btn) return;
      const width = Math.min(356, Math.max(220, window.innerWidth - 32));
      const rect = btn.getBoundingClientRect();
      const left = Math.min(
        Math.max(16, rect.right - width),
        window.innerWidth - width - 16,
      );
      setMenuPosition({
        top: Math.round(rect.bottom + 10),
        left: Math.round(left),
      });
    };

    syncPosition();
    window.addEventListener("resize", syncPosition);
    window.addEventListener("scroll", syncPosition, { passive: true });
    return () => {
      window.removeEventListener("resize", syncPosition);
      window.removeEventListener("scroll", syncPosition);
    };
  }, [isProfileMenuOpen]);

  const displayName = typedUser?.username?.trim() || "Mi perfil";

  return (
    <div className="min-h-screen bg-[#07090f] text-neutral-50">
      {/* Navbar inteligente con navegación agrupada y avatar protagonista */}
      <motion.nav
        aria-label="Navegación principal"
        className="fixed top-0 z-50 flex h-14 w-full items-center justify-between px-4 transition-colors duration-300 sm:h-16 sm:px-8 md:h-20 md:px-14 lg:px-20"
        animate={{
          backgroundColor: isScrolled
            ? "rgba(7, 9, 15, 0.85)"
            : "rgba(7, 9, 15, 0)",
          backdropFilter: isScrolled ? "blur(12px)" : "blur(0px)",
        }}
      >
        <Link
          href="/"
          className="text-base font-black tracking-tight text-white sm:text-xl md:text-2xl"
        >
          Mangas<span className="text-rose-400">Rem</span>
        </Link>

        <div className="flex items-center gap-3 sm:gap-5">
          {/* Grupo de navegación pública */}
          <div className="hidden items-center gap-1 sm:flex">
            <Link
              href="/discover"
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-neutral-200 transition-colors hover:bg-white/10 hover:text-white"
            >
              <Compass size={15} className="text-rose-400" />
              <span>Descubrir</span>
            </Link>
            <Link
              href="/biblioteca/mangas"
              className="hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-neutral-200 transition-colors hover:bg-white/10 hover:text-white md:inline-flex"
            >
              <Library size={15} className="text-rose-400" />
              <span>Biblioteca</span>
            </Link>
          </div>

          {/* Divisor sutil entre navegación y cuenta */}
          <span
            aria-hidden="true"
            className="hidden h-5 w-px bg-white/15 sm:block"
          />

          {/* Bloque de cuenta */}
          {isLoading ? (
            <div
              aria-hidden="true"
              className="h-9 w-28 animate-pulse rounded-full bg-white/10"
            />
          ) : isAuthenticated ? (
            <button
              ref={profileBtnRef}
              type="button"
              aria-label="Abrir menú de perfil"
              aria-expanded={isProfileMenuOpen}
              onMouseEnter={() => setIsAvatarHovered(true)}
              onMouseLeave={() => setIsAvatarHovered(false)}
              onFocus={() => setIsAvatarHovered(true)}
              onBlur={() => setIsAvatarHovered(false)}
              onClick={() => setIsProfileMenuOpen((prev) => !prev)}
              className="group inline-flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1 text-sm font-medium text-neutral-100 transition-colors hover:bg-white/[0.06] hover:text-white"
            >
              {showAvatarImage && customAvatarUrl ? (
                <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full ring-2 ring-white/15 transition-all group-hover:ring-rose-400/50 sm:h-10 sm:w-10">
                  <FreezeGif
                    src={customAvatarUrl}
                    alt={displayName}
                    active={isAvatarHovered || isProfileMenuOpen}
                    onError={() => setBrokenAvatarSrc(customAvatarUrl)}
                    className="h-full w-full object-cover"
                  />
                </div>
              ) : (
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 ring-2 ring-white/15 transition-all group-hover:ring-rose-400/50 sm:h-10 sm:w-10">
                  <User size={18} className="text-neutral-200" />
                </span>
              )}
              <span className="hidden max-w-[140px] truncate sm:inline">
                {displayName}
              </span>
              <ChevronDown
                size={15}
                className={`text-neutral-400 transition-transform duration-200 group-hover:text-white ${
                  isProfileMenuOpen ? "rotate-180 text-white" : ""
                }`}
              />
            </button>
          ) : (
            <div className="flex items-center gap-2 sm:gap-3">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-neutral-200 transition-colors hover:bg-white/10 hover:text-white sm:text-sm"
              >
                <User size={15} className="text-rose-400" />
                <span>Login</span>
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center rounded-full bg-rose-500 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-rose-400 sm:text-sm"
              >
                Register
              </Link>
            </div>
          )}
        </div>
      </motion.nav>

      {isAuthenticated && typedUser && (
        <UserProfileMenu
          isOpen={isProfileMenuOpen}
          onClose={() => setIsProfileMenuOpen(false)}
          triggerRef={profileBtnRef}
          anchorStyle={
            menuPosition
              ? { top: `${menuPosition.top}px`, left: `${menuPosition.left}px` }
              : undefined
          }
          user={{
            username: typedUser.username ?? "",
            email: typedUser.email ?? "",
            role: typedUser.role ?? "USER",
            isEmailVerified: typedUser.isEmailVerified ?? false,
            avatarUrl: customAvatarUrl,
            bannerUrl: customBannerUrl,
            bannerColor: typedUser.bannerColor ?? null,
          }}
          onSignOut={async () => {
            await signOut();
            setIsProfileMenuOpen(false);
          }}
        />
      )}

      {/* Hero responsivo para mobile, tablet y desktop */}
      <header className="relative flex min-h-[70svh] items-end overflow-hidden px-4 pb-10 pt-24 sm:min-h-[80svh] sm:px-8 sm:pb-16 sm:pt-28 md:min-h-[86vh] md:px-14 md:pb-20 lg:px-20 lg:pb-24">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1578632767115-351597cf2477?q=80&w=2000')] bg-cover bg-center opacity-45"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#07090f] via-[#07090f]/70 to-[#07090f]/35"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-1/4 h-64 w-64 rounded-full bg-rose-500/15 blur-3xl sm:h-80 sm:w-80"
        />

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 w-full max-w-3xl space-y-4 sm:space-y-6"
        >
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-rose-300/90 sm:text-xs">
            Archivo editorial · MangasRem
          </p>
          <h1 className="text-3xl font-extrabold leading-[1.02] tracking-tight text-white sm:text-6xl md:text-7xl lg:text-8xl">
            Historias que se quedan en la{" "}
            <span className="text-neutral-400">memoria.</span>
          </h1>
          <p className="max-w-xl text-xs leading-relaxed text-neutral-300 sm:text-base md:text-lg">
            Un espacio sobrio para descubrir manga y manhwa con enfoque en el
            arte, el ritmo de lectura y una experiencia sin ruido visual.
          </p>

          <div className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:items-center sm:gap-3 sm:pt-2">
            {isLoading ? (
              <div
                aria-hidden="true"
                className="h-12 w-full animate-pulse rounded-full bg-white/10 sm:w-48"
              />
            ) : isAuthenticated ? (
              <Link
                href="/discover"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-rose-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-rose-500/20 transition-all hover:bg-rose-400 sm:w-auto sm:px-8 sm:py-3.5 sm:text-base"
              >
                <Compass size={18} />
                <span>Ir a Descubrir</span>
                <ArrowUpRight size={18} />
              </Link>
            ) : (
              <>
                <Link
                  href="/register"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-rose-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-rose-500/20 transition-all hover:bg-rose-400 sm:w-auto sm:px-8 sm:py-3.5 sm:text-base"
                >
                  <span>Crear cuenta gratis</span>
                  <ArrowUpRight size={18} />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-5 py-3 text-sm font-semibold text-neutral-100 transition-colors hover:border-white/30 hover:bg-white/10 sm:w-auto sm:px-6 sm:py-3.5 sm:text-base"
                >
                  <span>Ya tengo cuenta</span>
                </Link>
              </>
            )}
          </div>
        </motion.div>
      </header>

      {/* Categoría 1: Mangas */}
      <ShowcaseGrid
        id="mangas"
        badge="MANGA"
        title="Mangas"
        subtitle="Títulos reales traídos desde el catálogo con sus etiquetas y portadas."
        items={mangas}
        icon={BookOpen}
      />

      {/* Categoría 2: Manhwas */}
      <ShowcaseGrid
        id="manhwas"
        badge="MANHWA"
        title="Manhwas"
        subtitle="Obras coreanas en formato vertical con sus géneros y portadas actuales."
        items={manhwas}
        icon={Smartphone}
      />

      {/* Bloque informativo minimalista con scroll reveal */}
      <motion.section
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: "some" }}
        variants={REVEAL_VARIANTS}
        className="border-t border-white/10 bg-[#0a0d14]/70 px-4 py-12 sm:px-8 sm:py-16 md:px-14 md:py-24 lg:px-20"
      >
        <div className="mx-auto max-w-7xl space-y-8 sm:space-y-14">
          <div className="max-w-2xl space-y-2 sm:space-y-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-rose-400 sm:text-xs">
              Enfoque
            </p>
            <h2 className="text-xl font-bold tracking-tight text-white sm:text-3xl md:text-4xl">
              Menos distracciones, más lectura.
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 md:gap-8">
            {PILLARS.map(({ icon: Icon, title, description }, idx) => (
              <motion.div
                key={title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: "some" }}
                transition={{
                  duration: 0.45,
                  delay: idx * 0.08,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="space-y-2 border-l border-rose-400/35 pl-4 sm:space-y-2.5 sm:pl-5"
              >
                <Icon size={18} className="text-rose-400 sm:h-5 sm:w-5" />
                <h3 className="text-sm font-semibold text-white sm:text-base">
                  {title}
                </h3>
                <p className="text-xs leading-relaxed text-neutral-400 sm:text-sm">
                  {description}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </motion.section>

      <Footer />
    </div>
  );
}