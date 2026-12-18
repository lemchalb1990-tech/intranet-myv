"use client";

import { useEffect, useState } from "react";
import { Alert, Modal, Spinner, api } from "@/components/ui/kit";
import { usePermissions } from "@/hooks/usePermissions";

interface Ejecutivo { id?: string; nombre: string; email: string; telefono: string | null; activo: boolean }
interface Entidad {
  id: string; nombre: string; tipo: "BANCO" | "MUTUARIA"; tasaAnual: number; plazoMin: number; plazoMax: number;
  financiamiento: number; cargaDividendo: number; cargaTotal: number; edadMaxima: number; rentaMinima: number | null;
  aceptaCodeudorIndependiente: boolean; notas: string | null; activa: boolean; orden: number; ejecutivos: Ejecutivo[];
}

const p = (n: number) => `${(n * 100).toLocaleString("es-CL", { maximumFractionDigits: 2 })}%`;
const field = "w-full h-10 px-3 rounded-lg border border-[#dfe4ec] bg-white text-sm text-[#1f2a3d] focus:outline-none focus:ring-2 focus:ring-brand/25";

function Toggle({ on, onChange, label, disabled }: { on: boolean; onChange: () => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={onChange}
      className={`relative w-10 h-[22px] rounded-full transition disabled:cursor-default ${on ? "bg-brand" : "bg-slate-200"}`}>
      <span className={`absolute top-[3px] w-4 h-4 rounded-full bg-white shadow transition-all ${on ? "left-[21px]" : "left-[3px]"}`} />
    </button>
  );
}

