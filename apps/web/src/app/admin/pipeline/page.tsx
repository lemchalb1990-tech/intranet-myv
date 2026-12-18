"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { STAGES, daysSince, type StageKey } from "@/lib/pipeline";

interface Op {
  id: string;
  name: string;
  unitNumber: string | null;
  type: string;
  deliveryType: "INMEDIATA" | "FUTURA" | null;
  etapa: StageKey;
  etapaDesde: string;
  proyecto: { name: string; inmobiliaria: { name: string } | null } | null;
  client: { id: string; user: { name: string }; executive: { id: string; name: string } | null };
  _count: { tasks: number };
}

const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
const LIMIT = 6;

export default function PipelinePage() {
  const [ops, setOps] = useState<Op[]>([]);
  const [puedeMover, setPuedeMover] = useState(false);
  const [loading, setLoading] = useState(true);
  const [asesor, setAsesor] = useState("");
  const [entrega, setEntrega] = useState("");
  const [cerradas, setCerradas] = useState(false);
  const [expand, setExpand] = useState<Record<string, boolean>>({});
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<StageKey | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    const qs = new URLSearchParams();
    if (asesor) qs.set("asesor", asesor);
    if (entrega) qs.set("entrega", entrega);
    if (cerradas) qs.set("cerradas", "1");
    fetch(`/api/pipeline?${qs}`)
      .then((r) => r.json())
      .then((d) => { if (Array.isArray(d.unidades)) { setOps(d.unidades); setPuedeMover(!!d.puedeMover); } })
      .finally(() => setLoading(false));
  }, [asesor, entrega, cerradas]);
  useEffect(() => { load(); }, [load]);

  // Los asesores se toman de las mismas operaciones (los que tienen clientes).
  const asesores = useMemo(() => {
    const m = new Map<string, string>();
    ops.forEach((o) => o.client.executive && m.set(o.client.executive.id, o.client.executive.name));
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [ops]);

  const stages = STAGES.filter((s) => cerradas || s.key !== "CERRADA");

  async function move(id: string, etapa: StageKey) {
    const op = ops.find((o) => o.id === id);
    if (!op || op.etapa === etapa) return;
    setError("");
    setOps((list) => list.map((o) => (o.id === id ? { ...o, etapa, etapaDesde: new Date().toISOString() } : o)));
    const res = await fetch(`/api/pipeline/${id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ etapa }),
    });
    if (!res.ok) { setError((await res.json()).error ?? "No se pudo mover"); load(); }
  }

  const select = "pill-select h-9 pl-4 pr-9 rounded-full border border-[#dfe4ec] bg-white text-sm font-medium text-[#1f2a3d] hover:border-brand/40 focus:outline-none focus:ring-2 focus:ring-brand/25 cursor-pointer";

  return (
    <div className="space-y-4">
      <div>
        <h1>Pipeline de operaciones</h1>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select value={asesor} onChange={(e) => setAsesor(e.target.value)} className={select} aria-label="Asesor">
          <option value="">Asesor: todos</option>
          {asesores.map(([id, n]) => <option key={id} value={id}>{n}</option>)}
        </select>
        <select value={entrega} onChange={(e) => setEntrega(e.target.value)} className={select} aria-label="Entrega">
          <option value="">Entrega: todas</option>
          <option value="INMEDIATA">Entrega inmediata</option>
          <option value="FUTURA">Entrega futura</option>
        </select>
        <button
          type="button"
          aria-pressed={cerradas}
          onClick={() => setCerradas((v) => !v)}
          className={`h-9 px-4 rounded-full border text-sm font-medium transition ${cerradas ? "bg-brand/10 border-brand/40 text-brand" : "bg-white border-[#dfe4ec] text-[#1f2a3d] hover:border-brand/40"}`}
        >
          {cerradas ? "✓ " : ""}Ver cerradas
        </button>
        <div className="flex-1" />
        <Link href="/admin/clientes" className="btn-brand h-10 px-5 rounded-full text-sm font-semibold uppercase tracking-wide inline-flex items-center">
          + Nueva operación
        </Link>
      </div>
      {error && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
      {!puedeMover && !loading && (
        <p className="text-xs text-slate-500">Puedes ver el avance; mover operaciones entre etapas lo hace el gestor de crédito.</p>
      )}

      {loading ? (
        <div className="flex items-center justify-center h-40"><div className="w-5 h-5 border-2 border-slate-300 border-t-slate-600 rounded-full animate-spin" /></div>
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1 snap-x" style={{ flexWrap: "nowrap" }}>
          {stages.map((s) => {
            const col = ops.filter((o) => o.etapa === s.key);
            const shown = expand[s.key] ? col : col.slice(0, LIMIT);
            return (
              <section
                key={s.key}
                onDragOver={(e) => { if (puedeMover && drag) { e.preventDefault(); setOver(s.key); } }}
                onDragLeave={() => setOver((o) => (o === s.key ? null : o))}
                onDrop={(e) => { e.preventDefault(); if (drag) move(drag, s.key); setDrag(null); setOver(null); }}
                className={`snap-start flex-1 basis-0 rounded-2xl p-2.5 transition-colors min-h-[calc(100vh-190px)] ${over === s.key ? "bg-brand/10 ring-2 ring-brand/30" : "bg-[#eef1f6]"}`}
                style={{ minWidth: 152 }}
              >
                <header className="flex items-center justify-between px-1.5 pt-1.5 pb-3 mb-1 border-b-2" style={{ borderColor: s.color }} title={s.hint}>
                  <h2 className="text-sm font-semibold text-[#192d50] flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: s.color }} />{s.label}</h2>
                  <span className="text-xs text-slate-500 ml-2">{col.length}</span>
                </header>
                <div className="space-y-2 min-h-[60px]">
                  {shown.map((o) => {
                    const dias = daysSince(o.etapaDesde);
                    const sla = s.slaDays;
                    const vencido = sla > 0 && dias > sla;
                    const cerca = sla > 0 && !vencido && dias >= Math.max(1, Math.floor(sla * 0.7));
                    // Color de la etapa; ámbar si se acerca al plazo, rojo si lo superó.
                    const borde = vencido ? "#ef4444" : cerca ? "#f59e0b" : s.color;
                    const unidad = o.unitNumber ? `${o.type === "Casa" ? "Casa" : "Depto"} ${o.unitNumber}` : o.name;
                    const origen = o.proyecto?.inmobiliaria?.name ?? o.proyecto?.name;
                    return (
                      <article
                        key={o.id}
                        draggable={puedeMover}
                        onDragStart={() => setDrag(o.id)}
                        onDragEnd={() => { setDrag(null); setOver(null); }}
                        title={`${o.client.user.name} · ${unidad}`}
                        style={{ borderLeftColor: borde }}
                        className={`bg-white rounded-xl border border-slate-200/80 border-l-4 px-3 py-2.5 shadow-[0_1px_2px_rgba(25,45,80,.06)] hover:shadow-md hover:-translate-y-px transition ${puedeMover ? "cursor-grab active:cursor-grabbing" : ""} ${drag === o.id ? "opacity-50" : ""}`}
                      >
                        <Link href={`/admin/clientes/${o.client.id}`} className="block font-semibold text-sm text-[#192d50] hover:text-brand leading-snug truncate">
                          {o.client.user.name}
                        </Link>
                        <p className="text-xs text-slate-500 mt-0.5 leading-snug line-clamp-2">
                          {unidad}{origen ? ` · ${origen}` : ""}{o.deliveryType === "FUTURA" ? " · venta futura" : ""}
                        </p>
                        {(() => {
                          const acc: Record<string, [string, string]> = {
                            VERIFICACION: [`/admin/verificacion/${o.id}`, "Verificar documentos"],
                            PRECALIFICACION: [`/admin/operaciones/${o.id}/calculadora`, "Calculadora"],
                            GESTION_CREDITO: [`/admin/operaciones/${o.id}/solicitud`, "Solicitud a entidades"],
                            ESCRITURA: [`/admin/operaciones/${o.id}/entrega`, "Preparar entrega"],
                            ENTREGA: [`/admin/operaciones/${o.id}/entrega`, "Entrega"],
                          };
                          const a = acc[s.key];
                          return a ? <Link href={a[0]} className="inline-block mt-1.5 text-[11px] font-semibold text-brand hover:underline">{a[1]} ›</Link> : null;
                        })()}
                        <div className="flex items-center justify-between gap-2 mt-2">
                          <span className={`text-[11px] leading-tight flex items-start gap-1 min-w-0 ${vencido ? "text-red-600" : cerca ? "text-amber-700" : "text-slate-500"}`}>
                            <svg className="w-3 h-3 mt-px flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true"><circle cx="12" cy="13" r="8" /><path strokeLinecap="round" d="M12 9v4l2.5 1.5M10 2h4" /></svg>
                            <span>
                            {vencido ? "SLA vencido" : s.key === "LLENADO" && dias > 0 ? `Día ${dias} sin completar` : dias === 0 ? "Hoy" : `Día ${dias}`}
                            {o._count.tasks > 0 && <span className="text-slate-400 font-normal"> · {o._count.tasks} tarea{o._count.tasks > 1 ? "s" : ""}</span>}
                            </span>
                          </span>
                          {o.client.executive && (
                            <span title={o.client.executive.name} className="w-7 h-7 rounded-full bg-brand text-white text-[10px] font-bold flex items-center justify-center flex-shrink-0 ring-2 ring-white">
                              {initials(o.client.executive.name)}
                            </span>
                          )}
                        </div>
                        {puedeMover && (
                          <select
                            value={o.etapa}
                            onChange={(e) => move(o.id, e.target.value as StageKey)}
                            className="md:hidden mt-2 w-full text-xs border border-slate-200 rounded-md px-2 py-1 bg-white"
                            aria-label="Mover a etapa"
                          >
                            {STAGES.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
                          </select>
                        )}
                      </article>
                    );
                  })}
                  {col.length > LIMIT && (
                    <button onClick={() => setExpand((e) => ({ ...e, [s.key]: !e[s.key] }))} className="w-full text-xs text-slate-500 hover:text-brand py-1.5">
                      {expand[s.key] ? "Ver menos" : `+ ${col.length - LIMIT} más`}
                    </button>
                  )}
                  {col.length === 0 && <p className="text-xs text-slate-400 text-center py-4">{puedeMover ? "Arrastra aquí" : "Sin operaciones"}</p>}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
