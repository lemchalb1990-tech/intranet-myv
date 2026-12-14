"use client";

import { useEffect, useState } from "react";
import { Alert, Btn, Card, Field, PageHeader, Spinner, api, inputCls } from "@/components/ui/kit";
import { fmtCLP, fmtUF } from "@/lib/catalogs";
import { porPrecio, porRenta, type CalculatorParams } from "@/lib/calculator";

interface Init {
  params: CalculatorParams;
  uf: { valor: number; fecha: string } | null;
  canEditParams: boolean;
}
interface ClienteResumen {
  ingresoTotal: number;
  ingresoTitular: number;
  ingresoCodeudor: number;
  cargaMensual: number;
  bancos: string[];
  actualizado: string;
}

/** "3.840.000" o "3840000" → 3840000 */
function pesos(s: string): number {
  const n = Number(s.replace(/[^\d]/g, ""));
  return Number.isFinite(n) ? n : 0;
}
/** "4,5" → 4.5 */
function dec(s: string): number {
  const n = Number(s.replace(/\./g, "").replace(",", ".").trim() || "0");
  return Number.isFinite(n) ? n : 0;
}
/** número → texto con coma decimal para los inputs */
function txt(n: number, digits = 2): string {
  return String(Math.round(n * 10 ** digits) / 10 ** digits).replace(".", ",");
}
const pct = (v: number | null) => (v === null ? "—" : `${(v * 100).toLocaleString("es-CL", { maximumFractionDigits: 1 })}%`);

