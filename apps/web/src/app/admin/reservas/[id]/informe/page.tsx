"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { Alert, Btn, Spinner, api } from "@/components/ui/kit";
import { BUYER_PROFILE_LABELS, DELIVERY_TYPE_LABELS, RESERVATION_STATUS, fmtCLP, fmtDate, fmtUF } from "@/lib/catalogs";
import { PRE_RESERVA_EXTRA_FIELDS } from "@/lib/reservas-fields";
import { deliveryOf, unitLabel, type ReservaFull } from "@/components/reservas/types";

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <tr className="border-b border-slate-200">
      <th className="text-left font-medium text-slate-600 py-1.5 pr-4 w-1/2 align-top">{label}</th>
      <td className="py-1.5 text-slate-900">{value === "" || value === null || value === undefined ? "—" : value}</td>
    </tr>
  );
}

function Informe() {
  const { id } = useParams<{ id: string }>();
  const tipo = useSearchParams().get("tipo");
  const [r, setR] = useState<ReservaFull | null>(null);
  const [error, setError] = useState("");
  const [platform, setPlatform] = useState("M&V Gestión Inteligente");

  useEffect(() => {
    api<ReservaFull>(`/api/reservas/${id}`).then(setR).catch((e) => setError(e.message));
    fetch("/api/public/settings").then((x) => x.json()).then((s) => s.platformName && setPlatform(s.platformName)).catch(() => {});
  }, [id]);

  if (error) return <Alert>{error}</Alert>;
  if (!r) return <Spinner />;
  const u = r.unidad;
  const v = (u.venta ?? {}) as Record<string, unknown>;
  const s = (k: string) => (v[k] === null || v[k] === undefined ? "" : String(v[k]));
  const dt = deliveryOf(u);

  if (tipo === "devolucion") {
    const d = r.devolucion ?? {};
    return (
      <Sheet platform={platform} title="Formulario de Devolución de Reserva">
        <table className="w-full text-sm">
          <tbody>
            <Row label="Nombre cliente" value={u.client.user.name} />
            <Row label="RUT cliente" value={u.client.user.rut} />
            <Row label="Correo cliente" value={u.client.user.email} />
            <Row label="Teléfono cliente" value={u.client.phone} />
            <Row label="Banco" value={d.banco} />
            <Row label="Tipo de cuenta" value={d.tipoCuenta} />
            <Row label="Número de cuenta" value={d.numeroCuenta} />
            <Row label="Titular de la cuenta" value={d.titular} />
            <Row label="RUT titular" value={d.rutTitular} />
            <Row label="Monto reserva (CLP)" value={d.monto ?? r.montoReservaCLP} />
            <Row label="Fecha transferencia cliente → M&V" value={fmtDate(r.fechaTransfClienteMyv)} />
            <Row label="Fecha transferencia M&V → inmobiliaria" value={fmtDate(r.fechaTransfMyvInmobiliaria)} />
            <Row label="Inmobiliaria" value={u.proyecto?.inmobiliaria.name} />
            <Row label="Proyecto" value={u.proyecto?.name} />
            <Row label="Departamento" value={u.unitNumber} />
            <Row label="Estacionamiento / bodega" value={[u.parkingNumber, u.storageNumber].filter(Boolean).join(" / ")} />
            <Row label="Observaciones" value={d.observaciones} />
          </tbody>
        </table>
      </Sheet>
    );
  }

  const extra = u.venta?.extra ?? {};
  return (
    <Sheet platform={platform} title="Informe de Pre-reserva">
      <p className="text-xs text-slate-500 mb-4">
        Estado: {RESERVATION_STATUS[r.status].label} · Pre-reserva del {fmtDate(r.preReservaAt)}
        {r.createdBy ? ` por ${r.createdBy.name}` : ""}
      </p>
      <h3 className="font-semibold text-slate-800 mt-2 mb-1">Cliente</h3>
      <table className="w-full text-sm mb-4"><tbody>
        <Row label="Nombre" value={u.client.user.name} />
        <Row label="RUT" value={u.client.user.rut} />
        <Row label="Correo" value={u.client.user.email} />
        <Row label="Celular" value={u.client.phone} />
        <Row label="Perfil del comprador" value={u.client.buyerProfile ? BUYER_PROFILE_LABELS[u.client.buyerProfile as keyof typeof BUYER_PROFILE_LABELS] : ""} />
        <Row label="Ejecutivo(a) comercial" value={u.venta?.ejecutivo?.name ?? u.client.executive?.name} />
        <Row label="¿Cliente otorgado por M&V?" value={v.clienteOtorgadoMyv ? "Sí" : "No"} />
        <Row label="Campaña" value={s("campana")} />
        <Row label="Medio de llegada" value={[s("medioLlegada"), s("medioLlegadaDetalle")].filter(Boolean).join(" · ")} />
        <Row label="Tipo de venta" value={s("tipoVenta")} />
      </tbody></table>
      <h3 className="font-semibold text-slate-800 mt-2 mb-1">Unidad</h3>
      <table className="w-full text-sm mb-4"><tbody>
        <Row label="Inmobiliaria" value={u.proyecto?.inmobiliaria.name} />
        <Row label="Proyecto" value={u.proyecto?.name} />
        <Row label="Comuna" value={u.proyecto?.comuna} />
        <Row label="Departamento" value={unitLabel(u)} />
        <Row label="Tipo de entrega" value={dt ? DELIVERY_TYPE_LABELS[dt] : ""} />
        <Row label="Destino de la venta" value={s("destinoCompra")} />
        <Row label="Modelo / tipología / orientación" value={[u.modelo, u.tipologia, u.orientacion].filter(Boolean).join(" · ")} />
        <Row label="Superficie" value={u.superficieM2 ? `${u.superficieM2} m²${u.superficieTerrazaM2 ? ` + ${u.superficieTerrazaM2} m² terraza` : ""}` : ""} />
        <Row label="Precio lista" value={fmtUF(u.precioListaUF)} />
        <Row label="% descuento" value={s("descuentoPct")} />
        <Row label="% bono pie" value={s("bonoPiePct")} />
        <Row label="Estacionamiento" value={u.hasParking ? `${u.parkingNumber ?? ""} · ${fmtUF(u.precioEstacionamientoUF)}` : "No"} />
        <Row label="Bodega" value={u.hasStorage ? `${u.storageNumber ?? ""} · ${fmtUF(u.precioBodegaUF)}` : "No"} />
        <Row label="Precio total venta" value={fmtUF(v.precioTotalUF as number | null)} />
        <Row label="% pie / % crédito hipotecario" value={[s("piePct"), s("creditoPct")].filter(Boolean).join(" / ")} />
      </tbody></table>
      <h3 className="font-semibold text-slate-800 mt-2 mb-1">Reserva y forma de pago</h3>
      <table className="w-full text-sm mb-4"><tbody>
        <Row label="Monto reserva" value={fmtCLP(r.montoReservaCLP)} />
        <Row label="Fecha transferencia cliente → M&V" value={fmtDate(r.fechaTransfClienteMyv)} />
        {PRE_RESERVA_EXTRA_FIELDS.map((f) => <Row key={f.key} label={f.label} value={extra[f.key]} />)}
        <Row label="Observaciones generales" value={s("observaciones")} />
      </tbody></table>
      <h3 className="font-semibold text-slate-800 mt-2 mb-1">Requisitos de la 1.ª fase</h3>
      <ul className="text-sm list-disc pl-5">
        {u.documents.filter((d) => d.phase === 1).map((d) => (
          <li key={d.id}>{d.title} — {d.status === "PENDING" ? "pendiente" : d.status === "APPROVED" ? "aprobado" : d.status === "REJECTED" ? "observado" : "recibido"}</li>
        ))}
      </ul>
    </Sheet>
  );
}

function Sheet({ platform, title, children }: { platform: string; title: string; children: React.ReactNode }) {
  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex justify-end gap-2 mb-3 print:hidden">
        <Btn variant="secondary" onClick={() => history.back()}>Volver</Btn>
        <Btn onClick={() => window.print()}>Imprimir / guardar PDF</Btn>
      </div>
      <div className="bg-white border border-slate-200 rounded-xl p-8 print:border-0 print:p-0">
        <p className="text-xs uppercase tracking-wide text-slate-400">{platform}</p>
        <h1 className="text-lg font-semibold text-slate-900 mb-4">{title}</h1>
        {children}
      </div>
    </div>
  );
}

export default function InformePage() {
  return (
    <Suspense fallback={<Spinner />}>
      <Informe />
    </Suspense>
  );
}
