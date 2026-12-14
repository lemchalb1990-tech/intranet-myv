"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Alert, Btn, Card, Field, LinkBtn, Modal, PageHeader, Pill, Spinner, api, inputCls, toDateInput } from "@/components/ui/kit";
import PreReservaForm, { preReservaPayload, type PreReservaValues } from "@/components/reservas/PreReservaForm";
import { DocumentStatusBadge } from "@/components/ui/Badge";
import {
  BUYER_PROFILE_LABELS,
  DELIVERY_TYPE_LABELS,
  RESERVATION_CHANNEL_LABELS,
  RESERVATION_STATUS,
  fmtCLP,
  fmtDate,
  fmtUF,
} from "@/lib/catalogs";
import { usePermissions } from "@/hooks/usePermissions";
import { deliveryOf, unitLabel, type ReservaFull } from "@/components/reservas/types";

function str(v: unknown) {
  return v === null || v === undefined ? "" : String(v);
}

function toFormValues(r: ReservaFull): PreReservaValues {
  const u = r.unidad;
  const venta = (u.venta ?? {}) as Record<string, unknown>;
  return {
    clientId: u.client.id,
    buyerProfile: u.client.buyerProfile ?? "",
    unidad: {
      deliveryType: u.deliveryType ?? "",
      unitNumber: str(u.unitNumber),
      modelo: str(u.modelo),
      tipologia: str(u.tipologia),
      orientacion: str(u.orientacion),
      superficieM2: str(u.superficieM2),
      superficieTerrazaM2: str(u.superficieTerrazaM2),
      precioListaUF: str(u.precioListaUF),
      hasParking: u.hasParking,
      parkingNumber: str(u.parkingNumber),
      precioEstacionamientoUF: str(u.precioEstacionamientoUF),
      hasStorage: u.hasStorage,
      storageNumber: str(u.storageNumber),
      precioBodegaUF: str(u.precioBodegaUF),
    },
    venta: {
      tipoVenta: str(venta.tipoVenta),
      destinoCompra: str(venta.destinoCompra),
      fechaIngresoEmpresa: toDateInput(venta.fechaIngresoEmpresa as string),
      medioLlegada: str(venta.medioLlegada),
      medioLlegadaDetalle: str(venta.medioLlegadaDetalle),
      campana: str(venta.campana),
      clienteOtorgadoMyv: !!venta.clienteOtorgadoMyv,
      descuentoPct: str(venta.descuentoPct),
      bonoPiePct: str(venta.bonoPiePct),
      piePct: str(venta.piePct),
      creditoPct: str(venta.creditoPct),
      precioTotalUF: str(venta.precioTotalUF),
      observaciones: str(venta.observaciones),
    },
    extra: (u.venta?.extra ?? {}) as Record<string, string>,
    montoReservaCLP: str(r.montoReservaCLP),
    fechaTransfClienteMyv: toDateInput(r.fechaTransfClienteMyv),
    notas: str(r.notas),
  };
}