export default function EntidadesPage() {
  const { can } = usePermissions();
  const editable = can("settings.manage");
  const [rows, setRows] = useState<Entidad[] | null>(null);
  const [edit, setEdit] = useState<Entidad | "new" | null>(null);
  const [error, setError] = useState("");
  const load = () => api<Entidad[]>("/api/entidades").then(setRows).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  async function toggle(e: Entidad) {
    setRows((r) => r && r.map((x) => (x.id === e.id ? { ...x, activa: !e.activa } : x)));
    await api(`/api/entidades/${e.id}`, { method: "PATCH", json: { activa: !e.activa } }).catch(() => load());
  }

  return (
    <div className="space-y-4">
      <div>
        <h1>Entidades financieras</h1>
      </div>
      {error && <Alert>{error}</Alert>}
      <section className="bg-white rounded-xl border">
        <div className="flex items-center justify-between gap-3 px-5 py-4">
          <h2 className="font-heading font-semibold text-navy text-[15px]">Bancos y mutuarias</h2>
          {editable && <button type="button" onClick={() => setEdit("new")} className="btn-brand h-10 px-5 rounded-full text-sm font-semibold uppercase tracking-wide">+ Agregar entidad</button>}
        </div>
        {!rows ? <Spinner /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 bg-slate-50">
                  {["Entidad", "Tipo", "Tasa", "Plazos", "% financ.", "Carga div.", "Carga total", "Edad + plazo", "Ejecutivos", "Activa"].map((h) => <th key={h} className="px-4 py-2.5 font-medium whitespace-nowrap">{h}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((e) => (
                  <tr key={e.id} className={e.activa ? "" : "opacity-60"}>
                    <td className="px-4 py-3">
                      {editable ? <button type="button" onClick={() => setEdit(e)} className="font-semibold text-navy hover:text-brand text-left">{e.nombre}</button> : <span className="font-semibold text-navy">{e.nombre}</span>}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{e.tipo === "BANCO" ? "Banco" : "Mutuaria"}</td>
                    <td className="px-4 py-3">{p(e.tasaAnual)}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{e.plazoMin}–{e.plazoMax} años</td>
                    <td className="px-4 py-3">{p(e.financiamiento)}</td>
                    <td className="px-4 py-3">≤ {p(e.cargaDividendo)}</td>
                    <td className="px-4 py-3">≤ {p(e.cargaTotal)}</td>
                    <td className="px-4 py-3">≤ {e.edadMaxima}</td>
                    <td className="px-4 py-3 text-slate-600">{e.ejecutivos.length || "—"}</td>
                    <td className="px-4 py-3"><Toggle on={e.activa} disabled={!editable} label={`Activa: ${e.nombre}`} onChange={() => toggle(e)} /></td>
                  </tr>
                ))}
                {rows.length === 0 && <tr><td colSpan={10} className="px-5 py-8 text-center text-slate-400">Agrega la primera entidad.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
        <p className="px-5 py-3 text-xs text-slate-400 border-t border-slate-100">
          Valores referenciales: confírmalos con cada entidad. La calculadora y las solicitudes usan estas reglas; cada cambio queda en el registro de accesos.
        </p>
      </section>
      {edit && <EntidadModal ent={edit === "new" ? null : edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
    </div>
  );
}

function L({ t, children }: { t: string; children: React.ReactNode }) {
  return <label className="block"><span className="block text-xs font-medium text-slate-600 mb-1">{t}</span>{children}</label>;
}

function EntidadModal({ ent, onClose, onSaved }: { ent: Entidad | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    nombre: ent?.nombre ?? "", tipo: ent?.tipo ?? "BANCO",
    tasa: ent ? String(+(ent.tasaAnual * 100).toFixed(2)) : "4.5", plazoMin: String(ent?.plazoMin ?? 15), plazoMax: String(ent?.plazoMax ?? 30),
    fin: ent ? String(+(ent.financiamiento * 100).toFixed(1)) : "80", cDiv: ent ? String(+(ent.cargaDividendo * 100).toFixed(1)) : "25",
    cTot: ent ? String(+(ent.cargaTotal * 100).toFixed(1)) : "50", edad: String(ent?.edadMaxima ?? 75), renta: ent?.rentaMinima ? String(ent.rentaMinima) : "",
    indep: ent?.aceptaCodeudorIndependiente ?? true, notas: ent?.notas ?? "",
  });
  const [ej, setEj] = useState<Ejecutivo[]>(ent?.ejecutivos ?? []);
  const [error, setError] = useState("");
  const n = (v: string) => Number(v.replace(",", "."));

  async function save(e: React.FormEvent) {
    e.preventDefault(); setError("");
    const body = {
      nombre: f.nombre, tipo: f.tipo, tasaAnual: n(f.tasa) / 100, plazoMin: n(f.plazoMin), plazoMax: n(f.plazoMax),
      financiamiento: n(f.fin) / 100, cargaDividendo: n(f.cDiv) / 100, cargaTotal: n(f.cTot) / 100, edadMaxima: n(f.edad),
      rentaMinima: f.renta ? n(f.renta.replace(/\./g, "")) : null, aceptaCodeudorIndependiente: f.indep, notas: f.notas, ejecutivos: ej,
    };
    try {
      if (ent) await api(`/api/entidades/${ent.id}`, { method: "PATCH", json: body });
      else await api("/api/entidades", { method: "POST", json: body });
      onSaved();
    } catch (err) { setError((err as Error).message); }
  }
  async function remove() {
    if (!ent || !confirm(`¿Eliminar ${ent.nombre}? Si ya tiene solicitudes, solo se desactiva.`)) return;
    await api(`/api/entidades/${ent.id}`, { method: "DELETE" }).catch(() => {});
    onSaved();
  }

  return (
    <Modal wide title={ent ? `Editar ${ent.nombre}` : "Nueva entidad"} onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <div className="grid grid-cols-[1fr_150px] gap-3">
          <L t="Nombre"><input required className={field} value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></L>
          <L t="Tipo"><select className={`${field} pill-select !w-full pr-8`} value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value as "BANCO" })}><option value="BANCO">Banco</option><option value="MUTUARIA">Mutuaria</option></select></L>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <L t="Tasa anual (%)"><input inputMode="decimal" className={field} value={f.tasa} onChange={(e) => setF({ ...f, tasa: e.target.value })} /></L>
          <L t="Plazo mínimo (años)"><input inputMode="numeric" className={field} value={f.plazoMin} onChange={(e) => setF({ ...f, plazoMin: e.target.value })} /></L>
          <L t="Plazo máximo (años)"><input inputMode="numeric" className={field} value={f.plazoMax} onChange={(e) => setF({ ...f, plazoMax: e.target.value })} /></L>
          <L t="% que financia"><input inputMode="decimal" className={field} value={f.fin} onChange={(e) => setF({ ...f, fin: e.target.value })} /></L>
          <L t="Tope dividendo / renta (%)"><input inputMode="decimal" className={field} value={f.cDiv} onChange={(e) => setF({ ...f, cDiv: e.target.value })} /></L>
          <L t="Tope deudas / renta (%)"><input inputMode="decimal" className={field} value={f.cTot} onChange={(e) => setF({ ...f, cTot: e.target.value })} /></L>
          <L t="Edad + plazo máximo"><input inputMode="numeric" className={field} value={f.edad} onChange={(e) => setF({ ...f, edad: e.target.value })} /></L>
          <L t="Renta mínima ($, opcional)"><input inputMode="numeric" className={field} value={f.renta} onChange={(e) => setF({ ...f, renta: e.target.value })} /></L>
          <label className="flex items-center gap-2 text-sm text-slate-700 pt-5"><input type="checkbox" className="accent-[#0b55a0]" checked={f.indep} onChange={(e) => setF({ ...f, indep: e.target.checked })} /> Acepta codeudor independiente</label>
        </div>
        <L t="Notas"><textarea rows={2} className={`${field} h-auto py-2`} value={f.notas} onChange={(e) => setF({ ...f, notas: e.target.value })} /></L>
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium text-slate-600">Ejecutivos bancarios</span>
            <button type="button" onClick={() => setEj([...ej, { nombre: "", email: "", telefono: null, activo: true }])} className="text-xs text-brand hover:underline">+ Agregar ejecutivo</button>
          </div>
          {ej.length === 0 && <p className="text-xs text-slate-400">Sin ejecutivos: las solicitudes se envían a quien registres aquí.</p>}
          <div className="space-y-2">
            {ej.map((x, i) => (
              <div key={x.id ?? i} className="grid grid-cols-[1fr_1fr_120px_28px] gap-2">
                <input placeholder="Nombre" className={field} value={x.nombre} onChange={(e) => setEj(ej.map((y, j) => (j === i ? { ...y, nombre: e.target.value } : y)))} />
                <input placeholder="Correo" type="email" className={field} value={x.email} onChange={(e) => setEj(ej.map((y, j) => (j === i ? { ...y, email: e.target.value } : y)))} />
                <input placeholder="Teléfono" className={field} value={x.telefono ?? ""} onChange={(e) => setEj(ej.map((y, j) => (j === i ? { ...y, telefono: e.target.value } : y)))} />
                <button type="button" aria-label="Quitar ejecutivo" onClick={() => setEj(ej.filter((_, j) => j !== i))} className="text-slate-400 hover:text-red-600">×</button>
              </div>
            ))}
          </div>
        </div>
        {error && <Alert>{error}</Alert>}
        <div className="flex justify-between pt-1">
          {ent ? <button type="button" onClick={remove} className="h-10 px-4 rounded-full text-sm text-red-600 hover:bg-red-50">Eliminar</button> : <span />}
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="btn-outline border bg-white h-10 px-5 rounded-full text-sm hover:bg-slate-50">Cancelar</button>
            <button className="btn-brand h-10 px-6 rounded-full text-sm font-semibold uppercase">Guardar</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
