"use client";

import { useEffect, useState } from "react";
import { Alert, Btn, Card, Field, PageHeader, Spinner, api, inputCls } from "@/components/ui/kit";
import { fmtCLP, fmtUF } from "@/lib/catalogs";
import {
  evaluar,
  porRenta,
  type Antiguedad,
  type CalculatorParams,
  type Dicom,
  type Persona,
  type TipoTrabajador,
} from "@/lib/calculator";

interface Init {
  params: CalculatorParams;
  uf: { valor: number; fecha: string } | null;
  canEditParams: boolean;
}
type PerfilCliente = Omit<Persona, "dicom"> & { nombre: string };
interface ClienteResumen {
  titular: PerfilCliente;
  codeudor: PerfilCliente | null;
  bancos: string[];
  actualizado: string;
}

/** Persona en el formulario: montos como texto para aceptar "2.500.000". */
interface PersonaForm {
  renta: string;
  edad: string;
  consumo: string;
  hipotecarios: string;
  tipo: TipoTrabajador;
  profesional: boolean;
  antLaboral: Antiguedad;
  antBancaria: Antiguedad;
  dicom: Dicom;
}
const PERSONA_FORM_VACIA: PersonaForm = {
  renta: "", edad: "", consumo: "", hipotecarios: "",
  tipo: "Dependiente", profesional: true, antLaboral: "", antBancaria: "", dicom: "Sin morosidades",
};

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
const miles = (n: number) => (n ? Math.round(n).toLocaleString("es-CL") : "");
const pct = (v: number | null, d = 1) => (v === null ? "—" : `${(v * 100).toLocaleString("es-CL", { maximumFractionDigits: d })} %`);

function toPersona(f: PersonaForm): Persona {
  return {
    renta: pesos(f.renta),
    edad: Math.round(dec(f.edad)),
    consumo: pesos(f.consumo),
    hipotecarios: pesos(f.hipotecarios),
    tipo: f.tipo,
    profesional: f.profesional,
    antLaboral: f.antLaboral,
    antBancaria: f.antBancaria,
    dicom: f.dicom,
  };
}
function fromPerfil(p: PerfilCliente, prev: PersonaForm): PersonaForm {
  return {
    ...prev,
    renta: miles(p.renta) || prev.renta,
    edad: p.edad ? String(p.edad) : prev.edad,
    consumo: miles(p.consumo),
    hipotecarios: miles(p.hipotecarios),
    tipo: p.tipo,
    profesional: p.profesional,
    antLaboral: p.antLaboral || prev.antLaboral,
    antBancaria: p.antBancaria || prev.antBancaria,
  };
}