export default function ReservaDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { can } = usePermissions();
  const [r, setR] = useState<ReservaFull | null>(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [modal, setModal] = useState<"" | "editar" | "reservar" | "devolucion" | "correo">("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<ReservaFull>(`/api/reservas/${id}`).then(setR).catch((e) => setError(e.message));
  }, [id]);
  useEffect(load, [load]);

  async function act(action: string, extra: Record<string, unknown> = {}, okMsg = "") {
    setBusy(true);
    setMsg("");
    setError("");
    try {
      const updated = await api<ReservaFull>(`/api/reservas/${id}`, { method: "PATCH", json: { action, ...extra } });
      setR((prev) => (prev ? { ...prev, ...updated } : updated));
      setModal("");
      if (okMsg) setMsg(okMsg);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  if (error && !r) return <Alert>{error}</Alert>;
  if (!r) return <Spinner />;

  const u = r.unidad;
  const st = RESERVATION_STATUS[r.status];
  const dt = deliveryOf(u);
  const venta = (u.venta ?? {}) as Record<string, unknown>;
  const fase1 = u.documents.filter((d) => d.phase === 1);
  const fase2 = u.documents.filter((d) => d.phase === 2);
  const otros = u.documents.filter((d) => !d.phase);
  const confirm = can("reservations.confirm");

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <PageHeader
        back="/admin/reservas"
        title={<span className="flex items-center gap-3">{u.client.user.name} <Pill color={st.color}>{st.label}</Pill></span>}
        subtitle={`${u.proyecto?.inmobiliaria.name ?? ""} · ${u.proyecto?.name ?? u.name} · ${unitLabel(u)} · ${dt ? DELIVERY_TYPE_LABELS[dt] : "Tipo de entrega sin definir"}`}
        actions={
          <>
            <LinkBtn href={`/admin/clientes/${u.client.id}`}>Ficha del cliente</LinkBtn>
            <LinkBtn href={`/admin/reservas/${id}/informe`}>Informe de pre-reserva</LinkBtn>
            {r.devolucion && <LinkBtn href={`/admin/reservas/${id}/informe?tipo=devolucion`}>Formulario de devolución</LinkBtn>}
          </>
        }
      />

      {msg && <Alert kind="ok">{msg}</Alert>}
      {error && <Alert>{error}</Alert>}

      <Card title="Acciones">
        <div className="flex flex-wrap gap-2">
          {can("reservations.manage") && r.status === "PRE_RESERVA" && (
            <Btn variant="secondary" onClick={() => setModal("editar")}>Editar pre-reserva</Btn>
          )}
          {confirm && (r.status === "PRE_RESERVA" || r.status === "RESERVADA") && (
            <Btn variant="secondary" onClick={() => setModal("correo")}>Enviar reserva por correo a la inmobiliaria</Btn>
          )}
          {confirm && r.status === "PRE_RESERVA" && <Btn onClick={() => setModal("reservar")}>Registrar reserva en la inmobiliaria</Btn>}
          {can("reservations.manage") && (r.status === "PRE_RESERVA" || r.status === "RESERVADA") && (
            <Btn
              variant="secondary"
              disabled={busy}
              onClick={() => act("procedimiento", {}, "Procedimiento enviado al cliente y requisitos de 2.ª fase solicitados.")}
            >
              {r.procedimientoEnviadoAt ? "Reenviar procedimiento de reserva" : "Enviar procedimiento de reserva"}
            </Btn>
          )}
          {confirm && (r.status === "PRE_RESERVA" || r.status === "RESERVADA") && (
            <Btn variant="secondary" onClick={() => setModal("devolucion")}>Solicitar devolución</Btn>
          )}
          {confirm && r.status === "DEVOLUCION_SOLICITADA" && (
            <Btn disabled={busy} onClick={() => act("devuelta", {}, "Reserva marcada como devuelta.")}>Marcar como devuelta</Btn>
          )}
          {confirm && r.status !== "ANULADA" && r.status !== "DEVUELTA" && (
            <Btn variant="danger" disabled={busy} onClick={() => window.confirm("¿Anular esta reserva?") && act("anular")}>Anular</Btn>
          )}
          {confirm && (r.status === "ANULADA" || r.status === "DEVOLUCION_SOLICITADA") && (
            <Btn variant="ghost" disabled={busy} onClick={() => act("reabrir")}>Reabrir</Btn>
          )}
        </div>
        {r.procedimientoEnviadoAt && (
          <p className="text-xs text-slate-400 mt-2">Procedimiento enviado el {new Date(r.procedimientoEnviadoAt).toLocaleString("es-CL")}.</p>
        )}
      </Card>

      <div className="grid gap-5 md:grid-cols-2">
        <Card title="Reserva">
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <Item label="Pre-reserva">{fmtDate(r.preReservaAt)}{r.createdBy ? ` · ${r.createdBy.name}` : ""}</Item>
            <Item label="Monto">{fmtCLP(r.montoReservaCLP)}</Item>
            <Item label="Transferencia cliente → M&V">{fmtDate(r.fechaTransfClienteMyv)}</Item>
            <Item label="Transferencia M&V → inmobiliaria">{fmtDate(r.fechaTransfMyvInmobiliaria)}</Item>
            <Item label="Reserva en la inmobiliaria">{fmtDate(r.fechaReservaInmobiliaria)}</Item>
            <Item label="UF del día">{r.ufDiaReserva ?? "—"}</Item>
            <Item label="Vía de reserva">{r.canal ? RESERVATION_CHANNEL_LABELS[r.canal] : "—"}</Item>
            <Item label="Registrada por">{r.reservadaBy?.name ?? "—"}</Item>
          </dl>
          {r.notas && <p className="text-xs text-slate-500 mt-3 whitespace-pre-line">{r.notas}</p>}
        </Card>
        <Card title="Unidad y venta">
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <Item label="Tipología / orientación">{[u.tipologia, u.orientacion].filter(Boolean).join(" · ") || "—"}</Item>
            <Item label="Superficie">{u.superficieM2 ? `${u.superficieM2} m²` : "—"}{u.superficieTerrazaM2 ? ` + ${u.superficieTerrazaM2} m² terraza` : ""}</Item>
            <Item label="Precio lista">{fmtUF(u.precioListaUF)}</Item>
            <Item label="Estacionamiento / bodega">
              {[u.hasParking ? `E ${u.parkingNumber ?? ""}` : "", u.hasStorage ? `B ${u.storageNumber ?? ""}` : ""].filter(Boolean).join(" · ") || "—"}
            </Item>
            <Item label="Perfil del comprador">{u.client.buyerProfile ? BUYER_PROFILE_LABELS[u.client.buyerProfile as keyof typeof BUYER_PROFILE_LABELS] : "Sin definir"}</Item>
            <Item label="Asesor">{u.venta?.ejecutivo?.name ?? u.client.executive?.name ?? "—"}</Item>
            <Item label="Medio de llegada">{str(venta.medioLlegada) || "—"}{venta.medioLlegadaDetalle ? ` · ${str(venta.medioLlegadaDetalle)}` : ""}</Item>
            <Item label="Campaña">{str(venta.campana) || "—"}</Item>
          </dl>
        </Card>
      </div>

      <Card title="Requisitos solicitados">
        {[["1.ª fase (bloqueo de la unidad)", fase1], ["2.ª fase", fase2], ["Otros documentos", otros]].map(([label, docs]) =>
          (docs as ReservaFull["unidad"]["documents"]).length > 0 ? (
            <div key={label as string} className="mb-4 last:mb-0">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">{label as string}</p>
              <ul className="divide-y divide-slate-100">
                {(docs as ReservaFull["unidad"]["documents"]).map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="text-slate-700">
                      {d.title}
                      {d.fileUrl && (
                        <a href={d.fileUrl} target="_blank" rel="noopener noreferrer" className="ml-2 text-xs text-sky-700 underline">ver</a>
                      )}
                    </span>
                    <DocumentStatusBadge status={d.status} />
                  </li>
                ))}
              </ul>
            </div>
          ) : null
        )}
        {u.documents.length === 0 && <p className="text-sm text-slate-400">Sin documentos solicitados.</p>}
        <p className="text-xs text-slate-400 mt-2">La revisión de cada documento se hace desde la ficha del cliente.</p>
      </Card>

      {r.devolucion && (
        <Card title="Devolución de la reserva">
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
            <Item label="Banco">{r.devolucion.banco}</Item>
            <Item label="Tipo de cuenta">{r.devolucion.tipoCuenta ?? "—"}</Item>
            <Item label="N° de cuenta">{r.devolucion.numeroCuenta}</Item>
            <Item label="Titular">{r.devolucion.titular}</Item>
            <Item label="RUT titular">{r.devolucion.rutTitular ?? "—"}</Item>
            <Item label="Monto">{r.devolucion.monto ?? fmtCLP(r.montoReservaCLP)}</Item>
            <Item label="Devuelta el">{fmtDate(r.devolucionAt)}</Item>
          </dl>
          {r.devolucion.observaciones && <p className="text-sm text-slate-600 mt-3">{r.devolucion.observaciones}</p>}
        </Card>
      )}

      {modal === "editar" && (
        <Modal title="Editar pre-reserva" wide onClose={() => setModal("")}>
          <PreReservaForm
            initial={toFormValues(r)}
            lockClient
            lockUnit
            submitLabel="Guardar cambios"
            onSubmit={async (v) => {
              const p = preReservaPayload(v);
              const ok = await act("update", { unidad: p.unidad, venta: p.venta, buyerProfile: p.buyerProfile, montoReservaCLP: p.montoReservaCLP, fechaTransfClienteMyv: p.fechaTransfClienteMyv, notas: p.notas }, "Pre-reserva actualizada.");
              if (ok) load();
            }}
          />
        </Modal>
      )}
      {modal === "reservar" && <ReservarModal r={r} busy={busy} onClose={() => setModal("")} onSubmit={(d) => act("reservar", d, "Reserva registrada.")} />}
      {modal === "correo" && (
        <CorreoModal
          defaultTo={u.proyecto?.inmobiliaria.reservaEmail ?? ""}
          inmobiliaria={u.proyecto?.inmobiliaria.name ?? ""}
          busy={busy}
          onClose={() => setModal("")}
          onSubmit={(to) => act("correoInmobiliaria", { to }, `Reserva enviada a ${to}. El correo quedó en el historial del cliente.`)}
        />
      )}
      {modal === "devolucion" && <DevolucionModal r={r} busy={busy} onClose={() => setModal("")} onSubmit={(d) => act("devolucion", { devolucion: d }, "Devolución solicitada.")} />}
    </div>
  );
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-slate-400">{label}</dt>
      <dd className="text-slate-800">{children}</dd>
    </div>
  );
}

