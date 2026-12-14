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
import { Alert, Btn, inputCls } from "@/components/ui/kit";

type Who = "titular" | "codeudor";

function fmtMoney(n: number) {
  return `$${Math.round(n).toLocaleString("es-CL")}`;
}

function Input({ def, value, onChange, disabled }: {
  def: { type: string; options?: readonly string[]; label: string };
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  if (def.type === "select") {
    return (
      <select className={inputCls} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} aria-label={def.label}>
        <option value="">—</option>
        {def.options?.map((o) => <option key={o} value={o}>{o}</option>)}
        {value && !def.options?.includes(value) && <option value={value}>{value}</option>}
      </select>
    );
  }
  return (
    <input
      className={inputCls}
      aria-label={def.label}
      type={def.type === "date" ? "date" : def.type === "email" ? "email" : "text"}
      inputMode={def.type === "number" || def.type === "money" ? "numeric" : undefined}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

function Section({ title, children, hint }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset className="bg-white rounded-xl border border-slate-200 p-5">
      <legend className="px-1 text-sm font-semibold text-slate-800">{title}</legend>
      {hint && <p className="text-xs text-slate-400 mb-3">{hint}</p>}
      {children}
    </fieldset>
  );
}

export default function EstadoForm({
  initial,
  onSave,
  readOnly = false,
  requireConsent = false,
  consentText,
  saveLabel = "Guardar",
}: {
  initial: EstadoData;
  onSave: (data: EstadoData, opts: { complete: boolean; consent: boolean }) => Promise<void>;
  readOnly?: boolean;
  requireConsent?: boolean;
  consentText?: string;
  saveLabel?: string;
}) {
  const [data, setData] = useState<EstadoData>(() => ({
    fecha: initial.fecha ?? new Date().toISOString().slice(0, 10),
    ...initial,
  }));
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [consent, setConsent] = useState(false);

  const setPerson = (who: Who, key: string, v: string) =>
    setData((d) => ({ ...d, [who]: { ...(d[who] ?? {}), [key]: v } }));
  const setIngreso = (who: Who, key: string, v: string) =>
    setData((d) => ({ ...d, ingresos: { ...(d.ingresos ?? {}), [who]: { ...(d.ingresos?.[who] ?? {}), [key]: v } } }));
  const rows = (key: string) => ((data as Record<string, unknown>)[key] as Row[] | undefined) ?? [];
  const setRows = (key: string, r: Row[]) => setData((d) => ({ ...d, [key]: r }));

  const r = resumen(data);

  async function save(complete: boolean) {
    if (requireConsent && !consent) {
      setMsg({ kind: "error", text: "Debes aceptar el uso de tus datos para guardar." });
      return;
    }
    setSaving(true);
    setMsg(null);
    try {
      await onSave(data, { complete, consent });
      setMsg({ kind: "ok", text: complete ? "Estado de Situación enviado. ¡Gracias!" : "Cambios guardados." });
    } catch (e) {
      setMsg({ kind: "error", text: (e as Error).message });
    } finally {
      setSaving(false);
    }
  }

  const personBlock = (who: Who, section: FieldDef["section"]) => (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {PERSONA_FIELDS.filter((f) => f.section === section).map((f) => (
        <label key={f.key} className="block">
          <span className="block text-xs font-medium text-slate-600 mb-1">{f.label}</span>
          <Input def={f} value={data[who]?.[f.key] ?? ""} disabled={readOnly} onChange={(v) => setPerson(who, f.key, v)} />
          {f.hint && <span className="block text-[11px] text-slate-400 mt-0.5">{f.hint}</span>}
          {f.key === "fechaNacimiento" && yearsSince(data[who]?.fechaNacimiento) !== null && (
            <span className="block text-[11px] text-slate-500 mt-0.5">Edad: {yearsSince(data[who]?.fechaNacimiento)} años</span>
          )}
          {f.key === "fechaIngreso" && yearsSince(data[who]?.fechaIngreso) !== null && (
            <span className="block text-[11px] text-slate-500 mt-0.5">Antigüedad: {yearsSince(data[who]?.fechaIngreso)} años</span>
          )}
        </label>
      ))}
    </div>
  );

  const ingresosBlock = (who: Who) => (
    <div>
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
        {INGRESO_FIELDS.map((f) => (
          <label key={f.key} className="block">
            <span className="block text-xs font-medium text-slate-600 mb-1">{f.label}</span>
            <input
              className={inputCls}
              inputMode="numeric"
              disabled={readOnly}
              value={data.ingresos?.[who]?.[f.key] ?? ""}
              onChange={(e) => setIngreso(who, f.key, e.target.value)}
            />
          </label>
        ))}
      </div>
      <p className="text-sm text-slate-700 mt-3">
        Total ingresos: <strong>{fmtMoney(totalIngresos(data.ingresos?.[who]))}</strong>
      </p>
    </div>
  );

  return (
    <div className="space-y-4">
      <Section title="Fecha">
        <input
          type="date"
          className={`${inputCls} max-w-xs`}
          disabled={readOnly}
          value={data.fecha ?? ""}
          onChange={(e) => setData((d) => ({ ...d, fecha: e.target.value }))}
          aria-label="Fecha del Estado de Situación"
        />
      </Section>

      <Section title="Antecedentes personales del titular">{personBlock("titular", "personal")}</Section>
      <Section title="Antecedentes laborales del titular">{personBlock("titular", "laboral")}</Section>

      <label className="flex items-center gap-2 text-sm text-slate-700 bg-white rounded-xl border border-slate-200 px-5 py-3">
        <input
          type="checkbox"
          className="w-4 h-4 accent-slate-700"
          disabled={readOnly}
          checked={!!data.tieneCodeudor}
          onChange={(e) => setData((d) => ({ ...d, tieneCodeudor: e.target.checked }))}
        />
        Compro con codeudor (llénalo solo si quieres que aparezca en la promesa o si complementará renta)
      </label>

      {data.tieneCodeudor && (
        <>
          <Section title="Antecedentes personales del codeudor">{personBlock("codeudor", "personal")}</Section>
          <Section title="Antecedentes laborales del codeudor">{personBlock("codeudor", "laboral")}</Section>
        </>
      )}

      <Section title="Antecedentes financieros del titular" hint="En renta variable o independiente, el promedio de 6 meses. Todo monto se debe poder respaldar.">
        {ingresosBlock("titular")}
      </Section>
      {data.tieneCodeudor && <Section title="Antecedentes financieros del codeudor">{ingresosBlock("codeudor")}</Section>}

      {Object.entries(TABLES).map(([key, def]) => (
        <Section key={key} title={def.label} hint={def.hint}>
          <div className="space-y-2">
            {rows(key).map((row, i) => (
              <div key={i} className="grid gap-2 items-end sm:grid-cols-[repeat(auto-fit,minmax(130px,1fr))_auto] border-b border-slate-100 pb-2">
                {def.columns.map((c) => (
                  <label key={c.key} className="block">
                    <span className="block text-[11px] font-medium text-slate-500 mb-0.5">{c.label}</span>
                    <Input
                      def={c}
                      value={row[c.key] ?? ""}
                      disabled={readOnly}
                      onChange={(v) => {
                        const next = [...rows(key)];
                        next[i] = { ...next[i], [c.key]: v };
                        setRows(key, next);
                      }}
                    />
                  </label>
                ))}
                {!readOnly && (
                  <Btn variant="ghost" onClick={() => setRows(key, rows(key).filter((_, j) => j !== i))} aria-label="Quitar fila">
                    Quitar
                  </Btn>
                )}
              </div>
            ))}
            {rows(key).length === 0 && <p className="text-xs text-slate-400">Sin registros.</p>}
            {!readOnly && (
              <Btn variant="secondary" onClick={() => setRows(key, [...rows(key), def.columns[0].key === "owner" ? { owner: "Titular" } : {}])}>
                + Agregar
              </Btn>
            )}
          </div>
          {key === "cuentas" && (
            <div className="grid gap-3 sm:grid-cols-2 mt-4">
              {(["titular", "codeudor"] as const)
                .filter((w) => w === "titular" || data.tieneCodeudor)
                .map((w) => (
                  <label key={w} className="block">
                    <span className="block text-xs font-medium text-slate-600 mb-1">
                      ¿Tiene cuenta en otra institución? ¿Cuál? ({w === "titular" ? "titular" : "codeudor"})
                    </span>
                    <input
                      className={inputCls}
                      disabled={readOnly}
                      value={data.otraInstitucion?.[w] ?? ""}
                      onChange={(e) => setData((d) => ({ ...d, otraInstitucion: { ...(d.otraInstitucion ?? {}), [w]: e.target.value } }))}
                    />
                  </label>
                ))}
            </div>
          )}
        </Section>
      ))}

      <section className="bg-slate-800 text-white rounded-xl p-5 grid gap-3 sm:grid-cols-4 text-sm">
        <div>
          <p className="text-white/60 text-xs">Ingreso total</p>
          <p className="font-semibold">{fmtMoney(r.ingresoTotal)}</p>
        </div>
        <div>
          <p className="text-white/60 text-xs">Carga mensual (pasivos y dividendos)</p>
          <p className="font-semibold">{fmtMoney(r.cargaMensual)}</p>
        </div>
        <div>
          <p className="text-white/60 text-xs">Carga / ingreso</p>
          <p className="font-semibold">{r.cargaSobreIngreso === null ? "—" : `${Math.round(r.cargaSobreIngreso * 100)}%`}</p>
        </div>
        <div>
          <p className="text-white/60 text-xs">Bancos con cuenta</p>
          <p className="font-semibold">{r.bancos.join(", ") || "—"}</p>
        </div>
      </section>

      {!readOnly && (
        <div className="space-y-3">
          {requireConsent && (
            <label className="flex items-start gap-2 text-xs text-slate-600 bg-white rounded-xl border border-slate-200 p-4">
              <input type="checkbox" className="mt-0.5 w-4 h-4 accent-slate-700" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              <span>{consentText}</span>
            </label>
          )}
          {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
          <div className="flex flex-wrap gap-2">
            <Btn onClick={() => save(false)} disabled={saving} variant="secondary">
              {saving ? "Guardando..." : saveLabel}
            </Btn>
            <Btn onClick={() => save(true)} disabled={saving}>
              Guardar y marcar como completo
            </Btn>
          </div>
        </div>
      )}
    </div>
  );
}
