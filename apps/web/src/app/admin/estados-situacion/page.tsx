"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PageHeader, Pill, Spinner } from "@/components/ui/kit";
import { formatRut } from "@/lib/rut";

interface Row {
  id: string;
  rut: string;
  nombre: string;
  email: string | null;
  cliente: { id: string; ejecutivo: string | null } | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  cambios: number;
}

const fecha = (d: string) => new Date(d).toLocaleDateString("es-CL", { timeZone: "America/Santiago", day: "2-digit", month: "2-digit", year: "numeric" });

export default function EstadosSituacionPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <EstadosSituacion />
    </Suspense>
  );
}

function EstadosSituacion() {
  // El buscador es el de la franja superior (filtra mientras se escribe).
  const q = useSearchParams().get("search")?.trim() ?? "";
  const [rows, setRows] = useState<Row[] | null>(null);
  const [tab, setTab] = useState<"id" | "noid">("id");
  const [copied, setCopied] = useState(false);
  const publicUrl = typeof window === "undefined" ? "/estado-situacion" : `${window.location.origin}/estado-situacion`;

  useEffect(() => {
    const t = setTimeout(() => {
      fetch(`/api/estados-situacion${q ? `?q=${encodeURIComponent(q)}` : ""}`)
        .then((r) => r.json())
        .then((d) => Array.isArray(d) && setRows(d));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const ident = (rows ?? []).filter((r) => r.cliente);
  const noIdent = (rows ?? []).filter((r) => !r.cliente);
  const list = tab === "id" ? ident : noIdent;

  return (
    <div className="space-y-4">
      <PageHeader title="Estados de Situación" />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1 bg-slate-100 rounded-full p-1 text-sm" role="tablist">
          {([
            ["id", "Identificados", ident.length, "Ya son clientes (asociados por RUT)"],
            ["noid", "No identificados", noIdent.length, "Aún no son clientes; se asocian al crearlos con el mismo RUT"],
          ] as const).map(([k, l, n, t]) => (
            <button
              key={k}
              role="tab"
              aria-selected={tab === k}
              title={t}
              onClick={() => setTab(k)}
              className={`px-4 h-8 rounded-full transition ${tab === k ? "bg-white text-brand font-semibold shadow-sm" : "text-slate-600 hover:text-slate-800"}`}
            >
              {l} <span className={`ml-1 text-xs ${tab === k ? "text-brand/70" : "text-slate-400"}`}>{rows ? n : ""}</span>
            </button>
          ))}
        </div>
        <button
          onClick={() => { navigator.clipboard?.writeText(publicUrl).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 1800); }}
          title={publicUrl}
          className="btn-outline inline-flex items-center gap-2 border bg-white h-9 px-4 text-[13px] rounded-full hover:bg-slate-50"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M13.8 10.2a4 4 0 00-5.6 0l-3 3a4 4 0 005.6 5.6l1.2-1.2m-1.8-7.8l1.2-1.2a4 4 0 015.6 5.6l-3 3a4 4 0 01-5.6 0" />
          </svg>
          {copied ? "Link copiado" : "Copiar link público"}
        </button>
      </div>

      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {!rows ? <Spinner /> : list.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-slate-400">{q ? "Sin resultados para la búsqueda." : tab === "id" ? "Aún no hay Estados de Situación de clientes." : "No hay Estados de Situación de personas que aún no son clientes."}</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-500 border-b border-slate-100">
                <th className="px-4 py-2.5 font-medium">Nombre</th>
                <th className="px-4 py-2.5 font-medium">RUT</th>
                {tab === "id" && <th className="px-4 py-2.5 font-medium">Cliente</th>}
                <th className="px-4 py-2.5 font-medium">Estado</th>
                <th className="px-4 py-2.5 font-medium">Actualizado</th>
                <th className="px-4 py-2.5 font-medium">Historial</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {list.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-2">
                    <Link href={`/admin/estados-situacion/${r.id}`} className="font-semibold text-[#192d50] hover:text-brand">{r.nombre}</Link>
                    {r.email && <span className="block text-xs text-slate-400">{r.email}</span>}
                  </td>
                  <td className="px-4 py-2 whitespace-nowrap text-slate-600">{formatRut(r.rut)}</td>
                  {tab === "id" && r.cliente && (
                    <td className="px-4 py-2">
                      <Link href={`/admin/clientes/${r.cliente.id}`} className="text-brand hover:underline text-xs">
                        Ver ficha{r.cliente.ejecutivo ? ` · ${r.cliente.ejecutivo}` : ""}
                      </Link>
                    </td>
                  )}
                  <td className="px-4 py-2">
                    {r.completedAt ? <Pill color="#22c55e">Completado</Pill> : <Pill color="#64748b">En curso</Pill>}
                  </td>
                  <td className="px-4 py-2 text-slate-500 whitespace-nowrap">{fecha(r.updatedAt)}</td>
                  <td className="px-4 py-2 text-slate-500">{r.cambios} cambio{r.cambios === 1 ? "" : "s"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
