"use client";

import { useEffect, useState } from "react";
import { Alert, Btn, Field, Modal, Spinner, api, inputCls } from "@/components/ui/kit";
import { BUYER_PROFILE_LABELS, DELIVERY_TYPE_LABELS } from "@/lib/catalogs";
import { usePermissions } from "@/hooks/usePermissions";

interface Req {
  id: string;
  name: string;
  description: string | null;
  phase: number;
  deliveryType: keyof typeof DELIVERY_TYPE_LABELS | null;
  buyerProfile: keyof typeof BUYER_PROFILE_LABELS | null;
  isActive: boolean;
  order: number;
  contentId: string | null;
  content: { id: string; code: string | null; title: string; type?: string } | null;
}

const PERFILES: { key: string; label: string }[] = [
  { key: "", label: "Comunes a todos" },
  ...Object.entries(BUYER_PROFILE_LABELS).map(([key, label]) => ({ key, label })),
];

interface UnidadOpt { id: string; name: string; unitNumber: string | null; client: { user: { name: string } } }

export default function RequisitosPage() {
  const { can } = usePermissions();
  const editable = can("settings.manage");
  const puedeSolicitar = can("documents.request");
  const [reqs, setReqs] = useState<Req[] | null>(null);
  const [contents, setContents] = useState<{ id: string; code: string | null; title: string }[]>([]);
  const [edit, setEdit] = useState<Req | "new" | null>(null);
  const [profile, setProfile] = useState("");
  const [error, setError] = useState("");

  const load = () => api<Req[]>("/api/requisitos").then(setReqs).catch((e) => setError(e.message));
  useEffect(() => {
    load();
    api<typeof contents>("/api/contenidos").then(setContents).catch(() => {});
  }, []);

  // Perfil elegido: sus documentos propios más los comunes (sin perfil).
  const shown = (reqs ?? [])
    .filter((r) => (profile ? !r.buyerProfile || r.buyerProfile === profile : !r.buyerProfile))
    .sort((a, b) => a.phase - b.phase || a.order - b.order);
  const label = PERFILES.find((p) => p.key === profile)?.label ?? "";

  async function toggle(r: Req) {
    setReqs((x) => x && x.map((y) => (y.id === r.id ? { ...y, isActive: !r.isActive } : y)));
    await api(`/api/requisitos/${r.id}`, { method: "PATCH", json: { isActive: !r.isActive } }).catch(() => load());
  }

  return (
    <div className="space-y-4">
      <div>
        <h1>Listas de documentos por perfil</h1>
      </div>
      {error && <Alert>{error}</Alert>}
      <div className="grid gap-4 items-start lg:grid-cols-[210px_minmax(0,1fr)] xl:grid-cols-[200px_minmax(0,1fr)_310px]">
        <nav className="bg-white rounded-xl border p-3" aria-label="Perfiles del cliente">
          <p className="font-heading font-semibold text-navy text-[15px] px-2 pt-1 pb-2">Perfiles del cliente</p>
          {PERFILES.map((p) => (
            <button key={p.key} type="button" onClick={() => setProfile(p.key)}
              className={`block w-full text-left px-3 py-2 rounded-lg text-sm transition ${profile === p.key ? "bg-brand/10 text-brand font-semibold" : "text-slate-700 hover:bg-slate-50"}`}>
              {p.label}
            </button>
          ))}
          {editable && (
            <button type="button" onClick={() => setEdit("new")} className="btn-outline mt-3 border bg-white h-9 px-4 rounded-full text-sm hover:bg-slate-50">+ Nuevo documento</button>
          )}
        </nav>

        <section className="bg-white rounded-xl border min-w-0">
          <div className="flex items-center justify-between gap-3 px-5 py-4">
            <h2 className="font-heading font-semibold text-navy text-[15px]">{label} · {shown.length} documentos</h2>
            {editable && <button type="button" onClick={() => setEdit("new")} className="btn-outline border bg-white h-9 px-4 rounded-full text-sm hover:bg-slate-50 whitespace-nowrap">+ Agregar documento</button>}
          </div>
          {!reqs ? <Spinner /> : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-500 bg-slate-50">
                    <th className="px-5 py-2.5 font-medium">Documento</th>
                    <th className="px-3 py-2.5 font-medium">Fase · entrega</th>
                    <th className="px-3 py-2.5 font-medium">Guía</th>
                    <th className="px-5 py-2.5 font-medium">Activo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {shown.map((r) => (
                    <tr key={r.id} className={r.isActive ? "" : "opacity-60"}>
                      <td className="px-5 py-2.5">
                        {editable ? (
                          <button type="button" onClick={() => setEdit(r)} className="text-left font-semibold text-navy hover:text-brand">{r.name}</button>
                        ) : <span className="font-semibold text-navy">{r.name}</span>}
                        {profile && !r.buyerProfile && <span className="ml-2 text-[11px] text-slate-400">común</span>}
                        {r.description && <p className="text-xs text-slate-400 line-clamp-1">{r.description}</p>}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">{r.phase === 1 ? "1.ª" : "2.ª"}{r.deliveryType ? ` · ${DELIVERY_TYPE_LABELS[r.deliveryType]}` : ""}</td>
                      <td className="px-3 py-2.5">
                        {r.content ? (
                          <span title={`${r.content.code ?? ""} ${r.content.title}`} className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${r.content.type === "VIDEO" ? "bg-brand/10 text-brand" : "bg-violet-50 text-violet-700"}`}>
                            {r.content.type === "VIDEO" ? "▶ Video" : "Guía"}{r.content.code ? ` ${r.content.code}` : ""}
                          </span>
                        ) : <span className="text-slate-300">—</span>}
                      </td>
                      <td className="px-5 py-2.5">
                        <button type="button" role="switch" aria-checked={r.isActive} aria-label={`Activo: ${r.name}`} disabled={!editable} onClick={() => toggle(r)}
                          className={`relative w-10 h-[22px] rounded-full transition disabled:cursor-default ${r.isActive ? "bg-brand" : "bg-slate-200"}`}>
                          <span className={`absolute top-[3px] w-4 h-4 rounded-full bg-white shadow transition-all ${r.isActive ? "left-[21px]" : "left-[3px]"}`} />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {shown.length === 0 && <tr><td colSpan={4} className="px-5 py-8 text-center text-slate-400">Sin documentos para este perfil.</td></tr>}
                </tbody>
              </table>
            </div>
          )}
          <p className="px-5 py-3 text-xs text-slate-400 border-t border-slate-100">
            Cada documento debería tener su guía o video antes de activarse. Al solicitar, el cliente recibe la lista con el link a cada guía.
          </p>
        </section>

        {puedeSolicitar && <SolicitarPanel />}
      </div>
      {edit && (
        <ReqModal
          req={edit === "new" ? null : edit}
          contents={contents}
          onClose={() => setEdit(null)}
          onSaved={() => { setEdit(null); load(); }}
        />
      )}
    </div>
  );
}

/** Solicitar documentos a un cliente: requisitos de la fase según su perfil + adicionales. */
function SolicitarPanel() {
  const [unidades, setUnidades] = useState<UnidadOpt[]>([]);
  const [unidadId, setUnidadId] = useState("");
  const [phase, setPhase] = useState(2);
  const [extra, setExtra] = useState<string[]>([]);
  const [nuevo, setNuevo] = useState("");
  const [notify, setNotify] = useState(true);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<UnidadOpt[]>("/api/projects").then((u) => { setUnidades(u); setUnidadId((x) => x || u[0]?.id || ""); }).catch(() => {});
  }, []);

  function addExtra() {
    const t = nuevo.trim();
    if (t && !extra.includes(t)) setExtra([...extra, t]);
    setNuevo("");
  }
  async function enviar(resend = false) {
    if (!unidadId) return;
    setBusy(true); setMsg(null);
    try {
      const r = await api<{ created?: number; resent?: number; emailError: string | null }>(`/api/projects/${unidadId}/requisitos`, {
        method: "POST",
        json: resend ? { resend: true } : { phase, notify, extra },
      });
      if (resend) setMsg({ ok: !r.emailError, text: r.emailError ? `No se pudo enviar: ${r.emailError}` : `Reenviamos ${r.resent} documento(s) pendiente(s).` });
      else {
        setExtra([]);
        setMsg({ ok: !r.emailError, text: r.created === 0 ? "No había documentos nuevos que pedir: ya estaban solicitados." : `Solicitamos ${r.created} documento(s)${notify ? (r.emailError ? `, pero el correo falló: ${r.emailError}` : " y avisamos al cliente") : ""}.` });
      }
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }); } finally { setBusy(false); }
  }

  const field = "w-full h-10 px-3 rounded-lg border border-[#dfe4ec] bg-white text-sm text-[#1f2a3d] focus:outline-none focus:ring-2 focus:ring-brand/25";
  return (
    <section className="bg-white rounded-xl border p-5 space-y-3 lg:col-span-2 xl:col-span-1">
      <h2 className="font-heading font-semibold text-navy text-[15px]">Solicitar documentos a un cliente</h2>
      <label className="block"><span className="block text-xs font-medium text-slate-600 mb-1">Cliente y departamento</span>
        <select className={`${field} pill-select !w-full pr-9`} value={unidadId} onChange={(e) => setUnidadId(e.target.value)}>
          {unidades.length === 0 && <option value="">Sin unidades</option>}
          {unidades.map((u) => <option key={u.id} value={u.id}>{u.client.user.name} · {[u.unitNumber, u.name].filter(Boolean).join(" ")}</option>)}
        </select></label>
      <label className="block"><span className="block text-xs font-medium text-slate-600 mb-1">Lista</span>
        <select className={`${field} pill-select !w-full pr-9`} value={phase} onChange={(e) => setPhase(Number(e.target.value))}>
          <option value={1}>1.ª fase · bloqueo de la unidad</option>
          <option value={2}>2.ª fase · gestión del crédito</option>
        </select></label>
      <div><span className="block text-xs font-medium text-slate-600 mb-1">Documentos adicionales</span>
        <div className="min-h-10 px-2 py-1.5 rounded-lg border border-[#dfe4ec] flex flex-wrap items-center gap-1.5">
          {extra.map((t) => (
            <span key={t} className="inline-flex items-center gap-1 pl-2.5 pr-1 py-0.5 rounded-full bg-slate-100 text-xs text-slate-700">
              {t}<button type="button" aria-label={`Quitar ${t}`} onClick={() => setExtra(extra.filter((x) => x !== t))} className="w-4 h-4 rounded-full hover:bg-slate-200">×</button>
            </span>
          ))}
          <input value={nuevo} onChange={(e) => setNuevo(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addExtra(); } }} onBlur={addExtra}
            placeholder="+ agregar" className="flex-1 min-w-[90px] h-7 px-1 text-sm focus:outline-none" />
        </div></div>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" className="accent-[#0b55a0]" checked={notify} onChange={(e) => setNotify(e.target.checked)} /> Avisar al cliente por correo
      </label>
      <p className="text-[13px] text-brand bg-brand/5 rounded-lg px-3 py-2.5">El cliente recibe un correo con la lista y el link a la guía o video de cada documento.</p>
      {msg && <p className={`text-xs rounded-lg px-3 py-2 ${msg.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-600"}`}>{msg.text}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy || !unidadId} onClick={() => enviar(true)} className="btn-outline border bg-white h-10 px-4 rounded-full text-sm hover:bg-slate-50 disabled:opacity-50">Reenviar pendientes</button>
        <button type="button" disabled={busy || !unidadId} onClick={() => enviar(false)} className="btn-brand flex-1 h-10 px-5 rounded-full text-sm font-semibold uppercase tracking-wide disabled:opacity-50">Enviar solicitud</button>
      </div>
    </section>
  );
}

function ReqModal({ req, contents, onClose, onSaved }: {
  req: Req | null;
  contents: { id: string; code: string | null; title: string }[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [f, setF] = useState({
    name: req?.name ?? "",
    description: req?.description ?? "",
    phase: req?.phase ?? 2,
    deliveryType: req?.deliveryType ?? "",
    buyerProfile: req?.buyerProfile ?? "",
    contentId: req?.contentId ?? "",
    isActive: req?.isActive ?? true,
  });
  const [error, setError] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    try {
      if (req) await api(`/api/requisitos/${req.id}`, { method: "PATCH", json: f });
      else await api("/api/requisitos", { method: "POST", json: f });
      onSaved();
    } catch (err) {
      setError((err as Error).message);
    }
  }
  async function remove() {
    if (!req || !confirm("¿Eliminar este requisito? Las solicitudes ya hechas se conservan.")) return;
    await api(`/api/requisitos/${req.id}`, { method: "DELETE" });
    onSaved();
  }

  return (
    <Modal title={req ? "Editar requisito" : "Nuevo requisito"} onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <Field label="Documento"><input required className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Indicaciones para el cliente"><textarea className={inputCls} rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Fase">
            <select className={inputCls} value={f.phase} onChange={(e) => setF({ ...f, phase: Number(e.target.value) })}>
              <option value={1}>1.ª fase</option>
              <option value={2}>2.ª fase</option>
            </select>
          </Field>
          <Field label="Tipo de entrega">
            <select className={inputCls} value={f.deliveryType} onChange={(e) => setF({ ...f, deliveryType: e.target.value as typeof f.deliveryType })}>
              <option value="">Ambas</option>
              {Object.entries(DELIVERY_TYPE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Perfil del comprador">
          <select className={inputCls} value={f.buyerProfile} onChange={(e) => setF({ ...f, buyerProfile: e.target.value as typeof f.buyerProfile })}>
            <option value="">Todos</option>
            {Object.entries(BUYER_PROFILE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </Field>
        <Field label="Guía o video asociado">
          <select className={inputCls} value={f.contentId} onChange={(e) => setF({ ...f, contentId: e.target.value })}>
            <option value="">Ninguno</option>
            {contents.map((c) => <option key={c.id} value={c.id}>{c.code ? `${c.code} · ` : ""}{c.title}</option>)}
          </select>
        </Field>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" className="accent-slate-700" checked={f.isActive} onChange={(e) => setF({ ...f, isActive: e.target.checked })} />
          Activo
        </label>
        {error && <Alert>{error}</Alert>}
        <div className="flex justify-between pt-1">
          {req ? <Btn variant="danger" onClick={remove}>Eliminar</Btn> : <span />}
          <div className="flex gap-2">
            <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
            <Btn type="submit">Guardar</Btn>
          </div>
        </div>
      </form>
    </Modal>
  );
}