export default function EvaluadorPage() {
  const [init, setInit] = useState<Init | null>(null);
  const [error, setError] = useState("");
  const [modo, setModo] = useState<"precio" | "renta">("precio");
  const [p, setP] = useState<Record<keyof CalculatorParams, string>>({ tasaAnual: "", plazoAnios: "", financiamiento: "", capacidad: "", segurosUF: "" });
  const [uf, setUf] = useState("");
  const [f, setF] = useState({ precioUF: "", bonoPie: "0", upfront: "0", cuotasPie: "0", renta: "", deudas: "" });
  const [clients, setClients] = useState<{ id: string; user: { name: string; rut: string | null } }[]>([]);
  const [clientId, setClientId] = useState("");
  const [cliente, setCliente] = useState<ClienteResumen | null | undefined>(undefined);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    api<Init>("/api/evaluador")
      .then((d) => {
        setInit(d);
        setP({
          tasaAnual: txt(d.params.tasaAnual * 100),
          plazoAnios: String(d.params.plazoAnios),
          financiamiento: txt(d.params.financiamiento * 100),
          capacidad: txt(d.params.capacidad * 100),
          segurosUF: txt(d.params.segurosUF),
        });
        if (d.uf) setUf(txt(d.uf.valor));
      })
      .catch((e) => setError(e.message));
    api<typeof clients>("/api/clients").then(setClients).catch(() => {});
  }, []);

  const params: CalculatorParams = {
    tasaAnual: dec(p.tasaAnual) / 100,
    plazoAnios: dec(p.plazoAnios),
    financiamiento: dec(p.financiamiento) / 100,
    capacidad: dec(p.capacidad) / 100,
    segurosUF: dec(p.segurosUF),
  };
  const ufValor = dec(uf);
  const renta = pesos(f.renta);
  const deudas = pesos(f.deudas);

  const rPrecio = porPrecio(params, {
    precioUF: dec(f.precioUF),
    bonoPie: dec(f.bonoPie) / 100,
    upfront: dec(f.upfront) / 100,
    cuotasPie: Math.max(0, Math.round(dec(f.cuotasPie))),
    rentaCliente: renta,
    deudasMensuales: deudas,
    uf: ufValor,
  });
  const rRenta = porRenta(params, { rentaCliente: renta, deudasMensuales: deudas, uf: ufValor });

  async function loadCliente(id: string) {
    setClientId(id);
    setCliente(undefined);
    if (!id) return;
    try {
      const r = await api<{ cliente: ClienteResumen | null }>(`/api/evaluador?clientId=${id}`);
      setCliente(r.cliente);
      if (r.cliente) {
        setF((s) => ({
          ...s,
          renta: r.cliente!.ingresoTotal ? r.cliente!.ingresoTotal.toLocaleString("es-CL") : s.renta,
          deudas: r.cliente!.cargaMensual ? r.cliente!.cargaMensual.toLocaleString("es-CL") : s.deudas,
        }));
      }
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function saveDefaults() {
    setMsg("");
    try {
      await api("/api/evaluador", { method: "PUT", json: params });
      setMsg("Parámetros guardados como valores por defecto para todo el equipo.");
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (error && !init) return <Alert>{error}</Alert>;
  if (!init) return <Spinner />;

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  const setPar = (k: keyof CalculatorParams) => (e: React.ChangeEvent<HTMLInputElement>) => setP((s) => ({ ...s, [k]: e.target.value }));
  const sinUF = !(ufValor > 0);
  const clienteSel = clients.find((c) => c.id === clientId);

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <PageHeader
        title="Evaluador de crédito hipotecario"
        subtitle="Precio de la propiedad y renta que se necesita, o cuánto puede comprar el cliente con su renta. Es una referencia: cada entidad aplica su propia política (pre-análisis por entidad en la fase 2)."
        actions={<Btn variant="secondary" onClick={() => window.print()}>Imprimir / guardar PDF</Btn>}
      />
      {error && <Alert>{error}</Alert>}
      {msg && <Alert kind="ok">{msg}</Alert>}

      <div className="grid gap-5 lg:grid-cols-[22rem_1fr]">
        <div className="space-y-5">
          <Card title="Cliente (opcional)">
            <Field label="Traer la renta y las deudas del Estado de Situación">
              <select className={inputCls} value={clientId} onChange={(e) => loadCliente(e.target.value)}>
                <option value="">Sin cliente</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.user.name}</option>)}
              </select>
            </Field>
            {clientId && cliente === null && <p className="text-xs text-amber-600 mt-2">Este cliente aún no tiene Estado de Situación.</p>}
            {cliente && (
              <div className="text-xs text-slate-500 mt-2 space-y-0.5">
                <p>Titular {fmtCLP(cliente.ingresoTitular)}{cliente.ingresoCodeudor ? ` · codeudor ${fmtCLP(cliente.ingresoCodeudor)}` : ""}</p>
                <p>Deudas y dividendos actuales {fmtCLP(cliente.cargaMensual)}</p>
                {cliente.bancos.length > 0 && <p>Cuentas en: {cliente.bancos.join(", ")}</p>}
              </div>
            )}
          </Card>

          <Card title="Parámetros">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Tasa anual (%)"><input className={inputCls} inputMode="decimal" value={p.tasaAnual} onChange={setPar("tasaAnual")} /></Field>
              <Field label="Plazo (años)"><input className={inputCls} inputMode="numeric" value={p.plazoAnios} onChange={setPar("plazoAnios")} /></Field>
              <Field label="Financiamiento (%)"><input className={inputCls} inputMode="decimal" value={p.financiamiento} onChange={setPar("financiamiento")} /></Field>
              <Field label="Capacidad de pago (%)" hint="Parte de la renta para el dividendo"><input className={inputCls} inputMode="decimal" value={p.capacidad} onChange={setPar("capacidad")} /></Field>
              <Field label="Seguros (UF/mes)"><input className={inputCls} inputMode="decimal" value={p.segurosUF} onChange={setPar("segurosUF")} /></Field>
              <Field label="UF del día ($)" hint={init.uf ? `mindicador.cl, ${new Date(init.uf.fecha).toLocaleDateString("es-CL")}` : "No se pudo obtener: ingrésala"}>
                <input className={inputCls} inputMode="decimal" value={uf} onChange={(e) => setUf(e.target.value)} />
              </Field>
            </div>
            {init.canEditParams && (
              <div className="mt-3"><Btn variant="ghost" onClick={saveDefaults}>Guardar como valores por defecto</Btn></div>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          <div className="flex gap-1 bg-slate-100 rounded-lg p-1 w-fit text-sm print:hidden">
            {([["precio", "Por precio de la propiedad"], ["renta", "Por renta del cliente"]] as const).map(([k, l]) => (
              <button key={k} onClick={() => setModo(k)} className={`px-3 py-1.5 rounded-md ${modo === k ? "bg-white shadow-sm text-slate-800 font-medium" : "text-slate-500"}`}>{l}</button>
            ))}
          </div>
          {clienteSel && <p className="hidden print:block text-sm">Cliente: {clienteSel.user.name}</p>}

          <Card title={modo === "precio" ? "Precio de la propiedad y renta que se necesita" : "Renta del cliente y cuánto puede financiar"}>
            <div className="grid gap-3 sm:grid-cols-3">
              {modo === "precio" && (
                <>
                  <Field label="Precio de la propiedad (UF)"><input className={inputCls} inputMode="decimal" value={f.precioUF} onChange={set("precioUF")} placeholder="4.150" /></Field>
                  <Field label="Bono pie (%)"><input className={inputCls} inputMode="decimal" value={f.bonoPie} onChange={set("bonoPie")} /></Field>
                  <Field label="Upfront al promesar (%)"><input className={inputCls} inputMode="decimal" value={f.upfront} onChange={set("upfront")} /></Field>
                  <Field label="Cuotas del pie" hint="0 = al contado"><input className={inputCls} inputMode="numeric" value={f.cuotasPie} onChange={set("cuotasPie")} /></Field>
                </>
              )}
              <Field label="Renta líquida mensual ($)" hint={modo === "precio" ? "Opcional: para ver si alcanza" : "Titular + codeudor"}>
                <input className={inputCls} inputMode="numeric" value={f.renta} onChange={set("renta")} placeholder="3.840.000" />
              </Field>
              <Field label="Deudas mensuales ($)" hint="Créditos y dividendos actuales">
                <input className={inputCls} inputMode="numeric" value={f.deudas} onChange={set("deudas")} />
              </Field>
            </div>
          </Card>

          {sinUF ? (
            <Alert kind="info">Ingresa el valor de la UF del día para calcular.</Alert>
          ) : modo === "precio" ? (
            dec(f.precioUF) > 0 && (
              <Card title="Resultado">
                <div className="grid gap-4 sm:grid-cols-3">
                  <Big label="Crédito hipotecario" value={fmtUF(rPrecio.creditoUF)} sub={fmtCLP(rPrecio.creditoUF * ufValor)} />
                  <Big label="Dividendo mensual" value={fmtCLP(rPrecio.dividendo)} sub={`${fmtUF(rPrecio.dividendoUF)} con seguros`} />
                  <Big label="Renta mínima" value={fmtCLP(rPrecio.rentaMinima)} sub={`capacidad ${pct(params.capacidad)}`} />
                </div>
                <dl className="grid gap-3 sm:grid-cols-3 text-sm mt-5 pt-4 border-t border-slate-100">
                  <Item label={`Pie que paga el cliente (${pct(rPrecio.piePct)})`}>{fmtUF(rPrecio.pieUF)} · {fmtCLP(rPrecio.pie)}</Item>
                  {rPrecio.bonoPieUF > 0 && <Item label="Bono pie">{fmtUF(rPrecio.bonoPieUF)}</Item>}
                  {rPrecio.upfrontUF > 0 && <Item label="Upfront al promesar">{fmtUF(rPrecio.upfrontUF)} · {fmtCLP(rPrecio.upfrontUF * ufValor)}</Item>}
                  {rPrecio.cuotaPieUF > 0 && <Item label={`Cuota del pie (${f.cuotasPie} cuotas)`}>{fmtUF(rPrecio.cuotaPieUF)} · {fmtCLP(rPrecio.cuotaPie)}</Item>}
                  {renta > 0 && (
                    <>
                      <Item label="Dividendo / renta">{pct(rPrecio.carga)}</Item>
                      <Item label="Dividendo + deudas / renta">{pct(rPrecio.cargaTotal)}</Item>
                    </>
                  )}
                </dl>
                {rPrecio.cumple !== null && (
                  <div className="mt-4">
                    {rPrecio.cumple ? (
                      <Alert kind="ok">La renta alcanza para este precio con los parámetros usados.</Alert>
                    ) : (
                      <Alert>Faltan {fmtCLP(rPrecio.faltaRenta)} de renta (o sumar un codeudor, más pie o más plazo).</Alert>
                    )}
                  </div>
                )}
              </Card>
            )
          ) : (
            renta > 0 && (
              <Card title="Resultado">
                <div className="grid gap-4 sm:grid-cols-3">
                  <Big label="Dividendo máximo" value={fmtCLP(rRenta.dividendoMax)} sub={fmtUF(rRenta.dividendoMaxUF)} />
                  <Big label="Crédito máximo" value={fmtUF(rRenta.creditoMaxUF)} sub={fmtCLP(rRenta.creditoMax)} />
                  <Big label="Precio máximo de la propiedad" value={fmtUF(rRenta.precioMaxUF)} sub={`pie ${fmtUF(rRenta.pieUF)} (${pct(1 - params.financiamiento)})`} />
                </div>
                {deudas > 0 && <p className="text-xs text-slate-500 mt-3">Se descuentan las deudas mensuales de la capacidad de pago.</p>}
              </Card>
            )
          )}
          <p className="text-xs text-slate-400">
            Dividendo = crédito × i / (1 − (1 + i)<sup>−n</sup>) + seguros, con i = (1 + tasa)<sup>1/12</sup> − 1 y n = plazo × 12, igual que la planilla &quot;UF que pueden aprobar&quot; de M&amp;V.
          </p>
        </div>
      </div>
    </div>
  );
}

function Big({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div>
      <p className="text-xs text-slate-500">{label}</p>
      <p className="text-2xl font-semibold text-slate-800 tabular-nums">{value}</p>
      {sub && <p className="text-xs text-slate-400 tabular-nums">{sub}</p>}
    </div>
  );
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-slate-400">{label}</dt>
      <dd className="text-slate-800 tabular-nums">{children}</dd>
    </div>
  );
}
