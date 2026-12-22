"use client";

import React from "react";
import Link from "next/link";
import {
  UserCircle2,
  Mail,
  KeyRound,
  UserCog,
  MonitorSmartphone,
  Trash2,
  ChevronDown,
  ArrowUpRight,
  LogOut,
  Menu,
  X,
  Settings,
  Lock,
} from "lucide-react";

export type SettingsSectionId =
  | "account"
  | "security"
  | "password"
  | "sessions"
  | "danger";

interface SettingsSidebarProps {
  activeSection: SettingsSectionId;
  onSelectSection: (section: SettingsSectionId) => void;
  activeSessionsCount?: number;
  profileHref?: string;
  isEmailVerified?: boolean;
  onSignOut?: () => Promise<void> | void;
  className?: string;
}

type GroupKey = "account" | "security";

const SECTION_LABELS: Record<SettingsSectionId, string> = {
  account: "Información de cuenta",
  security: "Correo",
  password: "Contraseña",
  sessions: "Gestionar dispositivos",
  danger: "Eliminar cuenta",
};

const LOCKED_TITLE = "Verifica tu correo para desbloquear";
const DRAWER_EXIT_MS = 280;

export default function SettingsSidebar({
  activeSection,
  onSelectSection,
  activeSessionsCount,
  profileHref = "/profile",
  isEmailVerified = true,
  onSignOut,
  className = "",
}: SettingsSidebarProps) {
  const [openGroups, setOpenGroups] = React.useState<Record<GroupKey, boolean>>({
    account: true,
    security: true,
  });
  const [signingOut, setSigningOut] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [drawerMounted, setDrawerMounted] = React.useState(false);
  const [drawerVisible, setDrawerVisible] = React.useState(false);

  const openRafRef = React.useRef<number>(0);
  const closeTimerRef = React.useRef<number>(0);

  const clearDrawerTimers = React.useCallback(() => {
    if (openRafRef.current) {
      window.cancelAnimationFrame(openRafRef.current);
      openRafRef.current = 0;
    }
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = 0;
    }
  }, []);

  const openMobileDrawer = React.useCallback(() => {
    clearDrawerTimers();
    setMobileOpen(true);
    setDrawerMounted(true);
    setDrawerVisible(false);

    openRafRef.current = window.requestAnimationFrame(() => {
      openRafRef.current = window.requestAnimationFrame(() => {
        setDrawerVisible(true);
      });
    });
  }, [clearDrawerTimers]);

  const closeMobileDrawer = React.useCallback(() => {
    clearDrawerTimers();
    setMobileOpen(false);
    setDrawerVisible(false);

    closeTimerRef.current = window.setTimeout(() => {
      setDrawerMounted(false);
    }, DRAWER_EXIT_MS);
  }, [clearDrawerTimers]);

  React.useEffect(() => {
    return () => clearDrawerTimers();
  }, [clearDrawerTimers]);

  React.useEffect(() => {
    if (!drawerMounted) return;

    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;

    html.style.overflow = "hidden";
    body.style.overflow = "hidden";

    return () => {
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
    };
  }, [drawerMounted]);

  React.useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMobileDrawer();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen, closeMobileDrawer]);

  const toggleGroup = (key: GroupKey) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const selectSectionSafe = React.useCallback(
    (section: SettingsSectionId) => {
      if (typeof onSelectSection === "function") {
        onSelectSection(section);
      }
    },
    [onSelectSection],
  );

  const handleSelectMobile = (section: SettingsSectionId) => {
    closeMobileDrawer();
    selectSectionSafe(section);
  };

  const handleSignOutClick = async () => {
    if (!onSignOut || signingOut) return;
    setSigningOut(true);
    try {
      await onSignOut();
    } finally {
      setSigningOut(false);
      closeMobileDrawer();
    }
  };

  const staggerStyle = (
    onMobile: boolean,
    index: number,
  ): React.CSSProperties | undefined => {
    if (!onMobile) return undefined;
    return {
      transitionDelay: drawerVisible ? `${index * 35}ms` : "0ms",
    };
  };

  const staggerClass = (onMobile: boolean) =>
    onMobile
      ? `transition-all duration-200 ease-out ${
          drawerVisible
            ? "translate-x-0 opacity-100"
            : "-translate-x-3 opacity-0"
        }`
      : "";

  const renderItemButton = (
    id: SettingsSectionId,
    label: string,
    Icon: React.ComponentType<{ size?: number; className?: string }>,
    options?: {
      danger?: boolean;
      locked?: boolean;
      badge?: number;
      onMobile?: boolean;
      index?: number;
    },
  ) => {
    const isLocked = Boolean(options?.locked);
    const active = activeSection === id && !isLocked;
    const isDanger = Boolean(options?.danger);
    const onMobile = Boolean(options?.onMobile);

    return (
      <div
        key={id}
        style={staggerStyle(onMobile, options?.index ?? 0)}
        className={staggerClass(onMobile)}
      >
        <button
          type="button"
          disabled={isLocked}
          aria-disabled={isLocked || undefined}
          aria-current={active ? "page" : undefined}
          title={isLocked ? LOCKED_TITLE : undefined}
          onClick={() => {
            if (isLocked) return;
            if (onMobile) {
              handleSelectMobile(id);
            } else {
              selectSectionSafe(id);
            }
          }}
          className={`group relative flex w-full items-center justify-between rounded-xl py-2 pl-7 pr-3 text-left text-sm transition-all duration-150 lg:py-2.5 ${
            isLocked ? "cursor-not-allowed opacity-50" : "cursor-pointer"
          } ${
            active
              ? isDanger
                ? "bg-rose-500/14 font-medium text-rose-200 ring-1 ring-inset ring-rose-400/30"
                : "bg-amber-400/12 font-medium text-amber-200 ring-1 ring-inset ring-amber-300/25"
              : isDanger
                ? "text-rose-300/90 hover:bg-rose-500/[0.08] hover:text-rose-200"
                : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-100"
          }`}
        >
          <span
            aria-hidden="true"
            className={`absolute left-2.5 top-2 bottom-2 w-0.5 rounded-full transition-opacity duration-200 ${
              active
                ? isDanger
                  ? "bg-rose-400 opacity-100"
                  : "bg-amber-300 opacity-100"
                : "opacity-0"
            }`}
          />
          <span className="flex min-w-0 items-center gap-2.5">
            <Icon
              size={15}
              className={`shrink-0 transition-colors ${
                active
                  ? isDanger
                    ? "text-rose-300"
                    : "text-amber-300"
                  : isDanger
                    ? "text-rose-400/80 group-hover:text-rose-300"
                    : "text-slate-500 group-hover:text-slate-300"
              }`}
            />
            <span className="truncate">{label}</span>
          </span>
          <span className="flex shrink-0 items-center gap-2">
            {typeof options?.badge === "number" && (
              <span
                className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular-nums ${
                  active
                    ? "bg-amber-300/15 text-amber-200"
                    : "bg-slate-800/80 text-slate-400"
                }`}
              >
                {options.badge}
              </span>
            )}
            {isLocked ? (
              <Lock size={13} className="shrink-0 text-slate-500" />
            ) : (
              <ArrowUpRight
                size={14}
                className={`shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                  active
                    ? isDanger
                      ? "text-rose-300"
                      : "text-amber-300"
                    : isDanger
                      ? "text-rose-400/75 group-hover:text-rose-200"
                      : "text-slate-500 group-hover:text-amber-300"
                }`}
              />
            )}
          </span>
        </button>
      </div>
    );
  };

  const renderAccordion = (
    groupKey: GroupKey,
    title: string,
    children: React.ReactNode,
    options?: { onMobile?: boolean; index?: number },
  ) => {
    const isOpen = openGroups[groupKey];
    const onMobile = Boolean(options?.onMobile);

    return (
      <div className="border-b border-slate-800/70 pb-2.5 last:border-b-0 lg:pb-3">
        <div
          style={staggerStyle(onMobile, options?.index ?? 0)}
          className={staggerClass(onMobile)}
        >
          <button
            type="button"
            onClick={() => toggleGroup(groupKey)}
            aria-expanded={isOpen}
            className="flex w-full cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 text-left text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400 transition-colors hover:text-slate-100 lg:py-2"
          >
            <span>{title}</span>
            <ChevronDown
              size={14}
              className={`text-slate-500 transition-transform duration-300 ease-out ${
                isOpen ? "rotate-180" : ""
              }`}
            />
          </button>
        </div>

        <div
          className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
            isOpen
              ? "grid-rows-[1fr] opacity-100"
              : "grid-rows-[0fr] opacity-0"
          }`}
        >
          <div className="overflow-hidden">
            <div className="mt-1 space-y-0.5">{children}</div>
          </div>
        </div>
      </div>
    );
  };

  const profileLocked = !isEmailVerified;

  const signOutButton = onSignOut ? (
    <div
      style={staggerStyle(false, 9)}
      className="mt-auto shrink-0 border-t border-slate-800/80 pt-2.5 lg:mt-4 lg:pt-3"
    >
      <button
        type="button"
        onClick={handleSignOutClick}
        disabled={signingOut}
        className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-rose-300/90 transition-colors hover:bg-rose-500/12 hover:text-rose-200 disabled:cursor-not-allowed disabled:opacity-50 lg:py-2.5"
      >
        <LogOut size={15} className="shrink-0 text-rose-400/85" />
        <span>{signingOut ? "Cerrando sesión…" : "Cerrar sesión"}</span>
      </button>
    </div>
  ) : null;

  const navBody = (onMobile: boolean) => (
    <>
      <div
        style={staggerStyle(onMobile, 0)}
        className={`mb-2.5 flex items-center gap-2 px-2 lg:mb-3 ${staggerClass(onMobile)}`}
      >
        <Settings size={14} className="shrink-0 text-amber-300/80" />
        <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
          Ajustes
        </span>
      </div>

      <nav className="space-y-2.5 lg:space-y-3">
        {renderAccordion(
          "account",
          "Cuenta",
          <>
            {renderItemButton("account", "Información de cuenta", UserCircle2, {
              onMobile,
              index: 2,
            })}
            {renderItemButton("security", "Correo", Mail, {
              onMobile,
              index: 3,
            })}
            {renderItemButton("password", "Contraseña", KeyRound, {
              locked: !isEmailVerified,
              onMobile,
              index: 4,
            })}
            <div
              style={staggerStyle(onMobile, 5)}
              className={staggerClass(onMobile)}
            >
              {profileLocked ? (
                <div
                  aria-disabled="true"
                  title={LOCKED_TITLE}
                  className="flex cursor-not-allowed items-center justify-between rounded-xl py-2 pl-7 pr-3 text-sm text-slate-400 opacity-50 lg:py-2.5"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <UserCog size={15} className="shrink-0 text-slate-500" />
                    <span className="truncate">Editar perfil</span>
                  </span>
                  <Lock size={13} className="shrink-0 text-slate-500" />
                </div>
              ) : (
                <Link
                  href={profileHref}
                  onClick={() => onMobile && closeMobileDrawer()}
                  className="group flex items-center justify-between rounded-xl py-2 pl-7 pr-3 text-sm text-slate-400 transition-colors hover:bg-white/[0.04] hover:text-slate-100 lg:py-2.5"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <UserCog
                      size={15}
                      className="shrink-0 text-slate-500 transition-colors group-hover:text-slate-300"
                    />
                    <span className="truncate">Editar perfil</span>
                  </span>
                  <ArrowUpRight
                    size={14}
                    className="shrink-0 text-slate-500 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-amber-300"
                  />
                </Link>
              )}
            </div>
          </>,
          { onMobile, index: 1 },
        )}

        {renderAccordion(
          "security",
          "Seguridad y acceso",
          <>
            {renderItemButton(
              "sessions",
              "Gestionar dispositivos",
              MonitorSmartphone,
              {
                locked: !isEmailVerified,
                badge: activeSessionsCount,
                onMobile,
                index: 7,
              },
            )}
            {renderItemButton("danger", "Eliminar cuenta", Trash2, {
              danger: true,
              locked: !isEmailVerified,
              onMobile,
              index: 8,
            })}
          </>,
          { onMobile, index: 6 },
        )}
      </nav>

      {!isEmailVerified && (
        <p className="mt-2.5 rounded-xl border border-amber-300/20 bg-amber-400/[0.06] px-3 py-2 text-[11px] leading-relaxed text-amber-100/90 lg:mt-3 lg:py-2.5">
          Verifica tu correo para desbloquear contraseña, perfil, sesiones y
          eliminación.
        </p>
      )}
    </>
  );

  return (
    <>
      {/* Móvil y tablets (< lg): sub-barra sticky pegada directo al Navbar global */}
      <div
        className={`sticky top-[var(--app-navbar-h,4rem)] z-30 flex h-12 w-full items-center justify-between border-b border-slate-800/80 bg-[#0d131f]/95 px-4 backdrop-blur-xl sm:px-6 lg:hidden ${className}`}
      >
        <button
          type="button"
          onClick={() =>
            mobileOpen ? closeMobileDrawer() : openMobileDrawer()
          }
          aria-expanded={mobileOpen}
          aria-controls="settings-mobile-drawer"
          className="group inline-flex min-w-0 cursor-pointer items-center gap-2.5 rounded-lg py-1 text-left text-sm font-medium text-slate-100 transition-colors hover:text-amber-200"
        >
          {mobileOpen ? (
            <X
              size={17}
              className="shrink-0 text-amber-300 transition-transform duration-150"
            />
          ) : (
            <Menu
              size={17}
              className="shrink-0 text-slate-300 transition-colors group-hover:text-amber-300"
            />
          )}
          <span className="shrink-0 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Menú
          </span>
          <span className="text-slate-600">/</span>
          <span className="truncate text-xs font-medium text-slate-200">
            {SECTION_LABELS[activeSection]}
          </span>
        </button>
      </div>

      {/* Drawer móvil y tablets aislado debajo del Navbar global */}
      {drawerMounted && (
        <div
          id="settings-mobile-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Menú de configuración"
          className="fixed inset-x-0 bottom-0 top-[var(--app-navbar-h,4rem)] z-[60] isolate flex overflow-hidden overscroll-contain lg:hidden"
        >
          <button
            type="button"
            aria-label="Cerrar menú"
            onClick={closeMobileDrawer}
            className={`fixed inset-x-0 bottom-0 top-[var(--app-navbar-h,4rem)] z-0 cursor-pointer bg-[#060911]/80 backdrop-blur-sm transition-opacity duration-280 ease-out ${
              drawerVisible ? "opacity-100" : "opacity-0"
            }`}
          />
          <aside
            className={`relative z-10 flex h-full w-72 max-w-[84vw] flex-col border-r border-slate-800/90 bg-[#0b1019] px-4 pt-4 pb-3 shadow-2xl transition-all duration-280 ease-out ${
              drawerVisible
                ? "translate-x-0 opacity-100"
                : "-translate-x-8 opacity-0"
            }`}
          >
            <div className="mb-3 flex shrink-0 items-center justify-between border-b border-slate-800/80 pb-3">
              <span className="text-xs font-semibold uppercase tracking-widest text-slate-300">
                Configuración
              </span>
              <button
                type="button"
                onClick={closeMobileDrawer}
                aria-label="Cerrar"
                className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/5 hover:text-white"
              >
                <X size={16} />
              </button>
            </div>
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain pr-1">
              {navBody(true)}
              {signOutButton}
            </div>
          </aside>
        </div>
      )}

      {/* Escritorio (lg+): rail ancho en tono #0b1019 con Cerrar sesión anclado abajo */}
      <aside
        aria-label="Navegación de ajustes de cuenta"
        className={`hidden lg:block lg:w-80 lg:shrink-0 lg:self-stretch xl:w-[22rem] 2xl:w-96 ${className}`}
      >
        <div className="sticky top-[var(--app-navbar-h,4rem)] flex h-[calc(100vh-var(--app-navbar-h,4rem))] flex-col justify-between bg-[#0b1019] py-7 pl-6 pr-6 xl:pl-10 xl:pr-7">
          <div className="min-h-0 overflow-y-auto pr-0.5">{navBody(false)}</div>
          {signOutButton}
        </div>
      </aside>
    </>
  );
}