"use client";

import { useEffect, useState } from "react";
import { Alert, Spinner, api } from "@/components/ui/kit";
import { formatRut } from "@/lib/rut";
import { passwordChecks } from "@/lib/password-rules";

interface Perfil {
  name: string; rut: string | null; email: string; phone: string | null; address: string | null;
  clienteDesde: string; lastLoginAt: string | null; consentAt: string | null; passwordChangedAt: string | null;
  prefs: { avance: boolean; documentos: boolean; reuniones: boolean; novedades: boolean };
  equipo: { name: string; email: string; rol: string }[];
}

const fmt = (d: string, hora = true) =>
  new Date(d).toLocaleString("es-CL", { timeZone: "America/Santiago", hourCycle: "h23", day: "2-digit", month: "2-digit", year: "numeric", ...(hora ? { hour: "2-digit", minute: "2-digit" } : {}) }).replace(",", "");
const ini = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");

const AVISOS = [
  ["avance", "Avance de mis operaciones", "Cada cambio de etapa"],
  ["documentos", "Documentos por vencer", "Aviso 7 días antes"],
  ["reuniones", "Recordatorios de reuniones", "24 h y 1 h antes"],
  ["novedades", "Novedades y proyectos MYV", "Ofertas y nuevos proyectos"],
] as const;

const field = "w-full h-10 px-3 rounded-lg border border-[#dfe4ec] bg-white text-sm text-[#1f2a3d] focus:outline-none focus:ring-2 focus:ring-brand/25 focus:border-brand";

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={`relative w-10 h-[22px] rounded-full transition flex-shrink-0 ${on ? "bg-brand" : "bg-slate-200"}`}>
      <span className={`absolute top-[3px] w-4 h-4 rounded-full bg-white shadow transition-all ${on ? "left-[21px]" : "left-[3px]"}`} />
    </button>
  );
}