function ReservarModal({ r, busy, onClose, onSubmit }: {
  r: ReservaFull;
  busy: boolean;
  onClose: () => void;
  onSubmit: (d: Record<string, string>) => void;
}) {
  const [d, setD] = useState<Record<string, string>>({
    canal: "",
    fechaReservaInmobiliaria: new Date().toISOString().slice(0, 10),
    fechaTransfClienteMyv: toDateInput(r.fechaTransfClienteMyv),
    fechaTransfMyvInmobiliaria: "",
    ufDiaReserva: "",
    montoReservaCLP: r.montoReservaCLP ? String(r.montoReservaCLP) : "",
  });
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setD((s) => ({ ...s, [k]: e.target.value }));
  return (
    <Modal title="Registrar reserva en la inmobiliaria" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); onSubmit(d); }}>
        <Field label="Vía de reserva">
          <select className={inputCls} required value={d.canal} onChange={set("canal")}>
            <option value="">Elige…</option>
            {Object.entries(RESERVATION_CHANNEL_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </Field>
        <Field label="Fecha de reserva en la inmobiliaria"><input type="date" required className={inputCls} value={d.fechaReservaInmobiliaria} onChange={set("fechaReservaInmobiliaria")} /></Field>
        <Field label="Transferencia cliente → M&V"><input type="date" className={inputCls} value={d.fechaTransfClienteMyv} onChange={set("fechaTransfClienteMyv")} /></Field>
        <Field label="Transferencia M&V → inmobiliaria"><input type="date" className={inputCls} value={d.fechaTransfMyvInmobiliaria} onChange={set("fechaTransfMyvInmobiliaria")} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Monto ($)"><input className={inputCls} inputMode="numeric" value={d.montoReservaCLP} onChange={set("montoReservaCLP")} /></Field>
          <Field label="UF del día"><input className={inputCls} inputMode="decimal" value={d.ufDiaReserva} onChange={set("ufDiaReserva")} /></Field>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
          <Btn type="submit" disabled={busy}>{busy ? "Guardando..." : "Registrar reserva"}</Btn>
        </div>
      </form>
    </Modal>
  );
}

