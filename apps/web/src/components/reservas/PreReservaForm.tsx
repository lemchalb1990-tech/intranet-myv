"use client";

import { useEffect, useState } from "react";
import { Alert, Btn, Card, Field, inputCls, api } from "@/components/ui/kit";
import {
  BUYER_PROFILE_LABELS,
  DELIVERY_TYPE_LABELS,
  DESTINOS_COMPRA,
  MEDIOS_LLEGADA,
  TIPOS_VENTA,
} from "@/lib/catalogs";
import { PRE_RESERVA_EXTRA_FIELDS } from "@/lib/reservas-fields";

export type Dict = Record<string, string | boolean>;

export interface PreReservaValues {
  clientId: string;
  buyerProfile: string;
  unidad: Dict;
  venta: Dict;
  extra: Record<string, string>;
  montoReservaCLP: string;
  fechaTransfClienteMyv: string;
  notas: string;
}

interface Proyecto {
  id: string;
  name: string;
  deliveryType: string | null;
  inmobiliaria: { name: string };
}

export function emptyPreReserva(clientId = ""): PreReservaValues {
  return {
    clientId,
    buyerProfile: "",
    unidad: { deliveryType: "" },
    venta: { medioLlegada: "", clienteOtorgadoMyv: false },
    extra: {},
    montoReservaCLP: "",
    fechaTransfClienteMyv: "",
    notas: "",
  };
}