export default function EvaluadorPage() {
  const [init, setInit] = useState<Init | null>(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [modo, setModo] = useState<"precio" | "renta">("precio");
  const [par, setPar] = useState({ tasaAnual: "", plazoAnios: "", financiamiento: "", segurosUF: "", topes: "", topeGlobal: "", edadLimite: "" });
  const [uf, setUf] = useState("");
  const [nombre, setNombre] = useState("");
  const [tit, setTit] = useState<PersonaForm>(PERSONA_FORM_VACIA);
  const [conComp, setConComp] = useState(false);
  const [comp, setComp] = useState<PersonaForm>(PERSONA_FORM_VACIA);
  const [compDatos, setCompDatos] = useState({ nombre: "", vinculo: "" });
  const [op, setOp] = useState({
    precioUF: "", bonoPie: "0", upfront: "0", cuotasPie: "0", cuotonUF: "0", cuotonMomento: "Al inicio" as "Al inicio" | "Al final",
    destino: "Vivir" as "Vivir" | "Invertir", arriendo: "", ahorro: "",
  });
  const [notas, setNotas] = useState("");
  const [clients, setClients] = useState<{ id: string; user: { name: string } }[]>([]);
  const [clientId, setClientId] = useState("");
  const [cliente, setCliente] = useState<ClienteResumen | null | undefined>(undefined);

  useEffect(() => {
    api<Init>("/api/evaluador")
      .then((d) => {
        setInit(d);
        setPar({
          tasaAnual: txt(d.params.tasaAnual * 100),
          plazoAnios: String(d.params.plazoAnios),
          financiamiento: txt(d.params.financiamiento * 100),
          segurosUF: txt(d.params.segurosUF),
          topes: d.params.topes.map((t) => txt(t * 100, 1)).join("; "),
          topeGlobal: txt(d.params.topeGlobal * 100),
          edadLimite: String(d.params.edadLimite),
        });
        if (d.uf) setUf(txt(d.uf.valor));
      })
      .catch((e) => setError(e.message));
    api<typeof clients>("/api/clients").then(setClients).catch(() => {});
  }, []);

  const params: CalculatorParams = {
    tasaAnual: dec(par.tasaAnual) / 100,
    plazoAnios: dec(par.plazoAnios),
    financiamiento: dec(par.financiamiento) / 100,
    segurosUF: dec(par.segurosUF),
    topes: par.topes.split(/[;\s]+/).map((t) => dec(t) / 100).filter((t) => t > 0 && t <= 1).sort((a, b) => a - b),
    topeGlobal: dec(par.topeGlobal) / 100,
    edadLimite: dec(par.edadLimite),
  };
  const ufValor = dec(uf);
  const titular = toPersona(tit);
  const complemento = conComp ? toPersona(comp) : null;

  const r = evaluar(params, {
    precioUF: dec(op.precioUF),
    uf: ufValor,
    titular,
    complemento,
    destino: op.destino,
    arriendo: pesos(op.arriendo),
    ahorro: pesos(op.ahorro),
    bonoPie: dec(op.bonoPie) / 100,
    upfront: dec(op.upfront) / 100,
    cuotasPie: dec(op.cuotasPie),
    cuotonUF: dec(op.cuotonUF),
    cuotonMomento: op.cuotonMomento,
  });
  const compVale = complemento && complemento.dicom !== "Morosidades vigentes" ? complemento : null;
  const inversa = porRenta(params, {
    renta: titular.renta + (compVale?.renta ?? 0),
    consumo: titular.consumo + (compVale?.consumo ?? 0),
    hipotecarios: titular.hipotecarios + (compVale?.hipotecarios ?? 0),
    uf: ufValor,
  });

  async function loadCliente(id: string) {
    setClientId(id);
    setCliente(undefined);
    if (!id) return;
    const c = clients.find((x) => x.id === id);
    if (c) setNombre(c.user.name);
    try {
      const res = await api<{ cliente: ClienteResumen | null }>(`/api/evaluador?clientId=${id}`);
      setCliente(res.cliente);
      if (res.cliente) {
        setTit((s) => fromPerfil(res.cliente!.titular, s));
        if (res.cliente.codeudor) {
          setConComp(true);
          setComp((s) => fromPerfil(res.cliente!.codeudor!, s));
          setCompDatos((s) => ({ ...s, nombre: res.cliente!.codeudor!.nombre, vinculo: s.vinculo || "Codeudor" }));
        }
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

  const setO = (k: keyof typeof op) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setOp((s) => ({ ...s, [k]: e.target.value }));
  const setP = (k: keyof typeof par) => (e: React.ChangeEvent<HTMLInputElement>) => setPar((s) => ({ ...s, [k]: e.target.value }));
  const sinUF = !(ufValor > 0);
  const precioOk = dec(op.precioUF) > 0;
  const hoy = new Date().toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <div className="print:hidden space-y-5">
        <PageHeader
          title="Evaluador de crédito hipotecario"
          subtitle="Dividendo, renta exigida en cada tope de carga (25, 30 y 33 %), endeudamiento global, pie y alertas del perfil. Es una referencia: cada entidad aplica su propia política."
          actions={<Btn variant="secondary" onClick={() => window.print()} disabled={sinUF}>Imprimir / guardar reporte PDF</Btn>}
        />
        {error && <Alert>{error}</Alert>}
        {msg && <Alert kind="ok">{msg}</Alert>}

        <div className="grid gap-5 lg:grid-cols-[24rem_1fr] items-start">
          {/* ── Datos ───────────────────────────────────────────── */}
          <div className="space-y-5">
            <Card title="Cliente">
              <div className="space-y-3">
                <Field label="Traer los datos del Estado de Situación (opcional)">
                  <select className={inputCls} value={clientId} onChange={(e) => loadCliente(e.target.value)}>
                    <option value="">Sin cliente</option>
                    {clients.map((c) => <option key={c.id} value={c.id}>{c.user.name}</option>)}
                  </select>
                </Field>
                {clientId && cliente === null && <p className="text-xs text-amber-600">Este cliente aún no tiene Estado de Situación.</p>}
                {cliente && (
                  <p className="text-xs text-slate-500">
                    Datos cargados del Estado de Situación{cliente.bancos.length ? ` · cuentas en ${cliente.bancos.join(", ")}` : ""}. DICOM se indica a mano.
                  </p>
                )}
                <Field label="Nombre para el reporte"><input className={inputCls} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Juan Pérez" /></Field>
              </div>
              <PersonaFields value={tit} onChange={setTit} />
            </Card>

            <Card title="Complemento de rentas">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" className="accent-slate-700" checked={conComp} onChange={(e) => setConComp(e.target.checked)} />
                Aplica complemento (cónyuge, codeudor u otro)
              </label>
              {conComp && (
                <>
                  <div className="grid grid-cols-2 gap-3 mt-3">
                    <Field label="Vínculo"><input className={inputCls} value={compDatos.vinculo} onChange={(e) => setCompDatos((s) => ({ ...s, vinculo: e.target.value }))} placeholder="Cónyuge, hijo…" /></Field>
                    <Field label="Nombre"><input className={inputCls} value={compDatos.nombre} onChange={(e) => setCompDatos((s) => ({ ...s, nombre: e.target.value }))} /></Field>
                  </div>
                  <PersonaFields value={comp} onChange={setComp} />
                </>
              )}
            </Card>

            <Card title="Operación">
              <div className="grid grid-cols-2 gap-3">
                {modo === "precio" && (
                  <Field label="Valor de la propiedad (UF)" className="col-span-2"><input className={inputCls} inputMode="decimal" value={op.precioUF} onChange={setO("precioUF")} placeholder="3.000" /></Field>
                )}
                <Field label="Financiamiento (%)"><input className={inputCls} inputMode="decimal" value={par.financiamiento} onChange={setP("financiamiento")} /></Field>
                <Field label="Tasa anual (%)"><input className={inputCls} inputMode="decimal" value={par.tasaAnual} onChange={setP("tasaAnual")} /></Field>
                <Field label="Plazo (años)"><input className={inputCls} inputMode="numeric" value={par.plazoAnios} onChange={setP("plazoAnios")} /></Field>
                <Field label="UF del día ($)" hint={init.uf ? `mindicador.cl, ${new Date(init.uf.fecha).toLocaleDateString("es-CL")}` : "Ingrésala a mano"}>
                  <input className={inputCls} inputMode="decimal" value={uf} onChange={(e) => setUf(e.target.value)} />
                </Field>
                <Field label="Destino">
                  <select className={inputCls} value={op.destino} onChange={setO("destino")}>
                    <option>Vivir</option>
                    <option>Invertir</option>
                  </select>
                </Field>
                {op.destino === "Invertir" && (
                  <Field label="Arriendo estimado ($/mes)"><input className={inputCls} inputMode="numeric" value={op.arriendo} onChange={setO("arriendo")} /></Field>
                )}
              </div>
            </Card>

            {modo === "precio" && (
              <Card title="Pie y ahorro">
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Ahorro para el pie ($)" className="col-span-2"><input className={inputCls} inputMode="numeric" value={op.ahorro} onChange={setO("ahorro")} /></Field>
                  <Field label="Bono pie (%)"><input className={inputCls} inputMode="decimal" value={op.bonoPie} onChange={setO("bonoPie")} /></Field>
                  <Field label="Cuotas del pie" hint="0 = todo al contado"><input className={inputCls} inputMode="numeric" value={op.cuotasPie} onChange={setO("cuotasPie")} /></Field>
                  {dec(op.cuotasPie) > 0 && (
                    <>
                      <Field label="Al contado / upfront (%)" hint="El resto del pie va en cuotas"><input className={inputCls} inputMode="decimal" value={op.upfront} onChange={setO("upfront")} /></Field>
                      <Field label="Cuotón (UF)"><input className={inputCls} inputMode="decimal" value={op.cuotonUF} onChange={setO("cuotonUF")} /></Field>
                      {dec(op.cuotonUF) > 0 && (
                        <Field label="Momento del cuotón">
                          <select className={inputCls} value={op.cuotonMomento} onChange={setO("cuotonMomento")}>
                            <option>Al inicio</option>
                            <option>Al final</option>
                          </select>
                        </Field>
                      )}
                    </>
                  )}
                </div>
              </Card>
            )}

            <Card title="Parámetros de evaluación">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Topes de carga (%)" hint="Separados por ;" className="col-span-2"><input className={inputCls} value={par.topes} onChange={setP("topes")} /></Field>
                <Field label="Endeudamiento global máx. (%)"><input className={inputCls} inputMode="decimal" value={par.topeGlobal} onChange={setP("topeGlobal")} /></Field>
                <Field label="Edad límite al término"><input className={inputCls} inputMode="numeric" value={par.edadLimite} onChange={setP("edadLimite")} /></Field>
                <Field label="Seguros (UF/mes)"><input className={inputCls} inputMode="decimal" value={par.segurosUF} onChange={setP("segurosUF")} /></Field>
              </div>
              {init.canEditParams && <div className="mt-3"><Btn variant="ghost" onClick={saveDefaults}>Guardar como valores por defecto</Btn></div>}
            </Card>

            <Card title="Notas de la reunión">
              <textarea className={inputCls} rows={4} value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Acuerdos, observaciones, próximos pasos…" />
            </Card>
          </div>

          {/* ── Resultados ──────────────────────────────────────── */}
          <div className="space-y-5">
            <div className="flex gap-1 bg-slate-100 rounded-lg p-1 w-fit text-sm">
              {([["precio", "Por valor de la propiedad"], ["renta", "Cuánto puede comprar con su renta"]] as const).map(([k, l]) => (
                <button key={k} onClick={() => setModo(k)} className={`px-3 py-1.5 rounded-md ${modo === k ? "bg-white shadow-sm text-slate-800 font-medium" : "text-slate-500"}`}>{l}</button>
              ))}
            </div>

            {sinUF ? (
              <Alert kind="info">Ingresa el valor de la UF del día para calcular.</Alert>
            ) : modo === "renta" ? (
              r.rentaTotal > 0 ? (
                <Card title="Precio máximo según la renta">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs text-slate-500 border-b border-slate-100">
                        <th className="py-2">Tope</th><th className="py-2">Dividendo máximo</th><th className="py-2">Crédito máximo</th><th className="py-2">Precio máximo</th><th className="py-2">Pie</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {inversa.map((x) => (
                        <tr key={x.tope}>
                          <td className="py-2">{pct(x.tope)} <span className="text-xs text-slate-400">{x.label}</span>{x.limitaConsumo && <span className="block text-xs text-amber-600">Manda el endeudamiento global</span>}</td>
                          <td className="py-2 tabular-nums">{fmtCLP(x.dividendoMax)}</td>
                          <td className="py-2 tabular-nums">{fmtUF(x.creditoMaxUF)}</td>
                          <td className="py-2 tabular-nums font-semibold">{fmtUF(x.precioMaxUF)}</td>
                          <td className="py-2 tabular-nums">{fmtUF(x.pieUF)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="text-xs text-slate-400 mt-3">Renta considerada {fmtCLP(r.rentaTotal)}{r.consumoTotal || r.hipTotal ? `, descontando dividendos vigentes (${fmtCLP(r.hipTotal)}) y consumo (${fmtCLP(r.consumoTotal)})` : ""}.</p>
                </Card>
              ) : (
                <Alert kind="info">Ingresa la renta del cliente.</Alert>
              )
            ) : !precioOk ? (
              <Alert kind="info">Ingresa el valor de la propiedad.</Alert>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Kpi label="Monto del crédito" value={fmtUF(r.creditoUF)} sub={fmtCLP(r.creditoUF * ufValor)} />
                  <Kpi label="Dividendo" value={fmtUF(r.dividendoUF)} sub={`incluye ${txt(params.segurosUF)} UF de seguros`} />
                  <Kpi label="Dividendo en pesos" value={fmtCLP(r.dividendo)} />
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  {r.escenarios.map((e) => {
                    const estado = r.rentaTotal <= 0 ? "" : r.dicomVigente ? "BLOQUEADO" : e.apto ? "APTO" : "NO APTO";
                    const color = r.rentaTotal <= 0 ? "border-slate-200 bg-white" : e.apto ? "border-green-300 bg-green-50" : "border-red-300 bg-red-50";
                    return (
                      <div key={e.tope} className={`rounded-xl border p-4 ${color}`}>
                        <p className="text-sm font-semibold text-slate-800">Tope {pct(e.tope)}</p>
                        <p className="text-xs text-slate-500 mb-2">{e.label}</p>
                        {estado && <p className={`font-bold mb-2 ${e.apto ? "text-green-700" : "text-red-700"}`}>{estado}</p>}
                        <p className="text-xs text-slate-600 flex justify-between gap-2"><span>Renta mín. hipotecaria</span><b className="tabular-nums">{fmtCLP(e.rentaMinHip)}</b></p>
                        {e.limitaConsumo && <p className="text-xs text-slate-600 flex justify-between gap-2"><span>Con consumo ({pct(params.topeGlobal, 0)})</span><b className="tabular-nums">{fmtCLP(e.rentaMinGlobal)}</b></p>}
                        {e.brecha > 0 && <p className="text-xs text-red-700 flex justify-between gap-2"><span>Falta</span><b className="tabular-nums">{fmtCLP(e.brecha)}</b></p>}
                        {e.limitaConsumo && r.rentaTotal > 0 && !r.dicomVigente && <span className="inline-block mt-2 text-[11px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">Manda el tope global por consumo</span>}
                      </div>
                    );
                  })}
                </div>

                <Card>
                  {r.rentaTotal <= 0 || r.dicomVigente ? (
                    <p className="text-sm text-slate-700">{r.conclusion}</p>
                  ) : (
                    <>
                      <p className="text-sm text-slate-700">
                        Carga hipotecaria (dividendo nuevo + vigentes): <b>{pct(r.cargaHip)}</b> de la renta{complemento ? " conjunta" : ""} ({fmtCLP(r.rentaTotal)}).
                        Carga global con consumo: <b>{pct(r.cargaGlobal)}</b> (tope {pct(params.topeGlobal, 0)}).
                        {r.margenConsumo !== null && r.margenConsumo > 0 && ` Margen para deudas de consumo: ${fmtCLP(r.margenConsumo)}/mes.`} {r.conclusion}
                      </p>
                      <div className="h-2 bg-slate-100 rounded-full mt-3 overflow-hidden">
                        <div
                          className={`h-2 rounded-full ${r.cargaHip! <= 0.25 ? "bg-green-600" : r.cargaHip! <= 0.33 ? "bg-amber-500" : "bg-red-600"}`}
                          style={{ width: `${Math.min((r.cargaHip! / 0.5) * 100, 100)}%` }}
                        />
                      </div>
                    </>
                  )}
                </Card>

                <Card title="Pie">
                  {r.pie.pieUF <= 0 ? (
                    <p className="text-sm text-slate-700">No requiere pie.</p>
                  ) : (
                    <dl className="grid gap-3 sm:grid-cols-3 text-sm">
                      <Item label={`Pie que paga el cliente (${pct(r.pie.piePct)})`}>{fmtUF(r.pie.pieUF)} · {fmtCLP(r.pie.pieUF * ufValor)}</Item>
                      {r.pie.bonoPieUF > 0 && <Item label="Bono pie">{fmtUF(r.pie.bonoPieUF)}</Item>}
                      <Item label="Al contado">{fmtUF(r.pie.contadoUF)} · {fmtCLP(r.pie.contado)}</Item>
                      {r.pie.cuotas > 0 && (
                        <>
                          <Item label="En cuotas">{fmtUF(r.pie.enCuotasUF)}</Item>
                          {r.pie.cuotonUF > 0 && <Item label={`Cuotón (${op.cuotonMomento.toLowerCase()})`}>{fmtUF(r.pie.cuotonUF)} · {fmtCLP(r.pie.cuotonUF * ufValor)}</Item>}
                          <Item label={`${r.pie.cuotas} cuotas de`}>{fmtUF(r.pie.cuotaUF)} · {fmtCLP(r.pie.cuota)}/mes</Item>
                          {op.destino === "Vivir" && <Item label="Costo mensual mientras paga el pie">{fmtCLP(r.costoMensual)}</Item>}
                        </>
                      )}
                      {r.pie.ahorroCubre !== null && (
                        <Item label="Ahorro disponible">
                          {fmtCLP(pesos(op.ahorro))} · <b className={r.pie.ahorroCubre ? "text-green-700" : "text-red-700"}>{r.pie.ahorroCubre ? "Cubre el contado" : `Falta ${fmtCLP(r.pie.falta)}`}</b>
                        </Item>
                      )}
                    </dl>
                  )}
                </Card>

                {r.inversion && (
                  <Card title="Desembolso mensual (inversión)">
                    <dl className="grid gap-3 sm:grid-cols-3 text-sm">
                      <Item label="Dividendo − arriendo">{neto(r.inversion.sinCuota)}</Item>
                      {r.pie.cuota > 0 && <Item label={`Meses 1 a ${r.pie.cuotas} (con cuota del pie)`}>{neto(r.inversion.conCuota)}</Item>}
                      <Item label="Rentabilidad bruta (arriendo anual / valor)">{pct(r.inversion.rentabilidadBruta, 2)}</Item>
                    </dl>
                  </Card>
                )}

                {r.alertas.length > 0 && (
                  <div className="space-y-2">
                    {r.alertas.map((a, i) => (
                      <div key={i} className={`rounded-lg border px-4 py-2.5 text-sm ${a.nivel === "rojo" ? "border-red-300 bg-red-50 text-red-800" : "border-amber-300 bg-amber-50 text-amber-800"}`}>{a.texto}</div>
                    ))}
                  </div>
                )}
              </>
            )}
            <p className="text-xs text-slate-400">
              Dividendo = crédito × i / (1 − (1 + i)<sup>−n</sup>) + seguros, con i = (1 + tasa)<sup>1/12</sup> − 1 (planilla &quot;UF que pueden aprobar&quot; de M&amp;V).
              Renta mínima = (dividendo + dividendos vigentes) / tope, o (dividendos + consumo) / endeudamiento global si es mayor.
            </p>
          </div>
        </div>
      </div>

      {/* ── Reporte imprimible ─────────────────────────────────── */}
      {!sinUF && (
        <div className="hidden print:block text-[13px] text-slate-900">
          <h1 className="text-xl font-semibold text-slate-900">Evaluación de perfil hipotecario</h1>
          <p className="text-slate-500 mb-4">{nombre || "Cliente sin nombre"} · {hoy}</p>
          <RepTable title="Datos del cliente" rows={[
            ["Renta líquida", fmtCLP(titular.renta)],
            ...(titular.consumo ? [["Deudas de consumo mensuales", fmtCLP(titular.consumo)] as [string, string]] : []),
            ...(titular.hipotecarios ? [["Dividendos hipotecarios vigentes", fmtCLP(titular.hipotecarios)] as [string, string]] : []),
            ...(titular.edad ? [["Edad / edad al término", `${titular.edad} / ${titular.edad + params.plazoAnios} años`] as [string, string]] : []),
            ["Perfil laboral", perfilTxt(titular)],
            ["Situación DICOM", titular.dicom],
          ]} />
          {complemento && (
            <RepTable title={`Complemento de rentas${compDatos.vinculo ? ` — ${compDatos.vinculo}` : ""}`} rows={[
              ...(compDatos.nombre ? [["Nombre", compDatos.nombre] as [string, string]] : []),
              ["Renta líquida", `${fmtCLP(complemento.renta)}${r.compBloqueado ? " (no considerada por DICOM vigente)" : ""}`],
              ...(complemento.consumo ? [["Deudas de consumo mensuales", fmtCLP(complemento.consumo)] as [string, string]] : []),
              ...(complemento.hipotecarios ? [["Dividendos hipotecarios vigentes", fmtCLP(complemento.hipotecarios)] as [string, string]] : []),
              ...(complemento.edad ? [["Edad", `${complemento.edad} años`] as [string, string]] : []),
              ["Perfil laboral", perfilTxt(complemento)],
              ["Situación DICOM", complemento.dicom],
            ]} />
          )}
          {modo === "precio" && precioOk ? (
            <>
              <RepTable title="Operación" rows={[
                ["Valor propiedad", `${fmtUF(dec(op.precioUF))} (${fmtCLP(dec(op.precioUF) * ufValor)})`],
                ["Financiamiento", `${pct(params.financiamiento, 0)} — crédito de ${fmtUF(r.creditoUF)}`],
                ["Destino", op.destino === "Invertir" ? `Inversión${pesos(op.arriendo) ? ` · arriendo estimado ${fmtCLP(pesos(op.arriendo))}/mes` : ""}` : "Vivienda"],
                ["Pie", r.pie.pieUF > 0 ? `${fmtUF(r.pie.pieUF)} (${fmtCLP(r.pie.pieUF * ufValor)})${r.pie.bonoPieUF ? ` · bono pie ${fmtUF(r.pie.bonoPieUF)}` : ""} · al contado ${fmtCLP(r.pie.contado)}${r.pie.cuotas ? ` · ${r.pie.cuotas} cuotas de ${fmtCLP(r.pie.cuota)}${r.pie.cuotonUF ? ` y cuotón ${op.cuotonMomento.toLowerCase()} de ${fmtUF(r.pie.cuotonUF)}` : ""}` : ""}${r.pie.ahorroCubre !== null ? ` · ahorro ${fmtCLP(pesos(op.ahorro))}: ${r.pie.ahorroCubre ? "cubre" : `falta ${fmtCLP(r.pie.falta)}`}` : ""}` : "No requiere"],
                ["Tasa / plazo", `${pct(params.tasaAnual, 2)} anual · ${params.plazoAnios} años`],
                [`Dividendo estimado (incluye seguros ${txt(params.segurosUF)} UF)`, `${fmtUF(r.dividendoUF)} = ${fmtCLP(r.dividendo)}`],
                ...(r.inversion ? [["Desembolso mensual (dividendo − arriendo)", neto(r.inversion.sinCuota)] as [string, string], ["Rentabilidad bruta", pct(r.inversion.rentabilidadBruta, 2)] as [string, string]] : []),
                ["Valor UF usado", fmtCLP(ufValor)],
              ]} />
              <table className="w-full border-collapse mb-3">
                <thead>
                  <tr>{["Escenario", "Renta mínima exigida", "Resultado", "Brecha"].map((h) => <th key={h} className="border border-slate-300 bg-slate-50 px-3 py-1.5 text-left">{h}</th>)}</tr>
                </thead>
                <tbody>
                  {r.escenarios.map((e) => (
                    <tr key={e.tope}>
                      <td className="border border-slate-300 px-3 py-1.5">Tope {pct(e.tope)} ({e.label})</td>
                      <td className="border border-slate-300 px-3 py-1.5">{fmtCLP(e.rentaMinHip)}{e.limitaConsumo ? ` / ${fmtCLP(e.rentaMinGlobal)} *` : ""}</td>
                      <td className={`border border-slate-300 px-3 py-1.5 font-bold ${e.apto ? "text-green-700" : "text-red-700"}`}>{r.rentaTotal <= 0 ? "—" : r.dicomVigente ? "BLOQUEADO" : e.apto ? "APTO" : "NO APTO"}</td>
                      <td className="border border-slate-300 px-3 py-1.5">{e.brecha > 0 ? fmtCLP(e.brecha) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {r.limitaConsumo && <p className="mb-2">* Las deudas de consumo superan el margen disponible: la renta exigida la determina el endeudamiento global ({pct(params.topeGlobal, 0)}). Primer valor: tope hipotecario; segundo: exigencia final por consumo.</p>}
              <p className="mb-3">
                {r.cargaHip !== null && !r.dicomVigente && <>Carga hipotecaria: <b>{pct(r.cargaHip)}</b> · carga global: <b>{pct(r.cargaGlobal)}</b> (renta {fmtCLP(r.rentaTotal)}). </>}
                {r.conclusion}
              </p>
            </>
          ) : (
            <RepTable title="Cuánto puede comprar con su renta" rows={inversa.map((x) => [`Tope ${pct(x.tope)} (${x.label})`, `Dividendo ${fmtCLP(x.dividendoMax)} · crédito ${fmtUF(x.creditoMaxUF)} · precio máximo ${fmtUF(x.precioMaxUF)}`] as [string, string])} />
          )}
          {r.alertas.length > 0 && <RepTable title="Alertas" rows={r.alertas.map((a) => [a.nivel === "rojo" ? "Importante" : "Atención", a.texto] as [string, string])} />}
          {notas && (
            <>
              <p className="font-semibold mt-3">Notas de la reunión</p>
              <p className="border border-slate-300 rounded p-3 whitespace-pre-wrap">{notas}</p>
            </>
          )}
          <p className="text-xs text-slate-500 mt-4">Evaluación referencial con los parámetros indicados; la aprobación depende de la política de cada entidad.</p>
        </div>
      )}
    </div>
  );
}

function neto(v: number) {
  return v <= 0 ? `${fmtCLP(-v)} a favor` : fmtCLP(v);
}

function perfilTxt(p: Persona) {
  return [p.tipo + (p.profesional ? ", profesional" : ""), p.antLaboral && `antigüedad laboral ${p.antLaboral.toLowerCase()}`, p.antBancaria && `bancarización ${p.antBancaria.toLowerCase()}`]
    .filter(Boolean)
    .join(" · ");
}

function PersonaFields({ value, onChange }: { value: PersonaForm; onChange: (f: PersonaForm) => void }) {
  const set = (k: keyof PersonaForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    onChange({ ...value, [k]: k === "profesional" ? e.target.value === "Sí" : e.target.value });
  return (
    <div className="grid grid-cols-2 gap-3 mt-3">
      <Field label="Renta líquida ($)"><input className={inputCls} inputMode="numeric" value={value.renta} onChange={set("renta")} placeholder="1.500.000" /></Field>
      <Field label="Edad"><input className={inputCls} inputMode="numeric" value={value.edad} onChange={set("edad")} /></Field>
      <Field label="Deudas de consumo ($/mes)" hint="Tarjetas, consumo, líneas"><input className={inputCls} inputMode="numeric" value={value.consumo} onChange={set("consumo")} /></Field>
      <Field label="Dividendos vigentes ($/mes)" hint="Otras propiedades"><input className={inputCls} inputMode="numeric" value={value.hipotecarios} onChange={set("hipotecarios")} /></Field>
      <Field label="Tipo de trabajador">
        <select className={inputCls} value={value.tipo} onChange={set("tipo")}>
          <option>Dependiente</option>
          <option>Independiente</option>
          <option>Socio de Empresa</option>
        </select>
      </Field>
      <Field label="Profesional">
        <select className={inputCls} value={value.profesional ? "Sí" : "No"} onChange={set("profesional")}>
          <option>Sí</option>
          <option>No</option>
        </select>
      </Field>
      <Field label="Antigüedad laboral">
        <select className={inputCls} value={value.antLaboral} onChange={set("antLaboral")}>
          <option value="">—</option>
          <option>Menor a 12 meses</option>
          <option>Mayor a 12 meses</option>
        </select>
      </Field>
      <Field label="Bancarización">
        <select className={inputCls} value={value.antBancaria} onChange={set("antBancaria")}>
          <option value="">—</option>
          <option>Menor a 12 meses</option>
          <option>Mayor a 12 meses</option>
        </select>
      </Field>
      <Field label="Situación DICOM" className="col-span-2">
        <select className={inputCls} value={value.dicom} onChange={set("dicom")}>
          <option>Sin morosidades</option>
          <option>Morosidades aclaradas</option>
          <option>Morosidades vigentes</option>
        </select>
      </Field>
    </div>
  );
}

function Kpi({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 text-center">
      <p className="text-xl font-semibold text-slate-800 tabular-nums">{value}</p>
      <p className="text-xs text-slate-500">{label}</p>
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

function RepTable({ title, rows }: { title: string; rows: [string, string][] }) {
  return (
    <table className="w-full border-collapse mb-3">
      <thead>
        <tr><th colSpan={2} className="border border-slate-300 bg-slate-50 px-3 py-1.5 text-left">{title}</th></tr>
      </thead>
      <tbody>
        {rows.map(([k, v], i) => (
          <tr key={i}>
            <td className="border border-slate-300 px-3 py-1.5 w-1/2">{k}</td>
            <td className="border border-slate-300 px-3 py-1.5">{v}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
