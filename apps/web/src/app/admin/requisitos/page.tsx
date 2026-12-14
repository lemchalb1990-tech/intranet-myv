"use client";

import { useEffect, useState } from "react";
import { Alert, Btn, Field, Modal, PageHeader, Spinner, api, inputCls } from "@/components/ui/kit";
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
  content: { id: string; code: string | null; title: string } | null;
}

export default function RequisitosPage() {
  const { can } = usePermissions();
  const editable = can("settings.manage");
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

  const shown = (reqs ?? []).filter((r) => !profile || !r.buyerProfile || r.buyerProfile === profile);

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <PageHeader
        title="Requisitos de la reserva"
        subtitle="Documentos que se piden en la 1.ª fase (bloqueo de la unidad) y en la 2.ª fase, según el tipo de entrega y el perfil del comprador."
        actions={editable && <Btn onClick={() => setEdit("new")}>Nuevo requisito</Btn>}
      />
      <select className={`${inputCls} w-auto`} value={profile} onChange={(e) => setProfile(e.target.value)} aria-label="Filtrar por perfil">
        <option value="">Todos los perfiles</option>
        {Object.entries(BUYER_PROFILE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </select>
      {error && <Alert>{error}</Alert>}
      {!reqs ? <Spinner /> : [1, 2].map((phase) => (
        <div key={phase} className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
          <h2 className="px-4 py-3 border-b border-slate-100 font-semibold text-sm text-slate-800">
            {phase === 1 ? "1.ª fase: bloqueo de la unidad" : "2.ª fase: gestión del crédito / formalización"}
          </h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-500 border-b border-slate-100">
                <th className="px-4 py-2">Documento</th>
                <th className="px-4 py-2">Entrega</th>
                <th className="px-4 py-2">Perfil</th>
                <th className="px-4 py-2">Guía / video</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {shown.filter((r) => r.phase === phase).map((r) => (
                <tr key={r.id} className={r.isActive ? "" : "opacity-50"}>
                  <td className="px-4 py-2">
                    <p className="text-slate-800">{r.name}</p>
                    {r.description && <p className="text-xs text-slate-400">{r.description}</p>}
                  </td>
                  <td className="px-4 py-2 text-xs">{r.deliveryType ? DELIVERY_TYPE_LABELS[r.deliveryType] : "Ambas"}</td>
                  <td className="px-4 py-2 text-xs">{r.buyerProfile ? BUYER_PROFILE_LABELS[r.buyerProfile] : "Todos"}</td>
                  <td className="px-4 py-2 text-xs text-slate-500">{r.content ? `${r.content.code ?? ""} ${r.content.title}` : "—"}</td>
                  <td className="px-4 py-2 text-right">{editable && <Btn variant="ghost" onClick={() => setEdit(r)}>Editar</Btn>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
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
