"use client";

import { useState } from "react";
import Credit from "@/components/ui/Credit";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { CONSENT_TEXT } from "@/lib/estado-situacion";

interface Props {
  children: React.ReactNode;
  user: { name: string };
  needsConsent?: boolean;
}

export default function PortalShell({ children, user, needsConsent = false }: Props) {
  const [consentPending, setConsentPending] = useState(needsConsent);
  const [accepting, setAccepting] = useState(false);

  async function acceptConsent() {
    setAccepting(true);
    try {
      const res = await fetch("/api/portal/consent", { method: "POST" });
      if (res.ok) setConsentPending(false);
    } finally {
      setAccepting(false);
    }
  }

  const pathname = usePathname();
  const router = useRouter();
  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  const navItems = [
    { label: "Mis operaciones", href: "/portal" },
    { label: "Estado de Situación", href: "/portal/estado-situacion" },
    { label: "Documentos", href: "/portal/documentos" },
    { label: "Agendar reunión", href: "/portal/reunion" },
    { label: "Mi perfil", href: "/portal/perfil" },
  ];
  const initials = user.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  const shortName = user.name.split(/\s+/).slice(0, 2).join(" ");

  return (
    <div className="min-h-screen bg-canvas">
      {/* Barra del portal, como en la maqueta: isotipo, "Portal del cliente", menú y usuario */}
      <header className="bg-white border-b-[3px] border-brand">
        <div className="max-w-[1180px] mx-auto px-4 md:px-6 h-[60px] flex items-center gap-6">
          <Link href="/portal" className="flex items-center gap-3 flex-shrink-0">
            <img src="/brand/mv-isotipo.png" alt="M&V" className="h-7 w-auto" />
            <span className="font-heading font-semibold text-navy text-[17px] hidden sm:inline">Portal del cliente</span>
          </Link>

          <nav className="flex items-center gap-1 sm:gap-5 overflow-x-auto">
            {navItems.map((item) => {
              const active = item.href === "/portal" ? pathname === "/portal" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-1.5 py-1 text-[14px] whitespace-nowrap transition-colors ${
                    active ? "text-brand font-semibold" : "text-[#1f2a3d] hover:text-brand"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex-1" />
          <div className="flex items-center gap-2.5 flex-shrink-0">
            <div className="w-7 h-7 rounded-full bg-brand flex items-center justify-center">
              <span className="text-white text-[10px] font-semibold">{initials || "?"}</span>
            </div>
            <span className="text-[14px] font-medium text-navy hidden md:block">{shortName}</span>
            <button
              onClick={handleLogout}
              className="p-1.5 rounded-lg text-slate-400 hover:text-brand hover:bg-slate-100 transition"
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      <main className="portal-main max-w-[1180px] mx-auto px-4 md:px-6 py-8">{children}</main>
      <footer className="max-w-[1180px] mx-auto px-4 md:px-6 pb-8 print:hidden">
        <div className="flex flex-col items-center gap-1 text-center">
          <Credit className="text-slate-400" />
          <a href="/privacidad" className="text-[11px] text-slate-400 hover:underline">Privacidad y cookies</a>
        </div>
      </footer>

      {consentPending && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <div className="bg-white rounded-xl border border-slate-200 shadow-lg max-w-lg w-full p-6 space-y-4" role="dialog" aria-modal="true">
            <h2 className="font-heading font-semibold text-navy text-lg">Uso de tus datos personales</h2>
            <p className="text-sm text-slate-600 leading-relaxed">{CONSENT_TEXT}</p>
            <p className="text-xs text-slate-400">Registramos los accesos a tu información. Puedes pedirnos revisarla o corregirla cuando quieras.</p>
            <div className="flex gap-2 justify-end">
              <button onClick={handleLogout} className="btn-outline px-4 py-2 border border-slate-200 rounded-full text-sm hover:bg-slate-50">
                Salir
              </button>
              <button
                onClick={acceptConsent}
                disabled={accepting}
                className="btn-brand px-4 py-2 rounded-full text-sm disabled:opacity-60"
              >
                {accepting ? "Guardando..." : "Acepto"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
