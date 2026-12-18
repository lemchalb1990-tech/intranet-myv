"use client";

import { useEffect, useRef, useState } from "react";
import Credit from "@/components/ui/Credit";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ROLE_LABELS, type AnyRole, type Permission } from "@/lib/permissions";

/** perm: el usuario ve el ítem si tiene al menos uno de estos permisos. */
type NavItem = { label: string; href: string; icon: React.ReactNode; perm?: Permission | Permission[] };

const icon = (d: string) => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={d} />
  </svg>
);

const navItems: NavItem[] = [
  {
    label: "Inicio",
    href: "/admin",
    perm: "dashboard.view",
    icon: (
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
      </svg>
    ),
  },
  {
    label: "Clientes",
    href: "/admin/clientes",
    perm: ["clients.view_all", "clients.create", "clients.edit"],
    icon: (
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
  },
  {
    label: "Tareas",
    href: "/admin/tareas",
    icon: icon("M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"),
  },
  {
    label: "Pipeline",
    href: "/admin/pipeline",
    icon: icon("M4 6h4v12H4zM10 6h4v8h-4zM16 6h4v5h-4z"),
  },
  {
    label: "Estados de Situación",
    href: "/admin/estados-situacion",
    icon: icon("M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"),
  },
  {
    label: "Inmobiliarias",
    href: "/admin/inmobiliarias",
    icon: (
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 21h18M3 10h18M3 7l9-4 9 4M4 10h1v11H4zm15 0h1v11h-1zM9 10h1v11H9zm5 0h1v11h-1z" />
      </svg>
    ),
  },
  {
    label: "Unidades",
    href: "/admin/proyectos",
    icon: (
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
      </svg>
    ),
  },
  {
    label: "Documentos",
    href: "/admin/documentos",
    perm: ["documents.request", "documents.review"],
    icon: (
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    ),
  },
  {
    label: "Evaluador de crédito",
    href: "/admin/evaluador",
    perm: "calculator.use",
    icon: icon("M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z"),
  },
  {
    label: "Reservas",
    href: "/admin/reservas",
    perm: ["reservations.manage", "reservations.confirm"],
    icon: icon("M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"),
  },
  {
    label: "Relación de ventas",
    href: "/admin/ventas",
    perm: "sales.view",
    icon: icon("M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"),
  },
  {
    label: "Marketing",
    href: "/admin/marketing",
    perm: "sales.origin",
    icon: icon("M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z"),
  },
  {
    label: "Bandeja de correos",
    href: "/admin/correos",
    icon: icon("M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"),
  },
  {
    label: "Reportes",
    href: "/admin/reportes",
    perm: ["users.manage", "settings.manage", "tasks.view_all"],
    icon: icon("M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z"),
  },
  {
    label: "Capacitación",
    href: "/admin/capacitacion",
    icon: icon("M12 14l9-5-9-5-9 5 9 5z M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z"),
  },
];

const adminOnlyItems: NavItem[] = [
  {
    label: "Biblioteca",
    href: "/admin/biblioteca",
    perm: "content.manage",
    icon: icon("M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"),
  },
  {
    label: "Listas de documentos",
    href: "/admin/requisitos",
    perm: "settings.manage",
    icon: icon("M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"),
  },
  {
    label: "Registro de accesos",
    href: "/admin/accesos",
    perm: "settings.manage",
    icon: icon("M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"),
  },
  {
    label: "Equipo",
    href: "/admin/ejecutivos",
    perm: "users.manage",
    icon: (
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
      </svg>
    ),
  },
  {
    label: "Notificaciones",
    href: "/admin/notificaciones",
    perm: "templates.manage",
    icon: (
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
      </svg>
    ),
  },
  {
    label: "Perfiles y permisos",
    href: "/admin/perfiles",
    perm: "permissions.manage",
    icon: (
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
      </svg>
    ),
  },
  {
    label: "Entidades financieras",
    href: "/admin/entidades",
    perm: "settings.manage",
    icon: icon("M3 21h18M3 10h18M3 7l9-4 9 4M4 10h1v11H4zm15 0h1v11h-1zM9 10h1v11H9zm5 0h1v11h-1z"),
  },
  {
    label: "Configuración",
    href: "/admin/configuracion",
    perm: "settings.manage",
    icon: (
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
  },
];

// Menú agrupado en listas desplegables (módulos parecidos juntos) para que no haga falta desplazarse.
const NAV_GROUPS: { label: string; hrefs: string[] }[] = [
  { label: "Crédito", hrefs: ["/admin/pipeline", "/admin/estados-situacion", "/admin/proyectos", "/admin/documentos", "/admin/evaluador"] },
  { label: "Seguimiento", hrefs: ["/admin/correos", "/admin/reportes"] },
  { label: "Comercial", hrefs: ["/admin/reservas", "/admin/ventas", "/admin/marketing", "/admin/inmobiliarias"] },
  { label: "Contenidos", hrefs: ["/admin/biblioteca", "/admin/capacitacion", "/admin/requisitos"] },
  { label: "Administración", hrefs: ["/admin/ejecutivos", "/admin/perfiles", "/admin/notificaciones", "/admin/accesos", "/admin/entidades", "/admin/configuracion"] },
];

interface Props {
  children: React.ReactNode;
  user: { name: string; role: string };
  permissions: Permission[];
}

export default function AdminShell({ children, user, permissions }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [search, setSearch] = useState("");
  // Grupo abierto: por defecto el de la página actual; se abre uno a la vez.
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  // Título de la vista en la franja superior: se toma del primer h1 de la página
  // (se observa el contenido porque muchas vistas cargan sus datos después).
  const mainRef = useRef<HTMLElement>(null);
  const [pageTitle, setPageTitle] = useState("");
  useEffect(() => {
    const main = mainRef.current;
    if (!main) return;
    const read = () => setPageTitle(main.querySelector("h1")?.textContent?.trim() ?? "");
    read();
    const obs = new MutationObserver(read);
    obs.observe(main, { childList: true, subtree: true, characterData: true });
    return () => obs.disconnect();
  }, [pathname]);

  // Aviso en la campana: tareas propias vencidas o con recordatorio activo.
  const [alertas, setAlertas] = useState(0);
  useEffect(() => {
    let alive = true;
    fetch("/api/tasks/resumen")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => alive && d && setAlertas(d.alertas ?? 0))
      .catch(() => {});
    return () => { alive = false; };
  }, [pathname]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  const allItems = [...navItems, ...adminOnlyItems].filter(
    (item) => !item.perm || [item.perm].flat().some((p) => permissions.includes(p))
  );

  const initials = user.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = search.trim();
    const base = pathname === "/admin/estados-situacion" ? pathname : "/admin/clientes";
    router.push(`${base}${q ? `?search=${encodeURIComponent(q)}` : ""}`);
  }

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Marca, como en la maqueta: isotipo M&V + Gestión Hipotecaria / Backoffice */}
      <div className="px-5 pt-6 pb-7 flex items-center gap-3">
        <img src="/brand/mv-isotipo-blanco.png" alt="M&V" className="h-[26px] w-auto flex-shrink-0" />
        <div className="leading-tight">
          <p className="font-heading font-semibold text-white text-[17px]">Gestión</p>
          <p className="font-heading font-semibold text-white text-[17px] -mt-0.5">Hipotecaria</p>
          <p className="text-white/60 text-[11px] mt-0.5">Backoffice</p>
        </div>
      </div>

      <nav className="flex-1 px-3.5 flex flex-col gap-1 overflow-y-auto">
        {(() => {
          const isActive = (href: string) => pathname === href || (href !== "/admin" && pathname.startsWith(href));
          const renderLink = (item: NavItem, nested = false) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 ${nested ? "pl-9" : "pl-4"} pr-3 py-2 rounded-lg text-[14px] transition-colors border-l-[3px] ${
                  active
                    ? "bg-brand text-white font-semibold border-[#5aa2ec]"
                    : "text-white/80 border-transparent hover:text-white hover:bg-white/10"
                }`}
              >
                {!nested && <span className={active ? "text-white" : "text-white/60"}>{item.icon}</span>}
                <span className="truncate">{item.label}</span>
              </Link>
            );
          };
          const grouped = new Set(NAV_GROUPS.flatMap((g) => g.hrefs));
          const currentGroup = NAV_GROUPS.find((g) => g.hrefs.some(isActive))?.label ?? null;
          const shown = openGroup ?? currentGroup;
          return (
            <>
              {allItems.filter((i) => !grouped.has(i.href)).map((i) => renderLink(i))}
              {NAV_GROUPS.map((g) => {
                const items = g.hrefs.map((h) => allItems.find((i) => i.href === h)).filter((i): i is NavItem => !!i);
                if (items.length === 0) return null;
                const open = shown === g.label;
                const hasActive = g.label === currentGroup;
                return (
                  <div key={g.label}>
                    <button
                      type="button"
                      onClick={() => setOpenGroup(open ? "" : g.label)}
                      aria-expanded={open}
                      className={`w-full flex items-center gap-3 pl-4 pr-3 py-2 rounded-lg text-[14px] border-l-[3px] border-transparent transition-colors ${
                        hasActive && !open ? "text-white font-semibold bg-white/10" : "text-white/80 hover:text-white hover:bg-white/10"
                      }`}
                    >
                      <span className="text-white/60">{items[0].icon}</span>
                      <span className="flex-1 text-left truncate">{g.label}</span>
                      <svg className={`w-3.5 h-3.5 text-white/50 transition-transform duration-200 ${open ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>
                    <div className={`grid transition-[grid-template-rows] duration-200 ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                      <div className="overflow-hidden flex flex-col gap-0.5 pt-0.5">{items.map((i) => renderLink(i, true))}</div>
                    </div>
                  </div>
                );
              })}
            </>
          );
        })()}
      </nav>

      <div className="mx-3.5 mt-3 border-t border-white/10 pt-4 pb-5">
        <div className="flex items-center gap-3 px-2">
          <div className="w-9 h-9 rounded-full bg-brand flex items-center justify-center flex-shrink-0">
            <span className="text-white text-xs font-semibold">{initials || "?"}</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-white text-[14px] font-semibold truncate">{user.name}</p>
            <p className="text-white/60 text-xs truncate">{ROLE_LABELS[user.role as AnyRole] ?? user.role}</p>
          </div>
          <button
            onClick={handleLogout}
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
            className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-canvas print:block print:h-auto print:overflow-visible print:bg-white">
      {/* Menú lateral */}
      <aside className="hidden md:flex w-56 flex-shrink-0 flex-col bg-navy print:hidden">{sidebarContent}</aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-60 h-full flex flex-col bg-navy">{sidebarContent}</aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden print:overflow-visible">
        {/* Barra superior: buscador de clientes y avisos */}
        <header className="print:hidden flex items-center gap-3 px-4 md:px-7 h-16 bg-canvas flex-shrink-0">
          <button onClick={() => setSidebarOpen(true)} className="md:hidden p-1 rounded-lg hover:bg-slate-100" aria-label="Abrir menú">
            <svg className="w-5 h-5 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          {pageTitle ? (
            <p className="page-title flex-1 min-w-0 truncate text-[17px] md:text-[19px]" aria-hidden="true">{pageTitle}</p>
          ) : (
            <>
              <img src="/brand/mv-isotipo.png" alt="M&V" className="md:hidden h-6 w-auto" />
              <div className="flex-1" />
            </>
          )}
          <form onSubmit={submitSearch} className="hidden sm:block w-full max-w-[300px]">
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                // En Clientes y Estados de Situación, la lista se filtra mientras se escribe.
                if (pathname === "/admin/clientes" || pathname === "/admin/estados-situacion") {
                  const q = e.target.value.trim();
                  router.replace(`${pathname}${q ? `?search=${encodeURIComponent(q)}` : ""}`, { scroll: false });
                }
              }}
              placeholder="Buscar por RUT, nombre o correo..."
              className="w-full h-9 px-3.5 rounded-lg border border-[#dfe4ec] bg-white text-sm text-[#1f2a3d] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand/25 focus:border-brand"
            />
          </form>
          <Link
            href="/admin/tareas"
            title={alertas ? `${alertas} tarea(s) vencida(s) o por vencer` : "Mis tareas"}
            className="relative w-8 h-8 rounded-full bg-brand flex items-center justify-center text-white flex-shrink-0"
          >
            {alertas > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
                {alertas > 9 ? "9+" : alertas}
              </span>
            )}
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 22a2.5 2.5 0 002.45-2h-4.9A2.5 2.5 0 0012 22zm6-6V11a6 6 0 00-5-5.91V4a1 1 0 10-2 0v1.09A6 6 0 006 11v5l-2 2v1h16v-1l-2-2z" />
            </svg>
          </Link>
        </header>

        <main ref={mainRef} className="app-main flex-1 overflow-y-auto px-4 pt-3 pb-6 md:px-7 md:pt-3.5 md:pb-7 print:overflow-visible print:p-0 flex flex-col">
          <div className="flex-1">{children}</div>
          <footer className="pt-10 print:hidden">
            <Credit className="text-center text-slate-400" />
          </footer>
        </main>
      </div>
    </div>
  );
}
