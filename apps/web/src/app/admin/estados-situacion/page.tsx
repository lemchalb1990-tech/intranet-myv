"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, PageHeader, Pill, Spinner, inputCls } from "@/components/ui/kit";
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
  const [rows, setRows] = useState<Row[] | null>(null);
  const [q, setQ] = useState("");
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

  return (
    <div className="space-y-4">
      <PageHeader title="Estados de Situación" subtitle={rows ? `${rows.length} recibido(s)` : undefined} />

      <Card title="Link público">
        <p className="text-xs text-slate-500 mb-2">
          Cualquier persona lo completa sin cuenta, ingresando su RUT. Si el RUT es de un cliente, queda asociado a él
          (también si el cliente se crea después).
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <code suppressHydrationWarning className="text-xs bg-slate-50 border border-slate-200 rounded px-2 py-1 break-all">{publicUrl}</code>
          <button
            onClick={() => { navigator.clipboard?.writeText(publicUrl); setCopied(true); setTimeout(() => setCopied(false), 1800); }}
            className="btn-outline border bg-white h-8 px-3 text-xs rounded-full hover:bg-slate-50"
          >
            {copied ? "Copiado" : "Copiar link"}
          </button>
        </div>
      </Card>

      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por RUT o nombre…" className={inputCls} />

      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {!rows ? <Spinner /> : rows.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-slate-400">Aún no hay Estados de Situación.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-500 border-b border-slate-100">
                <th className="px-4 py-2.5 font-medium">Nombre</th>
                <th className="px-4 py-2.5 font-medium">RUT</th>
                <th className="px-4 py-2.5 font-medium">Cliente</th>
                <th className="px-4 py-2.5 font-medium">Estado</th>
                <th className="px-4 py-2.5 font-medium">Actualizado</th>
                <th className="px-4 py-2.5 font-medium">Historial</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-2">
                    <Link href={`/admin/estados-situacion/${r.id}`} className="font-semibold text-[#192d50] hover:text-brand">{r.nombre}</Link>
                    {r.email && <span className="block text-xs text-slate-400">{r.email}</span>}
                  </td>
                  <td className="px-4 py-2 whitespace-nowrap text-slate-600">{formatRut(r.rut)}</td>
                  <td className="px-4 py-2">
                    {r.cliente ? (
                      <Link href={`/admin/clientes/${r.cliente.id}`} className="text-brand hover:underline text-xs">
                        Ver ficha{r.cliente.ejecutivo ? ` · ${r.cliente.ejecutivo}` : ""}
                      </Link>
                    ) : <Pill color="#f59e0b">Sin cuenta</Pill>}
                  </td>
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
