"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Alert, Spinner, api } from "@/components/ui/kit";
import { cuotaFactor } from "@/lib/calculator";
import { ESTADO_SOL } from "@/lib/client/operacion-types";

interface Sol {
  id: string; estado: string; montoUF: number; plazoAnios: number; aprobadoUF: number | null; tasaAprobada: number | null; plazoAprobado: number | null;
  dividendoUF: number | null; condiciones: string | null; avisoClienteAt: string | null; puedeMover: boolean;
  entidad: { id: string; nombre: string; tasaAnual: number };
  unidad: { id: string; label: string; etapa: string };
  cliente: { id: string; name: string; email: string; phone: string | null };
}
interface Envio { canal: "correo" | "whatsapp"; at: string; quien: string | null; estado: string }

const field = "w-full h-10 px-3 rounded-lg border border-[#dfe4ec] bg-white text-sm text-[#1f2a3d] focus:outline-none focus:ring-2 focus:ring-brand/25";
const dec = (v: string) => Number(v.replace(/\./g, "").replace(",", ".")) || 0;
const fecha = (d: string) => new Date(d).toLocaleString("es-CL", { timeZone: "America/Santiago", hourCycle: "h23", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", "");

export default function AvisoAprobado({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [s, setS] = useState<Sol | null>(null);
  const [f, setF] = useState({ monto: "", plazo: "", tasa: "", condiciones: "", promesa: true });
  const [envios, setEnvios] = useState<Envio[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api<Sol>(`/api/solicitudes/${id}`)
    .then((x) => {
      setS(x);
      setF((p) => (p.monto ? p : {
        monto: String(x.aprobadoUF ?? x.montoUF).replace(".", ","),
        plazo: String(x.plazoAprobado ?? x.plazoAnios),
        tasa: String(+(((x.tasaAprobada ?? x.entidad.tasaAnual) * 100).toFixed(2))).replace(".", ","),
        condiciones: x.condiciones ?? "",
        promesa: true,
      }));
      return api<Envio[]>(`/api/solicitudes/${id}/aviso`).then(setEnvios).catch(() => {});
    })
    .catch((e) => setMsg({ ok: false, text: (e as Error).message })), [id]);
  useEffect(() => { load(); }, [load]);

  if (!s) return msg ? <Alert>{msg.text}</Alert> : <Spinner />;
  const monto = dec(f.monto), plazo = Number(f.plazo) || 0, tasa = dec(f.tasa) / 100;
  const dividendoUF = monto && plazo ? monto * cuotaFactor(tasa, plazo) + 0.7 : 0;
  const aprobada = s.estado === "APROBADA";
  const nombre = s.cliente.name.split(/\s+/)[0];
  const textoWa = `¡Hola ${nombre}! Tu crédito hipotecario con ${s.entidad.nombre} fue aprobado: UF ${Math.round(monto).toLocaleString("es-CL")} a ${plazo} años. Te llamaremos para coordinar la firma.`;
  const tel = (s.cliente.phone ?? "").replace(/\D/g, "");
  const telWa = tel.length === 9 ? `56${tel}` : tel;

  async function registrar(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      await api(`/api/solicitudes/${id}`, { method: "PATCH", json: { estado: "APROBADA", aprobadoUF: monto, plazoAprobado: plazo, tasaAprobada: tasa, dividendoUF: Math.round(dividendoUF * 100) / 100, condiciones: f.condiciones, pasarAPromesa: f.promesa } });
      setMsg({ ok: true, text: `Aprobación registrada${f.promesa ? " y la operación pasa a Promesa" : ""}. Ahora avísale al cliente.` });
      await load();
    } catch (err) { setMsg({ ok: false, text: (err as Error).message }); } finally { setBusy(false); }
  }
  async function correo() {
    setBusy(true); setMsg(null);
    try { await api(`/api/solicitudes/${id}/aviso`, { method: "POST", json: { canal: "correo" } }); setMsg({ ok: true, text: `Correo enviado a ${s!.cliente.email}.` }); await load(); }
    catch (err) { setMsg({ ok: false, text: (err as Error).message }); } finally { setBusy(false); }
  }
  async function whatsapp() {
    window.open(`https://wa.me/${telWa}?text=${encodeURIComponent(textoWa)}`, "_blank", "noopener,noreferrer");
    await api(`/api/solicitudes/${id}/aviso`, { method: "POST", json: { canal: "whatsapp" } }).catch(() => {});
    load();
  }
  const L = "block text-xs font-medium text-slate-600 mb-1";

  return (
    <div className="space-y-3">
      <div>
        <h1>Aviso de crédito aprobado</h1>
      </div>
      <p className="text-sm text-slate-500">
        <Link href={`/admin/clientes/${s.cliente.id}`} className="font-semibold text-navy hover:text-brand">{s.cliente.name}</Link> · {s.unidad.label} ·{" "}
        <Link href={`/admin/operaciones/${s.unidad.id}/solicitud`} className="text-brand hover:underline">volver a solicitudes</Link>
        <span className={`ml-2 px-2.5 py-0.5 rounded-full text-xs font-semibold ${ESTADO_SOL[s.estado]?.cls}`}>{ESTADO_SOL[s.estado]?.label}</span>
      </p>
      {msg && <p className={`text-sm rounded-lg px-3 py-2 ${msg.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-600"}`}>{msg.text}</p>}

      <div className="grid gap-4 items-start lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(0,1fr)_340px]">
        <form onSubmit={registrar} className="bg-white rounded-xl border p-5 space-y-3">
          <h2 className="font-heading font-semibold text-navy text-[15px]">Datos de la aprobación</h2>
          <label className="block"><span className={L}>Entidad</span><div className={`${field} flex items-center bg-slate-50`}>{s.entidad.nombre}</div></label>
          <label className="block"><span className={L}>Monto aprobado (UF)</span><input inputMode="decimal" className={field} value={f.monto} onChange={(e) => setF({ ...f, monto: e.target.value })} /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block"><span className={L}>Plazo (años)</span><input inputMode="numeric" className={field} value={f.plazo} onChange={(e) => setF({ ...f, plazo: e.target.value })} /></label>
            <label className="block"><span className={L}>Tasa (%)</span><input inputMode="decimal" className={field} value={f.tasa} onChange={(e) => setF({ ...f, tasa: e.target.value })} /></label>
          </div>
          <div className="rounded-lg bg-slate-50 px-3 py-2 text-sm flex justify-between"><span className="text-slate-500">Dividendo estimado</span><span className="font-semibold text-navy">UF {dividendoUF.toLocaleString("es-CL", { maximumFractionDigits: 1 })}</span></div>
          <label className="block"><span className={L}>Condiciones</span><textarea rows={3} className={`${field} h-auto py-2`} value={f.condiciones} onChange={(e) => setF({ ...f, condiciones: e.target.value })} placeholder="Ej.: seguro de desgravamen con codeudor" /></label>
          <label className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" className="accent-[#0b55a0]" checked={f.promesa} onChange={(e) => setF({ ...f, promesa: e.target.checked })} /> Pasar la operación a Promesa</label>
          {s.puedeMover && <button disabled={busy} className="btn-brand w-full h-10 rounded-full text-sm font-semibold uppercase tracking-wide disabled:opacity-50">{aprobada ? "Actualizar aprobación" : "Registrar aprobación"}</button>}
        </form>

        <section className="rounded-xl border bg-[#eef1f6] p-6 grid place-items-center min-h-[420px]">
          <div className="w-full max-w-[400px] rounded-[18px] p-8 text-white shadow-xl" style={{ background: "linear-gradient(135deg,#192d50,#0b55a0)" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/mv-isotipo-blanco.png" alt="M&V" className="h-8 w-auto mb-6" />
            <p className="text-[15px] opacity-85">¡Felicitaciones, {nombre}!</p>
            <p className="font-heading text-[28px] leading-tight font-bold mt-1">Tu crédito hipotecario fue aprobado</p>
            <dl className="grid grid-cols-2 gap-y-3 gap-x-4 mt-6 text-sm">
              <div><dt className="opacity-70">Entidad</dt><dd className="font-bold text-base">{s.entidad.nombre}</dd></div>
              <div><dt className="opacity-70">Monto</dt><dd className="font-bold text-base">UF {Math.round(monto).toLocaleString("es-CL")}</dd></div>
              <div><dt className="opacity-70">Plazo</dt><dd className="font-bold text-base">{plazo} años</dd></div>
              <div><dt className="opacity-70">Propiedad</dt><dd className="font-bold text-base">{s.unidad.label}</dd></div>
            </dl>
            <p className="mt-6 text-xs opacity-75">M&amp;V Gestión Inteligente</p>
          </div>
          <p className="text-xs text-slate-500 mt-4">Así llega al cliente en el correo &quot;Crédito aprobado&quot;.</p>
        </section>

        <div className="space-y-4 lg:col-span-2 xl:col-span-1">
          <section className="bg-white rounded-xl border p-5">
            <h2 className="font-heading font-semibold text-navy text-[15px]">✉ Correo</h2>
            <p className="text-[13px] text-slate-500 mt-1">Para {s.cliente.email} · plantilla &quot;Crédito aprobado&quot; con la tarjeta</p>
            <button type="button" disabled={!aprobada || busy || !s.puedeMover} onClick={correo} className="btn-brand w-full h-10 mt-3 rounded-full text-sm font-semibold uppercase tracking-wide disabled:opacity-50">Enviar por correo</button>
          </section>
          <section className="bg-white rounded-xl border p-5">
            <h2 className="font-heading font-semibold text-navy text-[15px]">WhatsApp</h2>
            <p className="mt-2 rounded-lg bg-[#dcf8c6] px-3 py-2.5 text-[13px] text-slate-700">{textoWa}</p>
            <p className="text-[13px] text-slate-500 mt-2">{s.cliente.phone ?? "El cliente no tiene celular registrado"}</p>
            <button type="button" disabled={!aprobada || !telWa || !s.puedeMover} onClick={whatsapp} className="w-full h-10 mt-2 rounded-full border border-green-600 text-green-700 text-sm font-semibold hover:bg-green-50 disabled:opacity-50">Enviar por WhatsApp</button>
          </section>
          <section className="bg-white rounded-xl border p-5">
            <h2 className="font-heading font-semibold text-navy text-[15px] mb-2">Envíos</h2>
            {envios.length === 0 ? <p className="text-sm text-slate-400">Aún no se avisa al cliente.</p> : (
              <ol className="border-l-2 border-slate-200 ml-2 space-y-3">
                {envios.map((e, i) => (
                  <li key={i} className="relative pl-4">
                    <span className="absolute -left-[7px] top-1 w-3 h-3 rounded-full bg-brand ring-2 ring-white" />
                    <span className="block text-sm text-slate-700">{e.canal === "correo" ? `Correo ${e.estado === "SENT" ? "enviado" : e.estado === "NOT_CONFIGURED" ? "registrado (sin proveedor)" : "con error"}` : "WhatsApp abierto"}{e.quien ? ` por ${e.quien}` : ""}</span>
                    <span className="block text-xs text-slate-400">{fecha(e.at)}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
