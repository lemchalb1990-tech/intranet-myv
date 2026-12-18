"use client";

import { useState } from "react";
import {
  INGRESO_FIELDS,
  PERSONA_FIELDS,
  TABLES,
  resumen,
  totalIngresos,
  yearsSince,
  type EstadoData,
  type FieldDef,
  type Row,
} from "@/lib/estado-situacion";

type Who = "titular" | "codeudor";

export interface EstadoChange {
  id: string;
  label: string;
  oldValue: string | null;
  newValue: string | null;
  changedByName: string;
  changedAt: string;
}

/* ── Formato ─────────────────────────────────────────────────────────────── */
const onlyDigits = (v: string) => v.replace(/[^\d]/g, "");
const money = (n: number) => `$ ${Math.round(n).toLocaleString("es-CL")}`;
const fechaCorta = (d: string) =>
  new Date(d).toLocaleString("es-CL", { timeZone: "America/Santiago", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

const field =
  "w-full h-10 px-3 rounded-lg border border-[#dfe4ec] bg-white text-sm text-[#1f2a3d] focus:outline-none focus:ring-2 focus:ring-brand/25 focus:border-brand disabled:bg-slate-50 disabled:text-slate-500";

function Input({ def, value, onChange, disabled }: {
  def: { type: string; options?: readonly string[]; label: string };
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  if (def.type === "select") {
    return (
      <select className={field} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} aria-label={def.label}>
        <option value="">Selecciona…</option>
        {def.options?.map((o) => <option key={o} value={o}>{o}</option>)}
        {value && !def.options?.includes(value) && <option value={value}>{value}</option>}
      </select>
    );
  }
  if (def.type === "money") return <MoneyInput value={value} onChange={onChange} disabled={disabled} label={def.label} />;
  return (
    <input
      className={field}
      aria-label={def.label}
      type={def.type === "date" ? "date" : def.type === "email" ? "email" : "text"}
      inputMode={def.type === "number" ? "numeric" : undefined}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

/** Monto en pesos: se escribe solo con números y se muestra con puntos ("$ 1.850.000"). */
function MoneyInput({ value, onChange, disabled, label }: { value: string; onChange: (v: string) => void; disabled?: boolean; label: string }) {
  const digits = onlyDigits(value ?? "");
  return (
    <div className="relative">
      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400 pointer-events-none">$</span>
      <input
        className={`${field} pl-7`}
        aria-label={label}
        inputMode="numeric"
        value={digits ? Number(digits).toLocaleString("es-CL") : ""}
        disabled={disabled}
        onChange={(e) => onChange(onlyDigits(e.target.value))}
      />
    </div>
  );
}

/* ── Pasos ───────────────────────────────────────────────────────────────── */
const STEPS = [
  { key: "personales", label: "Antecedentes personales" },
  { key: "laborales", label: "Antecedentes laborales" },
  { key: "activos", label: "Activos" },
  { key: "pasivos", label: "Pasivos" },
  { key: "ingresos", label: "Ingresos" },
  { key: "bancos", label: "Bancos" },
  { key: "referencias", label: "Referencias" },
  { key: "envio", label: "Revisión y envío" },
] as const;
type StepKey = (typeof STEPS)[number]["key"];

function hasRows(d: EstadoData, ...keys: (keyof EstadoData)[]) {
  return keys.some((k) => Array.isArray(d[k]) && (d[k] as Row[]).some((r) => Object.values(r).some((v) => v && v !== "Titular")));
}
function stepFilled(d: EstadoData, k: StepKey): boolean {
  switch (k) {
    case "personales": return !!(d.titular?.nombre && d.titular?.rut && d.titular?.fechaNacimiento);
    case "laborales": return !!d.titular?.tipoIngreso;
    case "activos": return hasRows(d, "bienesRaices", "vehiculos", "otrosActivos");
    case "pasivos": return hasRows(d, "pasivos");
    case "ingresos": return totalIngresos(d.ingresos?.titular) > 0;
    case "bancos": return hasRows(d, "cuentas") || !!d.otraInstitucion?.titular;
    case "referencias": return hasRows(d, "referencias");
    default: return false;
  }
}

export default function EstadoForm({
  initial,
  onSave,
  readOnly = false,
  requireConsent = false,
  consentText,
  history,
  completedAt,
}: {
  initial: EstadoData;
  /** Si devuelve el historial actualizado, se refresca el panel de cambios. */
  onSave: (data: EstadoData, opts: { complete: boolean; consent: boolean }) => Promise<EstadoChange[] | void>;
  readOnly?: boolean;
  requireConsent?: boolean;
  consentText?: string;
  /** Últimos cambios (se muestran a la derecha, como en la maqueta). */
  history?: EstadoChange[];
  completedAt?: string | null;
  saveLabel?: string;
}) {
  const [data, setData] = useState<EstadoData>(() => ({ fecha: initial.fecha ?? new Date().toISOString().slice(0, 10), ...initial }));
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [consent, setConsent] = useState(!requireConsent);
  const [done, setDone] = useState(!!completedAt);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [hist, setHist] = useState<EstadoChange[] | undefined>(history);

  const cur = STEPS[step];
  const con = !!data.tieneCodeudor;
  const who: Who[] = con ? ["titular", "codeudor"] : ["titular"];
  const nombre = (w: Who) => (data[w]?.nombre?.trim().split(/\s+/)[0] ?? (w === "titular" ? "Titular" : "Codeudor"));

  const setPerson = (w: Who, key: string, v: string) => setData((d) => ({ ...d, [w]: { ...(d[w] ?? {}), [key]: v } }));
  const setIngreso = (w: Who, key: string, v: string) =>
    setData((d) => ({ ...d, ingresos: { ...(d.ingresos ?? {}), [w]: { ...(d.ingresos?.[w] ?? {}), [key]: v } } }));
  const rows = (key: string) => ((data as Record<string, unknown>)[key] as Row[] | undefined) ?? [];
  const setRows = (key: string, r: Row[]) => setData((d) => ({ ...d, [key]: r }));

  async function save(opts: { complete?: boolean; next?: number } = {}) {
    if (readOnly) { if (opts.next !== undefined) setStep(opts.next); return; }
    if (!consent) { setMsg({ kind: "error", text: "Primero acepta el uso de tus datos (arriba)." }); return; }
    setSaving(true); setMsg(null);
    try {
      const fresh = await onSave(data, { complete: !!opts.complete, consent });
      if (Array.isArray(fresh)) setHist(fresh);
      if (opts.complete) { setDone(true); setMsg({ kind: "ok", text: "¡Listo! Tu Estado de Situación quedó enviado. Puedes volver a editarlo cuando quieras." }); }
      else setMsg({ kind: "ok", text: "Cambios guardados." });
      if (opts.next !== undefined) { setStep(opts.next); window.scrollTo?.({ top: 0, behavior: "smooth" }); }
    } catch (e) {
      setMsg({ kind: "error", text: (e as Error).message });
    } finally {
      setSaving(false);
    }
  }

  /* Filas "Concepto | Titular | Codeudor", como la tabla de ingresos de la maqueta. */
  const personRows = (section: FieldDef["section"]) => (
    <div className="divide-y divide-slate-100">
      <div className={`hidden sm:grid gap-3 py-2 text-xs text-slate-500 bg-slate-50 -mx-1 px-1 rounded ${con ? "grid-cols-[1.1fr_1fr_1fr]" : "grid-cols-[1.1fr_1.6fr]"}`}>
        <span>Dato</span><span>Titular{data.titular?.nombre ? ` (${nombre("titular")})` : ""}</span>{con && <span>Codeudor{data.codeudor?.nombre ? ` (${nombre("codeudor")})` : ""}</span>}
      </div>
      {PERSONA_FIELDS.filter((f) => f.section === section).map((f) => (
        <div key={f.key} className={`grid gap-x-3 gap-y-1 py-2 items-center ${con ? "sm:grid-cols-[1.1fr_1fr_1fr]" : "sm:grid-cols-[1.1fr_1.6fr]"}`}>
          <span className="text-sm text-slate-700">
            {f.label}
            {f.hint && <span className="block text-[11px] text-slate-400">{f.hint}</span>}
          </span>
          {who.map((w) => (
            <div key={w}>
              {con && <span className="sm:hidden text-[11px] text-slate-400">{w === "titular" ? "Titular" : "Codeudor"}</span>}
              <Input def={f} value={data[w]?.[f.key] ?? ""} disabled={readOnly} onChange={(v) => setPerson(w, f.key, v)} />
              {f.key === "fechaNacimiento" && yearsSince(data[w]?.fechaNacimiento) !== null && (
                <span className="block text-[11px] text-slate-500 mt-0.5">{yearsSince(data[w]?.fechaNacimiento)} años</span>
              )}
              {f.key === "fechaIngreso" && yearsSince(data[w]?.fechaIngreso) !== null && (
                <span className="block text-[11px] text-slate-500 mt-0.5">Antigüedad: {yearsSince(data[w]?.fechaIngreso)} años</span>
              )}
            </div>
          ))}
        </div>
      ))}
    </div>
  );

  const table = (key: string) => {
    const def = TABLES[key];
    return (
      <div key={key} className="space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#192d50]">{def.label}</h3>
          {def.hint && <p className="text-[11px] text-slate-400 text-right">{def.hint}</p>}
        </div>
        <div className="overflow-x-auto rounded-lg border border-slate-100">
          <table className="w-full text-sm min-w-[560px]">
            <thead>
              <tr className="bg-slate-50 text-left text-xs text-slate-500">
                {def.columns.map((c) => <th key={c.key} className="px-2 py-2 font-medium">{c.label}</th>)}
                {!readOnly && <th className="w-10" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows(key).map((row, i) => (
                <tr key={i}>
                  {def.columns.map((c) => (
                    <td key={c.key} className="px-1.5 py-1.5 align-top">
                      <Input
                        def={c}
                        value={row[c.key] ?? ""}
                        disabled={readOnly}
                        onChange={(v) => { const next = [...rows(key)]; next[i] = { ...next[i], [c.key]: v }; setRows(key, next); }}
                      />
                    </td>
                  ))}
                  {!readOnly && (
                    <td className="px-1 align-middle">
                      <button type="button" onClick={() => setRows(key, rows(key).filter((_, j) => j !== i))} className="w-8 h-8 rounded-full text-slate-400 hover:text-red-600 hover:bg-red-50" aria-label="Quitar fila" title="Quitar">
                        ×
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {rows(key).length === 0 && (
                <tr><td colSpan={def.columns.length + 1} className="px-3 py-3 text-xs text-slate-400">Sin registros. Si no tienes, déjalo vacío.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {!readOnly && (
          <button
            type="button"
            onClick={() => setRows(key, [...rows(key), def.columns[0].key === "owner" ? { owner: "Titular" } : {}])}
            className="text-xs font-semibold text-brand hover:underline"
          >
            + Agregar {def.label.toLowerCase()}
          </button>
        )}
      </div>
    );
  };

  const r = resumen(data);
  const totTit = totalIngresos(data.ingresos?.titular);
  const totCod = con ? totalIngresos(data.ingresos?.codeudor) : 0;

  const body: Record<StepKey, React.ReactNode> = {
    personales: (
      <>
        <label className="flex items-center gap-2 text-sm text-slate-700 bg-brand/5 rounded-lg px-3 py-2 mb-3">
          <input type="checkbox" className="w-4 h-4 accent-[#0B55A0]" disabled={readOnly} checked={con} onChange={(e) => setData((d) => ({ ...d, tieneCodeudor: e.target.checked }))} />
          Compro con codeudor <span className="text-xs text-slate-500">(si complementará renta o aparecerá en la promesa)</span>
        </label>
        {personRows("personal")}
      </>
    ),
    laborales: personRows("laboral"),
    activos: <div className="space-y-5">{table("bienesRaices")}{table("vehiculos")}{table("otrosActivos")}</div>,
    pasivos: table("pasivos"),
    ingresos: (
      <>
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 text-left text-xs text-slate-500">
              <th className="px-2.5 py-2 font-medium">Concepto</th>
              {who.map((w) => <th key={w} className="px-2.5 py-2 font-medium">{w === "titular" ? "Titular" : "Codeudor"}{data[w]?.nombre ? ` (${nombre(w)})` : ""}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {INGRESO_FIELDS.map((f) => (
              <tr key={f.key}>
                <td className="px-2.5 py-1.5 text-slate-700">{f.label}</td>
                {who.map((w) => (
                  <td key={w} className="px-1.5 py-1.5">
                    <MoneyInput label={`${f.label} ${w}`} value={data.ingresos?.[w]?.[f.key] ?? ""} disabled={readOnly} onChange={(v) => setIngreso(w, f.key, v)} />
                  </td>
                ))}
              </tr>
            ))}
            <tr className="bg-brand/5 font-semibold text-[#192d50]">
              <td className="px-2.5 py-2.5">Total</td>
              <td className="px-2.5 py-2.5">{money(totTit)}</td>
              {con && <td className="px-2.5 py-2.5">{money(totCod)}</td>}
            </tr>
          </tbody>
        </table>
        <div className="mt-4 grid gap-3 sm:grid-cols-[auto_1fr] items-center bg-brand/5 rounded-lg px-4 py-3">
          <div>
            <p className="text-xs text-slate-500">Renta total {con ? "combinada" : ""} (calculada)</p>
            <p className="text-2xl font-semibold text-brand font-heading">{money(totTit + totCod)}</p>
          </div>
          <p className="text-xs text-slate-600 sm:pl-4">
            ℹ Ingresa la renta líquida de tu última liquidación. Si es variable o eres independiente, el promedio de los últimos 6 meses. Todo monto debe poder respaldarse.
          </p>
        </div>
      </>
    ),
    bancos: (
      <div className="space-y-4">
        {table("cuentas")}
        <div className={`grid gap-3 ${con ? "sm:grid-cols-2" : ""}`}>
          {who.map((w) => (
            <label key={w} className="block">
              <span className="block text-xs font-medium text-slate-600 mb-1">¿Tiene cuenta en otra institución? ¿Cuál? ({w === "titular" ? "titular" : "codeudor"})</span>
              <input className={field} disabled={readOnly} value={data.otraInstitucion?.[w] ?? ""} onChange={(e) => setData((d) => ({ ...d, otraInstitucion: { ...(d.otraInstitucion ?? {}), [w]: e.target.value } }))} />
            </label>
          ))}
        </div>
      </div>
    ),
    referencias: table("referencias"),
    envio: (
      <div className="space-y-4">
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          {[
            ["Ingreso total", money(r.ingresoTotal)],
            ["Carga mensual", money(r.cargaMensual)],
            ["Carga / ingreso", r.cargaSobreIngreso === null ? "—" : `${Math.round(r.cargaSobreIngreso * 100)} %`],
            ["Bancos con cuenta", r.bancos.join(", ") || "—"],
          ].map(([l, v]) => (
            <div key={l} className="rounded-lg bg-slate-50 px-3 py-2.5">
              <p className="text-[11px] text-slate-500">{l}</p>
              <p className="text-sm font-semibold text-[#192d50] break-words">{v}</p>
            </div>
          ))}
        </div>
        <ul className="text-sm space-y-1">
          {STEPS.slice(0, -1).map((s, i) => (
            <li key={s.key} className="flex items-center gap-2">
              <span className={stepFilled(data, s.key) ? "text-green-600" : "text-slate-300"}>{stepFilled(data, s.key) ? "✓" : "○"}</span>
              <button type="button" onClick={() => setStep(i)} className="text-slate-700 hover:text-brand">{s.label}</button>
              {!stepFilled(data, s.key) && <span className="text-xs text-slate-400">· sin completar</span>}
            </li>
          ))}
        </ul>
        {done && <p className="text-sm text-green-700 bg-green-50 rounded-lg px-3 py-2">Enviado. Tu gestor ya puede revisarlo; si cambias algo, queda en el historial.</p>}
      </div>
    ),
  };

  const isLast = step === STEPS.length - 1;
  const nextLabel = STEPS[step + 1]?.label;

  return (
    <div className="space-y-3">
      {requireConsent && !readOnly && (
        <label className={`flex items-start gap-2.5 text-xs rounded-xl border px-4 py-3 ${consent ? "bg-white border-slate-200 text-slate-500" : "bg-amber-50 border-amber-200 text-slate-700"}`}>
          <input type="checkbox" className="mt-0.5 w-4 h-4 accent-[#0B55A0]" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>{consentText}</span>
        </label>
      )}

      <div className={`grid gap-3 items-start ${hist ? "lg:grid-cols-[210px_minmax(0,1fr)] xl:grid-cols-[210px_minmax(0,1fr)_270px]" : "lg:grid-cols-[210px_minmax(0,1fr)]"}`}>
        {/* Pasos */}
        <nav className="bg-white rounded-xl border border-slate-200 p-2 lg:sticky lg:top-2" aria-label="Secciones">
          <ol className="flex lg:block gap-1 overflow-x-auto">
            {STEPS.map((s, i) => {
              const active = i === step;
              const ok = s.key !== "envio" && stepFilled(data, s.key);
              return (
                <li key={s.key} className="flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => setStep(i)}
                    className={`w-full flex items-center gap-2.5 text-left rounded-lg px-3 py-2 text-sm transition ${active ? "bg-brand/10 text-brand font-semibold" : "text-slate-600 hover:bg-slate-50"}`}
                  >
                    <span className={`w-5 text-center text-xs ${ok && !active ? "text-green-600" : ""}`}>{ok && !active ? "✓" : i + 1}</span>
                    <span className="whitespace-nowrap lg:whitespace-normal leading-snug">{s.label}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        {/* Sección actual */}
        <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 min-w-0">
          <header className="flex items-center justify-between gap-3 mb-3">
            <h2 className="text-base font-semibold text-[#192d50]">{cur.label}</h2>
            <span className="text-[11px] font-semibold text-brand bg-brand/10 rounded-full px-2.5 py-1 whitespace-nowrap">Paso {step + 1} de {STEPS.length}</span>
          </header>
          {body[cur.key]}

          {msg && (
            <p className={`mt-4 text-sm rounded-lg px-3 py-2 ${msg.kind === "ok" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-600"}`}>{msg.text}</p>
          )}
          <footer className="flex flex-wrap items-center justify-between gap-2 mt-5">
            <button
              type="button"
              disabled={step === 0}
              onClick={() => setStep(step - 1)}
              className="btn-outline border bg-white h-10 px-5 rounded-full text-sm text-slate-700 hover:bg-slate-50 disabled:invisible"
            >
              Anterior{step > 0 ? ` · ${STEPS[step - 1].label.replace("Antecedentes ", "")}` : ""}
            </button>
            <div className="flex flex-wrap gap-2">
              {!readOnly && !isLast && (
                <button type="button" onClick={() => save()} disabled={saving} className="h-10 px-4 rounded-full text-sm text-slate-600 hover:bg-slate-100 disabled:opacity-60">
                  Guardar
                </button>
              )}
              {isLast ? (
                !readOnly && (
                  <button type="button" onClick={() => save({ complete: true })} disabled={saving} className="btn-brand h-10 px-6 rounded-full text-sm font-semibold uppercase tracking-wide disabled:opacity-60">
                    {saving ? "Enviando…" : done ? "Guardar cambios" : "Enviar Estado de Situación"}
                  </button>
                )
              ) : (
                <button type="button" onClick={() => save({ next: step + 1 })} disabled={saving} className="btn-brand h-10 px-6 rounded-full text-sm font-semibold uppercase tracking-wide disabled:opacity-60">
                  {saving ? "Guardando…" : readOnly ? `Siguiente · ${nextLabel}` : `Guardar y seguir · ${nextLabel?.replace("Antecedentes ", "")}`}
                </button>
              )}
            </div>
          </footer>
        </section>

        {/* Historial */}
        {hist && (
          <aside className="bg-white rounded-xl border border-slate-200 p-4 lg:col-span-2 xl:col-span-1 xl:sticky xl:top-2">
            <header className="flex items-center justify-between mb-3">
              <h2 className="text-base font-semibold text-[#192d50]">Historial de cambios</h2>
              {hist.length > 6 && (
                <button type="button" onClick={() => setShowAllHistory((v) => !v)} className="text-xs text-brand hover:underline">
                  {showAllHistory ? "Ver menos" : "Ver todo"}
                </button>
              )}
            </header>
            {hist.length === 0 ? (
              <p className="text-xs text-slate-400">Aún no hay cambios. Cada vez que se guarde, quedará aquí quién cambió qué y cuándo.</p>
            ) : (
              <ol className={`relative border-l-2 border-slate-100 ml-1.5 space-y-3 ${showAllHistory ? "max-h-[70vh] overflow-y-auto pr-1" : ""}`}>
                {(showAllHistory ? hist : hist.slice(0, 6)).map((c) => (
                  <li key={c.id} className="pl-4 relative">
                    <span className="absolute -left-[7px] top-1 w-3 h-3 rounded-full bg-white border-[3px] border-brand" />
                    <p className="text-[13px] text-[#192d50] leading-snug">
                      <strong>{c.label}:</strong> {c.oldValue ?? "—"} → {c.newValue ?? "—"}
                    </p>
                    <p className="text-[11px] text-slate-400">{fechaCorta(c.changedAt)} · {c.changedByName}</p>
                  </li>
                ))}
              </ol>
            )}
            <p className="text-[11px] text-slate-400 mt-3">Tu gestor ve cada cambio con su valor anterior.</p>
          </aside>
        )}
      </div>
    </div>
  );
}
