"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import {
  User,
  Compass,
  Sparkles,
  Layers,
  ShieldCheck,
  ArrowUpRight,
  BookOpen,
  Smartphone,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import Footer from "@/components/layout/Footer";

interface ShowcaseTitle {
  id: string;
  title: string;
  tag: string;
  summary: string;
  coverUrl: string;
}

const FALLBACK_MANGAS: ShowcaseTitle[] = [
  {
    id: "berserk-ref",
    title: "Berserk",
    tag: "Seinen · Dark Fantasy",
    summary: "Tinta densa, duelos implacables y una travesía marcada por el destino.",
    coverUrl: "https://cdn.myanimelist.net/images/manga/1/157897l.jpg",
  },
  {
    id: "vagabond-ref",
    title: "Vagabond",
    tag: "Seinen · Histórico",
    summary: "El camino de Musashi entre el pincel, la espada y el silencio.",
    coverUrl: "https://cdn.myanimelist.net/images/manga/1/259070l.jpg",
  },
  {
    id: "monster-ref",
    title: "Monster",
    tag: "Thriller · Psicológico",
    summary: "Un cirujano persigue la sombra moral de una decisión pasada.",
    coverUrl: "https://cdn.myanimelist.net/images/manga/3/258224l.jpg",
  },
  {
    id: "vinland-saga-ref",
    title: "Vinland Saga",
    tag: "Aventura · Drama",
    summary: "De las costas heladas a la búsqueda de una tierra sin cadenas.",
    coverUrl: "https://cdn.myanimelist.net/images/manga/2/188925l.jpg",
  },
];

const FALLBACK_MANHWAS: ShowcaseTitle[] = [
  {
    id: "solo-leveling-ref",
    title: "Solo Leveling",
    tag: "Acción · Fantasía",
    summary: "Un cazador de rango más bajo despierta un sistema sin límites.",
    coverUrl: "https://cdn.myanimelist.net/images/manga/3/222295l.jpg",
  },
  {
    id: "omniscient-reader-ref",
    title: "Omniscient Reader's Viewpoint",
    tag: "Fantasía · Drama",
    summary: "El único lector que conoce el final de una novela convertida en mundo.",
    coverUrl: "https://cdn.myanimelist.net/images/manga/3/246148l.jpg",
  },
  {
    id: "tower-of-god-ref",
    title: "Tower of God",
    tag: "Aventura · Misterio",
    summary: "Ascender cada piso exige alianzas frágiles y pruebas mortales.",
    coverUrl: "https://cdn.myanimelist.net/images/manga/1/195515l.jpg",
  },
  {
    id: "tbate-ref",
    title: "The Beginning After The End",
    tag: "Isekai · Acción",
    summary: "Una segunda vida con memoria intacta en un continente mágico.",
    coverUrl: "https://cdn.myanimelist.net/images/manga/2/253057l.jpg",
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
  hidden: { opacity: 0, y: 24 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] as const },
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
        cleanDesc.length > 115
          ? `${cleanDesc.slice(0, 112).trim()}...`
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
      className="mx-auto max-w-7xl px-4 py-14 sm:px-8 md:px-14 md:py-20 lg:px-20"
    >
      <div className="mb-8 flex flex-col justify-between gap-3 border-b border-white/10 pb-5 sm:mb-10 sm:gap-4 sm:pb-6 md:flex-row md:items-end">
        <div className="space-y-1.5 sm:space-y-2">
          <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-rose-400 sm:text-xs">
            <Icon size={14} />
            <span>{badge}</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-white sm:text-4xl md:text-5xl">
            {title}
          </h2>
        </div>
        <p className="max-w-md text-xs text-neutral-400 sm:text-sm">
          {subtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4 lg:gap-6">
        {items.map((item, idx) => (
          <motion.article
            key={item.id}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: "some" }}
            transition={{
              duration: 0.45,
              delay: idx * 0.06,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="group relative flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0d111a]/80 transition-colors hover:border-rose-400/40"
          >
            <div className="relative aspect-[3/4] w-full overflow-hidden bg-neutral-900">
              <img
                src={item.coverUrl}
                alt={`${item.title} — ${badge.toLowerCase()}`}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0d111a] via-transparent to-transparent" />
              <span className="absolute left-3 top-3 rounded-full border border-white/15 bg-[#07090f]/75 px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-rose-200 backdrop-blur-sm">
                {badge}
              </span>
            </div>

            <div className="flex flex-1 flex-col space-y-2 p-4 sm:p-5">
              <p className="text-[11px] font-medium text-rose-300/90">
                {item.tag}
              </p>
              <h3 className="line-clamp-1 text-base font-bold text-white sm:text-lg">
                {item.title}
              </h3>
              <p className="line-clamp-3 text-xs leading-relaxed text-neutral-400">
                {item.summary}
              </p>
            </div>
          </motion.article>
        ))}
      </div>
    </motion.section>
  );
}

