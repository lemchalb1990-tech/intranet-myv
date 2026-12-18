"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { CONSENT_TEXT } from "@/lib/estado-situacion";
import { passwordChecks } from "@/lib/password-rules";

interface Info {
  name: string;
  rut: string;
  email: string;
  expiresAt: string;
}

const STEPS = ["Confirma tus datos", "Crea tu clave", "Acepta el uso de tus datos"];

function fmt(d: string) {
  return new Date(d).toLocaleString("es-CL", {
    day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });
}

export default function ActivarCuentaPage() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const [info, setInfo] = useState<Info | null>(null);
  const [invalid, setInvalid] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [pwd, setPwd] = useState("");
  const [pwd2, setPwd2] = useState("");
  const [notify, setNotify] = useState<"ALL" | "IMPORTANT">("ALL");
  const [accept, setAccept] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch(`/api/public/activacion/${encodeURIComponent(token)}`)
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (r.ok) setInfo(d);
        else setInvalid(d.error ?? "El link no es válido o venció.");
      })
      .catch(() => setInvalid("No pudimos revisar el link. Intenta nuevamente."));
  }, [token]);

  const checks = passwordChecks(pwd);
  const score = [checks.largo, checks.mayuscula, checks.numero].filter(Boolean).length + (pwd.length >= 14 ? 1 : 0);
  const strong = checks.largo && checks.mayuscula && checks.numero;
  const same = pwd.length > 0 && pwd === pwd2;

  function next() {
    setError("");
    if (step === 1) {
      if (!strong) return setError("La clave debe tener al menos 10 caracteres, una mayúscula y un número.");
      if (!same) return setError("Las claves no coinciden.");
    }
    setStep((s) => s + 1);
  }

  async function activar() {
    if (!accept) return setError("Debes aceptar el uso de tus datos para continuar.");
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/public/activacion/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: pwd, notify, consent: true }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(d.error ?? "No se pudo activar la cuenta.");
        setSaving(false);
        return;
      }
      router.replace(d.next ?? "/portal");
    } catch {
      setError("Error de conexión. Intenta nuevamente.");
      setSaving(false);
    }
  }

  const fieldCls = "w-full h-11 px-3.5 rounded-lg border border-[#cfd6e2] text-[14px] text-navy focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand";

  return (
    <div className="min-h-screen flex bg-white">
      {/* Columna de marca */}
      <aside className="hidden md:flex w-[36%] min-w-[340px] flex-col justify-between px-14 py-14 text-white bg-[linear-gradient(165deg,#192d50_0%,#123c72_55%,#0b55a0_100%)]">
        <div className="flex items-center gap-3">
          <img src="/brand/mv-isotipo-blanco.png" alt="M&V" className="h-9 w-auto" />
          <span className="font-heading font-semibold text-lg">Portal del cliente</span>
        </div>
        <div className="-mt-20">
          <h1 className="font-heading font-semibold text-[2.2rem] leading-tight">Activa tu cuenta<br />en 3 pasos</h1>
          <ol className="mt-9 space-y-5">
            {STEPS.map((label, i) => (
              <li key={label} className="flex items-center gap-3">
                <span
                  className={`w-7 h-6 rounded-full flex items-center justify-center text-xs font-semibold ${
                    i < step ? "bg-[#5aa2ec] text-white" : i === step ? "bg-white text-navy" : "bg-white/15 text-white/60"
                  }`}
                >
                  {i < step ? "✓" : i + 1}
                </span>
                <span className={`text-[16px] ${i <= step ? "font-semibold text-white" : "text-white/60"}`}>{label}</span>
              </li>
            ))}
          </ol>
        </div>
        <p className="text-xs text-white/60">Tus datos se tratan según la Ley 19.628.</p>
      </aside>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-[460px]">
          {!info && !invalid && (
            <div className="flex justify-center">
              <div className="w-6 h-6 border-2 border-brand-100 border-t-brand rounded-full animate-spin" />
            </div>
          )}

          {invalid && (
            <div>
              <h2 className="font-heading font-semibold text-2xl text-navy">Link no disponible</h2>
              <p className="mt-2 text-[14px] text-slate-500">{invalid}</p>
              <p className="mt-2 text-[14px] text-slate-500">Si ya activaste tu cuenta, ingresa con tu RUT o correo y tu clave.</p>
              <a href="/login" className="btn-brand inline-flex items-center justify-center h-11 px-8 mt-6">Ir a ingresar</a>
            </div>
          )}

          {info && (
            <div>
              <p className="text-[13px] text-slate-500">Paso {step + 1} de 3</p>
              <h2 className="font-heading font-semibold text-[1.75rem] text-navy">{STEPS[step]}</h2>

              {step === 0 && (
                <>
                  <p className="mt-1 text-[14px] text-slate-500">
                    Hola <strong className="text-navy">{info.name}</strong>. Revisa que estos datos sean tuyos.
                  </p>
                  <dl className="mt-6 rounded-xl border border-[#e3e8f0] divide-y divide-[#eef1f5]">
                    {[["Nombre", info.name], ["RUT", info.rut], ["Correo", info.email]].map(([k, v]) => (
                      <div key={k} className="flex justify-between gap-4 px-4 py-3 text-[14px]">
                        <dt className="text-slate-500">{k}</dt>
                        <dd className="text-navy font-medium text-right break-all">{v}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="mt-3 text-xs text-slate-500">¿Algún dato no es correcto? Avísale a tu asesor antes de continuar.</p>
                </>
              )}

              {step === 1 && (
                <>
                  <p className="mt-1 text-[14px] text-slate-500">
                    Hola <strong className="text-navy">{info.name}</strong>. Con esta clave entrarás a ver todas tus operaciones.
                  </p>
                  <div className="mt-5 grid grid-cols-2 gap-3">
                    <label className="block">
                      <span className="block text-[13px] font-medium text-navy mb-1.5">RUT</span>
                      <input readOnly value={`${info.rut} ✓`} className={`${fieldCls} bg-[#f6f8fb]`} />
                    </label>
                    <label className="block">
                      <span className="block text-[13px] font-medium text-navy mb-1.5">Correo</span>
                      <input readOnly value={info.email} className={`${fieldCls} bg-[#f6f8fb]`} />
                    </label>
                  </div>
                  <label className="block mt-4">
                    <span className="block text-[13px] font-medium text-navy mb-1.5">Nueva clave</span>
                    <input
                      type="password"
                      autoComplete="new-password"
                      value={pwd}
                      onChange={(e) => setPwd(e.target.value)}
                      className={`${fieldCls} ${strong ? "border-emerald-400" : ""}`}
                    />
                  </label>
                  <div className="mt-2 h-1.5 rounded-full bg-[#e3e8f0] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${strong ? "bg-emerald-500" : score >= 2 ? "bg-amber-400" : "bg-red-400"}`}
                      style={{ width: `${(score / 4) * 100}%` }}
                    />
                  </div>
                  {pwd && (
                    <p className={`mt-1 text-xs ${strong ? "text-emerald-700" : "text-amber-700"}`}>
                      {strong ? "Clave segura" : "Clave débil"}
                    </p>
                  )}
                  <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
                    {([["largo", "Mínimo 10 caracteres"], ["mayuscula", "Una mayúscula"], ["numero", "Un número"]] as const).map(([k, l]) => (
                      <span key={k} className={checks[k] ? "text-emerald-700" : "text-slate-400"}>{checks[k] ? "✓" : "○"} {l}</span>
                    ))}
                  </p>
                  <label className="block mt-4">
                    <span className="block text-[13px] font-medium text-navy mb-1.5">Repite la clave</span>
                    <input
                      type="password"
                      autoComplete="new-password"
                      value={pwd2}
                      onChange={(e) => setPwd2(e.target.value)}
                      className={`${fieldCls} ${same && strong ? "border-emerald-400" : ""}`}
                    />
                  </label>
                  <p className="mt-5 text-[13px] font-medium text-navy">¿Cómo quieres recibir los avisos?</p>
                  <div className="mt-2 flex gap-2">
                    {([["ALL", "Correo"], ["IMPORTANT", "Solo lo importante"]] as const).map(([v, l]) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setNotify(v)}
                        className={`px-3.5 py-1.5 rounded-full text-[13px] font-semibold ${
                          notify === v ? "bg-brand-50 text-brand" : "bg-[#eef1f5] text-slate-600"
                        }`}
                      >
                        {notify === v ? "✓ " : ""}{l}
                      </button>
                    ))}
                  </div>
                </>
              )}

              {step === 2 && (
                <>
                  <p className="mt-3 text-[14px] text-[#1f2a3d] leading-relaxed rounded-xl bg-[#f6f8fb] px-4 py-3.5">{CONSENT_TEXT}</p>
                  <label className="mt-4 flex items-start gap-2.5 text-[14px] text-navy cursor-pointer">
                    <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} className="mt-1 accent-[#0b55a0]" />
                    <span>Acepto el uso de mis datos para la gestión de mi crédito hipotecario, según la <a href="/privacidad" target="_blank" className="text-brand underline">política de privacidad</a>.</span>
                  </label>
                </>
              )}

              {error && <p className="mt-4 text-[13px] text-red-600">{error}</p>}

              <div className="mt-7 flex items-center justify-between">
                {step > 0 ? (
                  <button type="button" onClick={() => { setError(""); setStep((s) => s - 1); }} className="btn-outline border bg-white h-10 px-5 hover:bg-slate-50">
                    Volver
                  </button>
                ) : <span />}
                {step < 2 ? (
                  <button type="button" onClick={next} className="btn-brand h-11 px-8">Continuar</button>
                ) : (
                  <button type="button" onClick={activar} disabled={saving} className="btn-brand h-11 px-8 disabled:opacity-60">
                    {saving ? "Activando..." : "Activar mi cuenta"}
                  </button>
                )}
              </div>

              <p className="mt-6 text-xs text-slate-500">
                Link de activación válido hasta el {fmt(info.expiresAt)}. Al terminar te llevaremos a completar tu Estado de Situación.
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
