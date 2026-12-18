"use client";

// Piezas de interfaz compartidas por las pantallas de la fase 1.
import { useEffect, useState } from "react";

export const inputCls =
  "w-full px-3 py-2 border border-[#cfd6e2] rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand/25 focus:border-brand disabled:bg-slate-50 disabled:text-slate-500";

export function Spinner({ className = "h-32" }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center ${className}`}>
      <div className="w-5 h-5 border-2 border-brand-100 border-t-brand rounded-full animate-spin" />
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  back,
  actions,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  back?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-2">
        {back && (
          <a href={back} className="mt-1 text-slate-400 hover:text-slate-600" aria-label="Volver">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 19l-7-7 7-7" />
            </svg>
          </a>
        )}
        <div>
          <h1 className="text-xl font-semibold text-slate-800">{title}</h1>
          {subtitle && <p className="text-sm text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ title, actions, children, className = "" }: {
  title?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`bg-white rounded-xl border border-slate-200 ${className}`}>
      {(title || actions) && (
        <div className="flex items-center justify-between gap-2 px-5 pt-4 pb-3">
          {title && <h2 className="font-heading font-semibold text-navy text-base">{title}</h2>}
          {actions}
        </div>
      )}
      <div className={title || actions ? "px-5 pb-5 pt-1" : "p-5"}>{children}</div>
    </section>
  );
}

export function Field({ label, hint, children, className = "" }: {
  label: React.ReactNode;
  hint?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="block text-xs font-medium text-slate-600 mb-1">{label}</span>
      {children}
      {hint && <span className="block text-xs text-slate-400 mt-1">{hint}</span>}
    </label>
  );
}

export function Btn({
  variant = "primary",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "danger" | "ghost" }) {
  const styles = {
    primary: "btn-brand",
    secondary: "btn-outline border border-slate-200 bg-white hover:bg-slate-50",
    danger: "rounded-full border border-red-200 text-red-600 bg-white hover:bg-red-50 px-4",
    ghost: "text-slate-600 hover:bg-slate-100",
  }[variant];
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm transition disabled:opacity-60 whitespace-nowrap ${styles} ${className}`}
    />
  );
}

export function LinkBtn({ href, children, variant = "secondary" }: {
  href: string;
  children: React.ReactNode;
  variant?: "primary" | "secondary";
}) {
  const styles = variant === "primary"
    ? "btn-brand"
    : "btn-outline border border-slate-200 bg-white hover:bg-slate-50";
  return (
    <a href={href} className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition whitespace-nowrap ${styles}`}>
      {children}
    </a>
  );
}

export function Alert({ kind = "error", children }: { kind?: "error" | "ok" | "info"; children: React.ReactNode }) {
  const styles = {
    error: "text-red-700 bg-red-50 border-red-100",
    ok: "text-green-700 bg-green-50 border-green-100",
    info: "text-slate-600 bg-slate-50 border-slate-200",
  }[kind];
  return <p className={`text-sm rounded-lg px-3 py-2 border ${styles}`}>{children}</p>;
}

export function Pill({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap"
      style={{ backgroundColor: `${color}1f`, color: `color-mix(in srgb, ${color} 70%, #192d50)` }}
    >
      {children}
    </span>
  );
}

export function Modal({ title, onClose, children, wide = false }: {
  title: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className={`relative bg-white rounded-xl border border-slate-200 shadow-lg w-full ${wide ? "max-w-3xl" : "max-w-md"} max-h-[90vh] flex flex-col`}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h2 className="font-heading font-semibold text-navy text-lg">{title}</h2>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 text-slate-400" aria-label="Cerrar">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="px-5 py-4 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

/** fetch JSON que lanza el mensaje de error de la API. */
export async function api<T = unknown>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init ?? {};
  const res = await fetch(url, {
    ...rest,
    headers: json !== undefined ? { "Content-Type": "application/json", ...(rest.headers ?? {}) } : rest.headers,
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? `Error ${res.status}`);
  return data as T;
}

export function toDateInput(v: string | null | undefined): string {
  return v ? String(v).slice(0, 10) : "";
}

/** Paginación simple en el navegador: muestra `size` filas por página. */
export function usePaged<T>(rows: T[], size = 20) {
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(page, pages - 1);
  return { pageRows: rows.slice(current * size, current * size + size), page: current, pages, setPage, total: rows.length, size };
}

export function Pager({ page, pages, setPage, total, size }: { page: number; pages: number; setPage: (n: number) => void; total: number; size: number }) {
  if (pages <= 1) return null;
  const from = page * size + 1;
  const to = Math.min(total, from + size - 1);
  const btn = "h-8 px-3 rounded-full border border-slate-200 bg-white text-xs text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed";
  return (
    <div className="flex items-center justify-between gap-2 px-4 py-2 border-t border-slate-100 text-xs text-slate-500">
      <span>{from}–{to} de {total}</span>
      <div className="flex items-center gap-1.5">
        <button className={btn} onClick={() => setPage(page - 1)} disabled={page === 0}>Anterior</button>
        <span className="px-1">{page + 1} / {pages}</span>
        <button className={btn} onClick={() => setPage(page + 1)} disabled={page >= pages - 1}>Siguiente</button>
      </div>
    </div>
  );
}