export default function PreReservaForm({
  initial,
  lockClient = false,
  lockUnit = false,
  submitLabel,
  onSubmit,
}: {
  initial: PreReservaValues;
  lockClient?: boolean;
  lockUnit?: boolean;
  submitLabel: string;
  onSubmit: (v: PreReservaValues) => Promise<void>;
}) {
  const [v, setV] = useState<PreReservaValues>(initial);
  const [proyectos, setProyectos] = useState<Proyecto[]>([]);
  const [clients, setClients] = useState<{ id: string; user: { name: string; rut: string | null } }[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!lockUnit) api<Proyecto[]>("/api/proyectos").then(setProyectos).catch(() => {});
    if (!lockClient) api<typeof clients>("/api/clients").then(setClients).catch(() => {});
  }, [lockUnit, lockClient]);

  const u = (k: string) => String(v.unidad[k] ?? "");
  const setU = (k: string, val: string | boolean) => setV((s) => ({ ...s, unidad: { ...s.unidad, [k]: val } }));
  const ve = (k: string) => String(v.venta[k] ?? "");
  const setVe = (k: string, val: string | boolean) => setV((s) => ({ ...s, venta: { ...s.venta, [k]: val } }));
  const ex = (k: string) => v.extra[k] ?? "";
  const setEx = (k: string, val: string) => setV((s) => ({ ...s, extra: { ...s.extra, [k]: val } }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await onSubmit(v);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const proyecto = proyectos.find((p) => p.id === u("proyectoId"));

  return (
    <form onSubmit={submit} className="space-y-4">
      <Card title="Cliente">
        <div className="grid gap-3 sm:grid-cols-2">
          {!lockClient && (
            <Field label="Cliente">
              <select className={inputCls} required value={v.clientId} onChange={(e) => setV((s) => ({ ...s, clientId: e.target.value }))}>
                <option value="">Elige un cliente…</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>{c.user.name}{c.user.rut ? ` · ${c.user.rut}` : ""}</option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Perfil del comprador" hint="Define los requisitos de la 2.ª fase">
            <select className={inputCls} value={v.buyerProfile} onChange={(e) => setV((s) => ({ ...s, buyerProfile: e.target.value }))}>
              <option value="">Sin definir</option>
              {Object.entries(BUYER_PROFILE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Field>
        </div>
      </Card>

      <Card title="Unidad">
        <div className="grid gap-3 sm:grid-cols-3">
          {!lockUnit && (
            <Field label="Proyecto" className="sm:col-span-2">
              <select className={inputCls} required value={u("proyectoId")} onChange={(e) => setU("proyectoId", e.target.value)}>
                <option value="">Elige el proyecto…</option>
                {proyectos.map((p) => <option key={p.id} value={p.id}>{p.inmobiliaria.name} · {p.name}</option>)}
              </select>
            </Field>
          )}
          <Field label="Tipo de entrega" hint={proyecto?.deliveryType ? `Del proyecto: ${DELIVERY_TYPE_LABELS[proyecto.deliveryType as keyof typeof DELIVERY_TYPE_LABELS]}` : undefined}>
            <select className={inputCls} value={u("deliveryType")} onChange={(e) => setU("deliveryType", e.target.value)}>
              <option value="">Según el proyecto</option>
              {Object.entries(DELIVERY_TYPE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Field>
          <Field label="Departamento / unidad"><input className={inputCls} value={u("unitNumber")} onChange={(e) => setU("unitNumber", e.target.value)} /></Field>
          <Field label="Modelo"><input className={inputCls} value={u("modelo")} onChange={(e) => setU("modelo", e.target.value)} /></Field>
          <Field label="Tipología"><input className={inputCls} placeholder="2D2B" value={u("tipologia")} onChange={(e) => setU("tipologia", e.target.value)} /></Field>
          <Field label="Orientación"><input className={inputCls} value={u("orientacion")} onChange={(e) => setU("orientacion", e.target.value)} /></Field>
          <Field label="m² departamento"><input className={inputCls} inputMode="decimal" value={u("superficieM2")} onChange={(e) => setU("superficieM2", e.target.value)} /></Field>
          <Field label="m² terraza"><input className={inputCls} inputMode="decimal" value={u("superficieTerrazaM2")} onChange={(e) => setU("superficieTerrazaM2", e.target.value)} /></Field>
          <Field label="Precio lista (UF)"><input className={inputCls} inputMode="decimal" value={u("precioListaUF")} onChange={(e) => setU("precioListaUF", e.target.value)} /></Field>
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" className="accent-slate-700" checked={!!v.unidad.hasParking} onChange={(e) => setU("hasParking", e.target.checked)} />
              Estacionamiento
            </label>
            {!!v.unidad.hasParking && (
              <div className="grid grid-cols-2 gap-2">
                <input className={inputCls} placeholder="N°" value={u("parkingNumber")} onChange={(e) => setU("parkingNumber", e.target.value)} aria-label="Número de estacionamiento" />
                <input className={inputCls} placeholder="UF" inputMode="decimal" value={u("precioEstacionamientoUF")} onChange={(e) => setU("precioEstacionamientoUF", e.target.value)} aria-label="Precio estacionamiento UF" />
              </div>
            )}
          </div>
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" className="accent-slate-700" checked={!!v.unidad.hasStorage} onChange={(e) => setU("hasStorage", e.target.checked)} />
              Bodega
            </label>
            {!!v.unidad.hasStorage && (
              <div className="grid grid-cols-2 gap-2">
                <input className={inputCls} placeholder="N°" value={u("storageNumber")} onChange={(e) => setU("storageNumber", e.target.value)} aria-label="Número de bodega" />
                <input className={inputCls} placeholder="UF" inputMode="decimal" value={u("precioBodegaUF")} onChange={(e) => setU("precioBodegaUF", e.target.value)} aria-label="Precio bodega UF" />
              </div>
            )}
          </div>
        </div>
      </Card>

      <Card title="Venta y origen del cliente">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Tipo de venta">
            <select className={inputCls} value={ve("tipoVenta")} onChange={(e) => setVe("tipoVenta", e.target.value)}>
              <option value="">—</option>
              {TIPOS_VENTA.map((t) => <option key={t}>{t}</option>)}
            </select>
          </Field>
          <Field label="Destino de la compra">
            <select className={inputCls} value={ve("destinoCompra")} onChange={(e) => setVe("destinoCompra", e.target.value)}>
              <option value="">—</option>
              {DESTINOS_COMPRA.map((t) => <option key={t}>{t}</option>)}
            </select>
          </Field>
          <Field label="Fecha en que ingresó a la empresa">
            <input type="date" className={inputCls} value={ve("fechaIngresoEmpresa")} onChange={(e) => setVe("fechaIngresoEmpresa", e.target.value)} />
          </Field>
          <Field label="Medio de llegada">
            <select className={inputCls} value={ve("medioLlegada")} onChange={(e) => setVe("medioLlegada", e.target.value)}>
              <option value="">—</option>
              {MEDIOS_LLEGADA.map((t) => <option key={t}>{t}</option>)}
            </select>
          </Field>
          <Field label="Detalle del medio de llegada" hint="Quién lo refirió, red social, etc.">
            <input className={inputCls} value={ve("medioLlegadaDetalle")} onChange={(e) => setVe("medioLlegadaDetalle", e.target.value)} />
          </Field>
          <Field label="Campaña">
            <input className={inputCls} value={ve("campana")} onChange={(e) => setVe("campana", e.target.value)} />
          </Field>
          <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-3">
            <input type="checkbox" className="accent-slate-700" checked={!!v.venta.clienteOtorgadoMyv} onChange={(e) => setVe("clienteOtorgadoMyv", e.target.checked)} />
            Cliente otorgado por M&amp;V
          </label>
          <Field label="% descuento"><input className={inputCls} inputMode="decimal" value={ve("descuentoPct")} onChange={(e) => setVe("descuentoPct", e.target.value)} /></Field>
          <Field label="% bono pie"><input className={inputCls} inputMode="decimal" value={ve("bonoPiePct")} onChange={(e) => setVe("bonoPiePct", e.target.value)} /></Field>
          <Field label="% pie"><input className={inputCls} inputMode="decimal" value={ve("piePct")} onChange={(e) => setVe("piePct", e.target.value)} /></Field>
          <Field label="% crédito hipotecario"><input className={inputCls} inputMode="decimal" value={ve("creditoPct")} onChange={(e) => setVe("creditoPct", e.target.value)} /></Field>
          <Field label="Precio total venta (UF)"><input className={inputCls} inputMode="decimal" value={ve("precioTotalUF")} onChange={(e) => setVe("precioTotalUF", e.target.value)} /></Field>
        </div>
      </Card>

      <Card title="Reserva">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Monto de la reserva ($)">
            <input className={inputCls} inputMode="numeric" value={v.montoReservaCLP} onChange={(e) => setV((s) => ({ ...s, montoReservaCLP: e.target.value }))} />
          </Field>
          <Field label="Fecha transferencia cliente → M&V">
            <input type="date" className={inputCls} value={v.fechaTransfClienteMyv} onChange={(e) => setV((s) => ({ ...s, fechaTransfClienteMyv: e.target.value }))} />
          </Field>
        </div>
      </Card>

      <Card title="Forma de pago y perfil (formato pre-reserva)">
        <div className="grid gap-3 sm:grid-cols-3">
          {PRE_RESERVA_EXTRA_FIELDS.map((f) => (
            <Field key={f.key} label={f.label} className={f.key === "informacionRelevante" || f.key === "compraConAprobacionMenor" ? "sm:col-span-3" : ""}>
              <input
                className={inputCls}
                type={f.type === "date" ? "date" : "text"}
                inputMode={f.type === "number" ? "decimal" : undefined}
                value={ex(f.key)}
                onChange={(e) => setEx(f.key, e.target.value)}
              />
            </Field>
          ))}
          <Field label="Observaciones generales" className="sm:col-span-3">
            <textarea className={inputCls} rows={3} value={ve("observaciones")} onChange={(e) => setVe("observaciones", e.target.value)} />
          </Field>
        </div>
      </Card>

      {error && <Alert>{error}</Alert>}
      <div className="flex justify-end">
        <Btn type="submit" disabled={saving}>{saving ? "Guardando..." : submitLabel}</Btn>
      </div>
    </form>
  );
}

/** Cuerpo para la API de reservas a partir de los valores del formulario. */
export function preReservaPayload(v: PreReservaValues) {
  return {
    clientId: v.clientId,
    buyerProfile: v.buyerProfile || null,
    unidad: v.unidad,
    venta: { ...v.venta, extra: v.extra },
    montoReservaCLP: v.montoReservaCLP,
    fechaTransfClienteMyv: v.fechaTransfClienteMyv,
    notas: v.notas,
  };
}