export default function HomePage() {
  const { isAuthenticated, isLoading, user } = useAuth();
  const [isScrolled, setIsScrolled] = useState(false);
  const [mangas, setMangas] = useState<ShowcaseTitle[]>(FALLBACK_MANGAS);
  const [manhwas, setManhwas] = useState<ShowcaseTitle[]>(FALLBACK_MANHWAS);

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

  const displayName = user?.username?.trim() || "Mi perfil";

  return (
    <div className="min-h-screen bg-[#07090f] text-neutral-50">
      {/* Navbar minimalista con acceso inteligente según sesión */}
      <motion.nav
        aria-label="Navegación principal"
        className="fixed top-0 z-50 flex h-16 w-full items-center justify-between px-4 transition-colors duration-300 sm:px-8 md:h-20 md:px-14 lg:px-20"
        animate={{
          backgroundColor: isScrolled
            ? "rgba(7, 9, 15, 0.82)"
            : "rgba(7, 9, 15, 0)",
          backdropFilter: isScrolled ? "blur(12px)" : "blur(0px)",
        }}
      >
        <Link
          href="/"
          className="text-lg font-black tracking-tight text-white sm:text-xl md:text-2xl"
        >
          Mangas<span className="text-rose-400">Rem</span>
        </Link>

        {isLoading ? (
          <div
            aria-hidden="true"
            className="h-8 w-24 animate-pulse rounded-full bg-white/10"
          />
        ) : isAuthenticated ? (
          <div className="flex items-center gap-3 sm:gap-5">
            <Link
              href={user?.username ? `/profile/${encodeURIComponent(user.username)}` : "/profile"}
              className="hidden items-center gap-1.5 text-sm font-medium text-neutral-300 transition-colors hover:text-white sm:inline-flex"
            >
              <User size={16} className="text-rose-400" />
              <span className="max-w-[140px] truncate">{displayName}</span>
            </Link>
            <Link
              href="/discover"
              className="group inline-flex items-center gap-2 rounded-full border border-rose-400/35 bg-rose-500/15 px-3.5 py-1.5 text-xs font-semibold text-rose-100 transition-all hover:border-rose-400/60 hover:bg-rose-500/25 sm:text-sm"
            >
              <Compass
                size={16}
                className="text-rose-300 transition-transform duration-200 group-hover:rotate-45"
              />
              <span>Explorar biblioteca</span>
            </Link>
          </div>
        ) : (
          <Link
            href="/login"
            className="group inline-flex items-center gap-2 px-1.5 py-1.5 text-sm font-semibold tracking-tight text-white transition-colors hover:text-rose-300 sm:text-base md:text-lg"
          >
            <User
              size={20}
              className="text-rose-400 transition-transform duration-200 group-hover:scale-105 group-hover:text-rose-300"
            />
            <span className="underline-offset-4 group-hover:underline">Login</span>
          </Link>
        )}
      </motion.nav>

      {/* Hero responsivo para mobile, tablet y desktop */}
      <header className="relative flex min-h-[78svh] items-end overflow-hidden px-4 pb-14 pt-28 sm:min-h-[82svh] sm:px-8 sm:pb-16 md:min-h-[86vh] md:px-14 md:pb-20 lg:px-20 lg:pb-24">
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
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 w-full max-w-3xl space-y-5 sm:space-y-6"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-rose-300/90 sm:text-xs">
            Archivo editorial · RemAi
          </p>
          <h1 className="text-4xl font-extrabold leading-[0.98] tracking-tight text-white sm:text-6xl md:text-7xl lg:text-8xl">
            Historias que se quedan en la{" "}
            <span className="text-neutral-400">memoria.</span>
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-neutral-300 sm:text-base md:text-lg">
            Un espacio sobrio para descubrir manga y manhwa con enfoque en el
            arte, el ritmo de lectura y una experiencia sin ruido visual.
          </p>

          <div className="pt-2">
            {isAuthenticated ? (
              <Link
                href="/discover"
                className="inline-flex w-full items-center justify-center gap-2.5 rounded-full bg-rose-500 px-7 py-3.5 text-base font-semibold text-white shadow-lg shadow-rose-500/20 transition-all hover:bg-rose-400 sm:w-auto sm:px-8 sm:py-4"
              >
                <Compass size={18} />
                <span>Explorar biblioteca</span>
                <ArrowUpRight size={18} />
              </Link>
            ) : (
              <Link
                href="/register"
                className="inline-flex w-full items-center justify-center gap-2.5 rounded-full bg-rose-500 px-7 py-3.5 text-base font-semibold text-white shadow-lg shadow-rose-500/20 transition-all hover:bg-rose-400 sm:w-auto sm:px-8 sm:py-4"
              >
                <span>Crear cuenta</span>
                <ArrowUpRight size={18} />
              </Link>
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
        className="border-t border-white/10 bg-[#0a0d14]/70 px-4 py-16 sm:px-8 md:px-14 md:py-24 lg:px-20"
      >
        <div className="mx-auto max-w-7xl space-y-10 sm:space-y-14">
          <div className="max-w-2xl space-y-2.5 sm:space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-rose-400 sm:text-xs">
              Enfoque
            </p>
            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl md:text-4xl">
              Menos distracciones, más lectura.
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 md:gap-8">
            {PILLARS.map(({ icon: Icon, title, description }, idx) => (
              <motion.div
                key={title}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: "some" }}
                transition={{
                  duration: 0.45,
                  delay: idx * 0.08,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="space-y-2.5 border-l border-rose-400/35 pl-4 sm:pl-5"
              >
                <Icon size={20} className="text-rose-400" />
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