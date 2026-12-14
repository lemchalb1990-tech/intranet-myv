"use client";

import { useState } from "react";
import { Alert, Btn, Card, Field, api, inputCls } from "@/components/ui/kit";
import { DELIVERY_TYPE_LABELS, fmtUF } from "@/lib/catalogs";

export interface UnitCommercial {
  id: string;
  deliveryType: "INMEDIATA" | "FUTURA" | null;
  modelo: string | null;
  tipologia: string | null;
  orientacion: string | null;
  superficieM2: number | null;
  superficieTerrazaM2: number | null;
  precioListaUF: number | null;
  precioEstacionamientoUF: number | null;
  precioBodegaUF: number | null;
}

const FIELDS: { key: keyof UnitCommercial; label: string; num?: boolean }[] = [
  { key: "modelo", label: "Modelo" },
  { key: "tipologia", label: "Tipología" },
  { key: "orientacion", label: "Orientación" },
  { key: "superficieM2", label: "m² departamento", num: true },
  { key: "superficieTerrazaM2", label: "m² terraza", num: true },
  { key: "precioListaUF", label: "Precio lista (UF)", num: true },
  { key: "precioEstacionamientoUF", label: "Estacionamiento (UF)", num: true },
  { key: "precioBodegaUF", label: "Bodega (UF)", num: true },
];

export default function UnitCommercialCard({ unidad, canEdit, canRequest, onSaved }: {
  unidad: UnitCommercial;
  canEdit: boolean;
  canRequest: boolean;
  onSaved: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  function start() {
    const f: Record<string, string> = { deliveryType: unidad.deliveryType ?? "" };
    for (const x of FIELDS) f[x.key] = unidad[x.key] === null ? "" : String(unidad[x.key]);
    setForm(f);
    setEditing(true);
  }

  async function save() {
    setBusy(true);
    try {
      await api(`/api/projects/${unidad.id}`, { method: "PATCH", json: form });
      setEditing(false);
      setMsg({ kind: "ok", text: "Ficha guardada." });
      onSaved();
    } catch (e) {
      setMsg({ kind: "error", text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function request(phase: 1 | 2) {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api<{ created: number; emailError: string | null }>(`/api/projects/${unidad.id}/requisitos`, {
        method: "POST",
        json: { phase, notify: true },
      });
      setMsg(
        r.created === 0
          ? { kind: "ok", text: `No hay requisitos nuevos de la ${phase}.ª fase para solicitar.` }
          : r.emailError
          ? { kind: "error", text: `Se solicitaron ${r.created} documentos, pero el correo falló: ${r.emailError}` }
          : { kind: "ok", text: `Se solicitaron ${r.created} documentos y se avisó al cliente por correo.` }
      );
      onSaved();
    } catch (e) {
      setMsg({ kind: "error", text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card
      title="Ficha comercial"
      actions={
        <div className="flex gap-2">
          {canRequest && (
            <>
              <Btn variant="secondary" disabled={busy} onClick={() => request(1)}>Pedir requisitos 1.ª fase</Btn>
              <Btn variant="secondary" disabled={busy} onClick={() => request(2)}>Pedir requisitos 2.ª fase</Btn>
            </>
          )}
          {canEdit && !editing && <Btn variant="ghost" onClick={start}>Editar</Btn>}
        </div>
      }
    >
      {editing ? (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Tipo de entrega">
              <select className={inputCls} value={form.deliveryType} onChange={(e) => setForm({ ...form, deliveryType: e.target.value })}>
                <option value="">Según el proyecto</option>
                {Object.entries(DELIVERY_TYPE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </Field>
            {FIELDS.map((f) => (
              <Field key={f.key} label={f.label}>
                <input className={inputCls} inputMode={f.num ? "decimal" : undefined} value={form[f.key]} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} />
              </Field>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <Btn variant="secondary" onClick={() => setEditing(false)}>Cancelar</Btn>
            <Btn onClick={save} disabled={busy}>Guardar</Btn>
          </div>
        </div>
      ) : (
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
          <div>
            <dt className="text-xs text-slate-400">Tipo de entrega</dt>
            <dd className="text-slate-800">{unidad.deliveryType ? DELIVERY_TYPE_LABELS[unidad.deliveryType] : "Según el proyecto"}</dd>
          </div>
          {FIELDS.map((f) => (
            <div key={f.key}>
              <dt className="text-xs text-slate-400">{f.label}</dt>
              <dd className="text-slate-800">
                {unidad[f.key] === null || unidad[f.key] === "" ? "—" : f.key.endsWith("UF") ? fmtUF(unidad[f.key] as number) : String(unidad[f.key])}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {msg && <div className="mt-3"><Alert kind={msg.kind}>{msg.text}</Alert></div>}
    </Card>
  );
}