export default function MiPerfil() {
  const [p, setP] = useState<Perfil | null>(null);
  const [f, setF] = useState({ email: "", phone: "", address: "" });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [clave, setClave] = useState<{ open: boolean; actual: string; nueva: string; msg?: { ok: boolean; text: string } }>({ open: false, actual: "", nueva: "" });
  const [sesMsg, setSesMsg] = useState("");

  useEffect(() => {
    api<Perfil>("/api/portal/perfil").then((d) => { setP(d); setF({ email: d.email, phone: d.phone ?? "", address: d.address ?? "" }); }).catch((e) => setMsg({ ok: false, text: e.message }));
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault(); setSaving(true); setMsg(null);
    try { await api("/api/portal/perfil", { method: "PATCH", json: f }); setMsg({ ok: true, text: "Cambios guardados." }); }
    catch (err) { setMsg({ ok: false, text: (err as Error).message }); } finally { setSaving(false); }
  }
  async function setPref(k: keyof Perfil["prefs"], v: boolean) {
    if (!p) return;
    const prefs = { ...p.prefs, [k]: v };
    setP({ ...p, prefs });
    await api("/api/portal/perfil", { method: "PATCH", json: { prefs } }).catch(() => {});
  }
  async function cambiarClave(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api("/api/portal/clave", { method: "POST", json: { actual: clave.actual, nueva: clave.nueva } });
      setClave({ open: false, actual: "", nueva: "", msg: { ok: true, text: "Clave cambiada. Se cerraron tus otras sesiones." } });
      setP((x) => (x ? { ...x, passwordChangedAt: new Date().toISOString() } : x));
    } catch (err) { setClave((c) => ({ ...c, msg: { ok: false, text: (err as Error).message } })); }
  }
  async function cerrarSesiones() {
    try { await api("/api/portal/sesiones", { method: "POST" }); setSesMsg("Listo: se cerraron las sesiones de otros equipos."); }
    catch (err) { setSesMsg((err as Error).message); }
  }

  if (!p) return msg ? <Alert>{msg.text}</Alert> : <Spinner />;
  const checks = passwordChecks(clave.nueva);
  const card = "bg-white rounded-xl border border-slate-200 p-5";

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-slate-800">Mi perfil</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Cliente desde {fmt(p.clienteDesde, false).slice(3)}{p.lastLoginAt ? ` · último ingreso ${fmt(p.lastLoginAt)}` : ""}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3 items-start">
        <form onSubmit={save} className={`${card} space-y-3`}>
          <h2 className="font-heading font-semibold text-navy">Datos de contacto</h2>
          <label className="block"><span className="block text-xs font-medium text-slate-600 mb-1">Nombre</span>
            <div className={`${field} flex items-center justify-between bg-slate-50 text-slate-600`}>{p.name}<span title="Lo cambia tu asesor">🔒</span></div></label>
          <label className="block"><span className="block text-xs font-medium text-slate-600 mb-1">RUT</span>
            <div className={`${field} flex items-center justify-between bg-slate-50 text-slate-600`}>{p.rut ? formatRut(p.rut) : "—"}<span title="Lo cambia tu asesor">🔒</span></div></label>
          <label className="block"><span className="block text-xs font-medium text-slate-600 mb-1">Correo</span>
            <input type="email" required className={field} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
          <label className="block"><span className="block text-xs font-medium text-slate-600 mb-1">Celular</span>
            <input className={field} inputMode="tel" placeholder="+56 9 1234 5678" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
          <label className="block"><span className="block text-xs font-medium text-slate-600 mb-1">Dirección</span>
            <input className={field} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></label>
          <p className="text-[11px] text-slate-400">Nombre y RUT solo los cambia tu asesor. Los demás cambios quedan registrados.</p>
          {msg && <p className={`text-xs rounded-lg px-3 py-2 ${msg.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-600"}`}>{msg.text}</p>}
          <button disabled={saving} className="btn-brand h-10 px-6 rounded-full text-sm font-semibold uppercase tracking-wide disabled:opacity-60">{saving ? "Guardando…" : "Guardar cambios"}</button>
        </form>

        <div className="space-y-4">
          <section className={card}>
            <h2 className="font-heading font-semibold text-navy mb-2">Notificaciones</h2>
            <ul className="divide-y divide-slate-100">
              {AVISOS.map(([k, t, d]) => (
                <li key={k} className="flex items-center justify-between gap-3 py-2.5">
                  <span><span className="block text-sm font-semibold text-navy">{t}</span><span className="block text-xs text-slate-500">{d}</span></span>
                  <Toggle label={t} on={p.prefs[k]} onChange={(v) => setPref(k, v)} />
                </li>
              ))}
            </ul>
          </section>
          <section className={card}>
            <h2 className="font-heading font-semibold text-navy mb-2">Seguridad</h2>
            <div className="flex items-center justify-between gap-3 py-1.5">
              <span><span className="block text-sm text-slate-700">Clave</span><span className="block text-xs text-slate-500">{p.passwordChangedAt ? `Cambiada el ${fmt(p.passwordChangedAt, false)}` : "Creada al activar tu cuenta"}</span></span>
              <button type="button" onClick={() => setClave((c) => ({ ...c, open: !c.open, msg: undefined }))} className="btn-outline border bg-white h-9 px-4 rounded-full text-sm hover:bg-slate-50">Cambiar clave</button>
            </div>
            {clave.open && (
              <form onSubmit={cambiarClave} className="mt-2 space-y-2 bg-slate-50 rounded-lg p-3">
                <input type="password" required placeholder="Clave actual" autoComplete="current-password" className={field} value={clave.actual} onChange={(e) => setClave({ ...clave, actual: e.target.value })} />
                <input type="password" required placeholder="Clave nueva" autoComplete="new-password" className={field} value={clave.nueva} onChange={(e) => setClave({ ...clave, nueva: e.target.value })} />
                <p className="text-[11px] text-slate-500 flex gap-3">
                  <span className={checks.largo ? "text-green-600" : ""}>✓ 10 caracteres</span>
                  <span className={checks.mayuscula ? "text-green-600" : ""}>✓ Una mayúscula</span>
                  <span className={checks.numero ? "text-green-600" : ""}>✓ Un número</span>
                </p>
                <button className="btn-brand h-9 px-5 rounded-full text-xs font-semibold uppercase">Guardar clave</button>
              </form>
            )}
            {clave.msg && <p className={`mt-2 text-xs ${clave.msg.ok ? "text-green-700" : "text-red-600"}`}>{clave.msg.text}</p>}
            <div className="flex items-center justify-between gap-3 py-1.5 mt-2 border-t border-slate-100 pt-3">
              <span><span className="block text-sm text-slate-700">Sesiones activas</span><span className="block text-xs text-slate-500">Cierra tu cuenta en otros equipos</span></span>
              <button type="button" onClick={cerrarSesiones} className="btn-outline border bg-white h-9 px-4 rounded-full text-sm hover:bg-slate-50">Cerrar todas</button>
            </div>
            {sesMsg && <p className="mt-1 text-xs text-slate-600">{sesMsg}</p>}
          </section>
        </div>

        <div className="space-y-4">
          <section className={card}>
            <h2 className="font-heading font-semibold text-navy mb-3">Mi equipo MYV</h2>
            {p.equipo.length === 0 ? <p className="text-sm text-slate-400">Pronto te asignaremos un asesor.</p> : (
              <ul className="space-y-3">
                {p.equipo.map((m) => (
                  <li key={m.email} className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-full bg-brand text-white text-xs font-bold grid place-items-center">{ini(m.name)}</span>
                    <span><span className="block text-sm font-semibold text-navy">{m.name}</span><span className="block text-xs text-slate-500">{m.rol} · <a href={`mailto:${m.email}`} className="hover:text-brand">{m.email}</a></span></span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className={card}>
            <h2 className="font-heading font-semibold text-navy mb-2">Mis datos personales</h2>
            <p className="text-sm text-slate-500">
              {p.consentAt ? `Consentimiento Ley 19.628 aceptado el ${fmt(p.consentAt)} (IP registrada).` : "Aún no aceptas el uso de tus datos."}
            </p>
            <a href="/api/portal/mis-datos" className="btn-outline inline-flex items-center border bg-white h-9 px-4 rounded-full text-sm hover:bg-slate-50 mt-3">Descargar mis datos</a>
          </section>
        </div>
      </div>
    </div>
  );
}
