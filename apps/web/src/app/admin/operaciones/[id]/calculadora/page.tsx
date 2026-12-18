"use client";

import { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert, Spinner, api } from "@/components/ui/kit";
import { RESULTADO_LABEL, ranking } from "@/lib/entidades";
import { fmtCLP, fmtUF, type Operacion } from "@/lib/client/operacion-types";

const field = "w-full h-10 px-3 rounded-lg border border-[#dfe4ec] bg-white text-sm text-[#1f2a3d] focus:outline-none focus:ring-2 focus:ring-brand/25";
const pct = (n: number | null) => (n === null ? "—" : `${(n * 100).toLocaleString("es-CL", { maximumFractionDigits: 1 })}%`);
const digits = (v: string) => Number(v.replace(/[^\d]/g, "")) || 0;
const dec = (v: string) => Number(v.replace(/\./g, "").replace(",", ".").replace(/[^\d.]/g, "")) || 0;

export default function Calculadora({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [op, setOp] = useState<Operacion | null>(null);
  const [f, setF] = useState({ valor: "", pie: "", plazo: "25", renta: "", deudas: "", uf: "" });
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    api<Operacion>(`/api/operaciones/${id}`).then((o) => {
      setOp(o);
      const s = o.unidad.simulacion;
      const valor = s?.valorUF || o.unidad.precioUF;
      setF({
        valor: valor ? String(valor).replace(".", ",") : "",
        pie: s ? String(s.pieUF).replace(".", ",") : valor ? String(Math.round(valor * 0.2 * 10) / 10).replace(".", ",") : "",
        plazo: String(s?.plazo ?? 25),
        renta: String(s?.renta || o.perfil.renta || ""),
        deudas: String(s?.deudas ?? o.perfil.deudas ?? ""),
        uf: o.uf ? String(o.uf.valor).replace(".", ",") : "",
      });
      setSel(new Set(s?.seleccion ?? []));
    }).catch((e) => setMsg({ ok: false, text: e.message }));
  }, [id]);

  const sim = useMemo(() => ({
    valorUF: dec(f.valor), pieUF: dec(f.pie), plazo: Number(f.plazo) || 25, renta: digits(f.renta), deudas: digits(f.deudas), uf: dec(f.uf),
    edadTitular: op?.perfil.edadTitular ?? null, codeudorIndependiente: op?.perfil.codeudorIndependiente ?? false,
  }), [f, op]);
  const filas = useMemo(() => (op ? ranking(op.entidades, sim) : []), [op, sim]);

  async function guardar(postular: boolean) {
    setMsg(null);
    try {
      await api(`/api/operaciones/${id}/simulacion`, { method: "PUT", json: { ...sim, seleccion: [...sel] } });
      if (postular) router.push(`/admin/operaciones/${id}/solicitud`);
      else setMsg({ ok: true, text: "Simulación guardada en la operación." });
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
  }

  if (!op) return msg ? <Alert>{msg.text}</Alert> : <Spinner />;
  const credito = Math.max(0, sim.valorUF - sim.pieUF);
  const conteo = { FACTIBLE: 0, OBSERVACIONES: 0, NO_FACTIBLE: 0 };
  filas.forEach((x) => conteo[x.resultado]++);
  const verificados = op.documentos.total > 0 && op.documentos.aprobados === op.documentos.total;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const L = "block text-xs font-medium text-slate-600 mb-1";

  return (
    <div className="space-y-3">
      <div>
        <h1>Calculadora hipotecaria</h1>
      </div>
      <p className="text-sm text-slate-500">
        Operación <Link href={`/admin/clientes/${op.cliente.id}`} className="font-semibold text-navy hover:text-brand">{op.unidad.label}{op.unidad.proyecto ? ` · ${op.unidad.proyecto}` : ""} / {op.cliente.name}</Link> · etapa {op.unidad.etapaLabel}
      </p>
      {msg && <p className={`text-sm rounded-lg px-3 py-2 ${msg.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-600"}`}>{msg.text}</p>}

      <div className="grid gap-4 items-start lg:grid-cols-[340px_minmax(0,1fr)]">
        <section className="bg-white rounded-xl border p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading font-semibold text-navy text-[15px]">Datos de la simulación</h2>
            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${verificados ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-700"}`}>
              {verificados ? "Datos verificados" : `Docs ${op.documentos.aprobados}/${op.documentos.total}`}
            </span>
          </div>
          <label className="block"><span className={L}>Valor de la propiedad (UF)</span><input inputMode="decimal" className={field} value={f.valor} onChange={set("valor")} /></label>
          <label className="block"><span className={L}>Pie pagado + por acreditar (UF){sim.valorUF > 0 && sim.pieUF > 0 ? ` · ${Math.round((sim.pieUF / sim.valorUF) * 100)}%` : ""}</span><input inputMode="decimal" className={field} value={f.pie} onChange={set("pie")} /></label>
          <div className="rounded-lg bg-slate-50 px-3 py-2 text-sm flex justify-between"><span className="text-slate-500">Monto del crédito</span><span className="font-semibold text-navy">{fmtUF(credito, 1)}</span></div>
          <label className="block"><span className={L}>Plazo (años)</span>
            <select className={`${field} pill-select !w-full pr-8`} value={f.plazo} onChange={(e) => setF({ ...f, plazo: e.target.value })}>
              {[15, 20, 25, 30].map((n) => <option key={n} value={n}>{n} años</option>)}
            </select></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block"><span className={L}>Renta combinada ($)</span><input inputMode="numeric" className={field} value={f.renta ? Number(digits(f.renta)).toLocaleString("es-CL") : ""} onChange={set("renta")} /></label>
            <label className="block"><span className={L}>Deudas mensuales ($)</span><input inputMode="numeric" className={field} value={f.deudas ? Number(digits(f.deudas)).toLocaleString("es-CL") : ""} onChange={set("deudas")} /></label>
          </div>
          <label className="block"><span className={L}>UF del día</span><input inputMode="decimal" className={field} value={f.uf} onChange={set("uf")} /></label>
          <p className="text-xs text-slate-400">{op.uf ? `mindicador.cl, ${new Date(op.uf.fecha).toLocaleDateString("es-CL", { timeZone: "America/Santiago" })}` : "Sin conexión con mindicador.cl: ingrésala a mano."} Renta y deudas vienen del Estado de Situación.</p>
          <div className="grid gap-2 pt-1">
            {op.puede.calcular && <button type="button" onClick={() => guardar(false)} className="btn-outline border bg-white h-10 px-4 rounded-full text-sm hover:bg-slate-50 w-full">Guardar simulación</button>}
            {op.puede.calcular && <button type="button" disabled={sel.size === 0} onClick={() => guardar(true)} className="btn-brand w-full h-10 px-4 rounded-full text-sm font-semibold uppercase tracking-wide disabled:opacity-50">Postular a seleccionadas ({sel.size})</button>}
          </div>
        </section>

        <section className="bg-white rounded-xl border min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-3 px-5 pt-4 pb-3">
            <h2 className="font-heading font-semibold text-navy text-[15px]">Ranking de entidades</h2>
            <span className="text-[13px] text-slate-500">{conteo.FACTIBLE} factibles · {conteo.OBSERVACIONES} con observaciones · {conteo.NO_FACTIBLE} no factibles</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 bg-slate-50">
                  <th className="pl-5 py-2.5 w-8" /><th className="px-3 py-2.5 font-medium">Entidad</th><th className="px-3 py-2.5 font-medium">Resultado</th>
                  <th className="px-3 py-2.5 font-medium">Dividendo</th><th className="px-3 py-2.5 font-medium">En pesos</th><th className="px-3 py-2.5 font-medium">Carga</th>
                  <th className="px-5 py-2.5 font-medium">Regla que no cumple</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filas.map((x) => {
                  const no = x.resultado === "NO_FACTIBLE";
                  return (
                    <tr key={x.entidad.id}>
                      <td className="pl-5 py-3"><input type="checkbox" className="w-4 h-4 accent-[#0b55a0]" aria-label={`Seleccionar ${x.entidad.nombre}`} checked={sel.has(x.entidad.id)}
                        onChange={() => { const s = new Set(sel); if (s.has(x.entidad.id)) s.delete(x.entidad.id); else s.add(x.entidad.id); setSel(s); }} /></td>
                      <td className="px-3 py-3"><span className="block font-semibold text-navy">{x.entidad.nombre}</span><span className="block text-xs text-slate-400">{x.entidad.tipo === "BANCO" ? "Banco" : "Mutuaria"} · {pct(x.entidad.tasaAnual)} · {x.plazo} años</span></td>
                      <td className="px-3 py-3"><span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${RESULTADO_LABEL[x.resultado].cls}`}>{RESULTADO_LABEL[x.resultado].label}</span></td>
                      <td className="px-3 py-3 whitespace-nowrap">{no || !x.dividendoUF ? "—" : fmtUF(x.dividendoUF, 1)}</td>
                      <td className="px-3 py-3 whitespace-nowrap">{no || !x.dividendo ? "—" : fmtCLP(x.dividendo)}</td>
                      <td className="px-3 py-3">{no ? "—" : pct(x.carga)}</td>
                      <td className="px-5 py-3 text-slate-500 text-[13px]">{x.regla ?? "—"}</td>
                    </tr>
                  );
                })}
                {filas.length === 0 && <tr><td colSpan={7} className="px-5 py-8 text-center text-slate-400">No hay entidades activas. Agrégalas en Configuración › Entidades financieras.</td></tr>}
              </tbody>
            </table>
          </div>
          <p className="px-5 py-3 text-xs text-slate-400 border-t border-slate-100">Dividendo = crédito × i / (1 − (1+i)<sup>−n</sup>) + seguros (0,7 UF) · Reglas por entidad editables por el administrador.</p>
        </section>
      </div>
    </div>
  );
}