function DevolucionModal({ r, busy, onClose, onSubmit }: {
  r: ReservaFull;
  busy: boolean;
  onClose: () => void;
  onSubmit: (d: Record<string, string>) => void;
}) {
  const [d, setD] = useState<Record<string, string>>({
    banco: "",
    tipoCuenta: "",
    numeroCuenta: "",
    titular: r.unidad.client.user.name,
    rutTitular: r.unidad.client.user.rut ?? "",
    monto: r.montoReservaCLP ? String(r.montoReservaCLP) : "",
    observaciones: "",
    ...(r.devolucion ?? {}),
  });
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setD((s) => ({ ...s, [k]: e.target.value }));
  return (
    <Modal title="Formulario de devolución de reserva" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); onSubmit(d); }}>
        <Field label="Banco"><input required className={inputCls} value={d.banco} onChange={set("banco")} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Tipo de cuenta">
            <select className={inputCls} value={d.tipoCuenta} onChange={set("tipoCuenta")}>
              <option value="">—</option>
              <option>Corriente</option>
              <option>Vista / RUT</option>
              <option>Ahorro</option>
            </select>
          </Field>
          <Field label="N° de cuenta"><input required className={inputCls} value={d.numeroCuenta} onChange={set("numeroCuenta")} /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Titular"><input required className={inputCls} value={d.titular} onChange={set("titular")} /></Field>
          <Field label="RUT titular"><input className={inputCls} value={d.rutTitular} onChange={set("rutTitular")} /></Field>
        </div>
        <Field label="Monto a devolver ($)"><input className={inputCls} inputMode="numeric" value={d.monto} onChange={set("monto")} /></Field>
        <Field label="Observaciones"><textarea className={inputCls} rows={2} placeholder="Motivo, por ejemplo: desiste de la compra" value={d.observaciones} onChange={set("observaciones")} /></Field>
        <div className="flex justify-end gap-2 pt-1">
          <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
          <Btn type="submit" disabled={busy}>{busy ? "Guardando..." : "Solicitar devolución"}</Btn>
        </div>
      </form>
    </Modal>
  );
}

function CorreoModal({ defaultTo, inmobiliaria, busy, onClose, onSubmit }: {
  defaultTo: string;
  inmobiliaria: string;
  busy: boolean;
  onClose: () => void;
  onSubmit: (to: string) => void;
}) {
  const [to, setTo] = useState(defaultTo);
  return (
    <Modal title="Enviar la reserva a la inmobiliaria" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); onSubmit(to); }}>
        <p className="text-sm text-slate-600">
          Se envía la plantilla &quot;Reserva por correo a la inmobiliaria&quot; con los datos del cliente, la unidad y la transferencia.
          Puedes editar el texto en Notificaciones.
        </p>
        <Field label={`Correo de ${inmobiliaria || "la inmobiliaria"}`} hint={defaultTo ? undefined : "Se guardará en la inmobiliaria para la próxima reserva."}>
          <input type="email" required className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} placeholder="reservas@inmobiliaria.cl" />
        </Field>
        <div className="flex justify-end gap-2 pt-1">
          <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
          <Btn type="submit" disabled={busy}>{busy ? "Enviando..." : "Enviar"}</Btn>
        </div>
      </form>
    </Modal>
  );
}
