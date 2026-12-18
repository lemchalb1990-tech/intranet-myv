"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Credit from "@/components/ui/Credit";
import { formatRut, validateRut } from "@/lib/rut";
import { CONSENT_TEXT } from "@/lib/estado-situacion";

const PASOS = [
  ["Ingresa tu RUT", "Con él asociamos tu información a tu ficha."],
  ["Completa por partes", "Datos personales, laborales, activos, deudas e ingresos."],
  ["Envíalo a tu gestor", "Puedes volver con tu link personal cuando quieras."],
] as const;

/**
 * Link público del Estado de Situación: cualquier persona lo inicia con su RUT, sin cuenta.
 * Al comenzar recibe su link personal para completarlo y volver cuando quiera.
 */
export default function EstadoSituacionPublico() {
  const router = useRouter();
  const [f, setF] = useState({ rut: "", nombre: "", email: "", consent: false });
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const rutOk = validateRut(f.rut);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!rutOk) { setError("RUT inválido. Revisa el dígito verificador."); return; }
    if (!f.consent) { setError("Para continuar, acepta el uso de tus datos."); return; }
    setSending(true);
    try {
      const res = await fetch("/api/public/estado-situacion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(f),
      });
      const out = await res.json();
      if (!res.ok) { setError(out.error ?? "No se pudo continuar"); return; }
      router.push(out.url);
    } catch {
      setError("Error de conexión");
    } finally {
      setSending(false);
    }
  }

  const input =
    "w-full h-[38px] px-3 rounded-lg border border-[#cfd6e2] text-[15px] text-[#1f2a3d] bg-white focus:outline-none focus:ring-2 focus:ring-brand/25 focus:border-brand transition";
  const label = "block text-[13px] font-medium text-[#1f2a3d] mb-1.5";

  return (
    <div className="min-h-screen md:h-screen md:overflow-hidden grid md:grid-cols-[42%_58%] lg:grid-cols-[36%_64%] bg-white">
      {/* Columna de marca, como el primer ingreso de la maqueta */}
      <section className="relative overflow-hidden hidden md:flex flex-col justify-between px-12 lg:px-14 py-14 text-white bg-[linear-gradient(170deg,#192d50_0%,#123f78_55%,#0b55a0_100%)]">
        <div className="flex items-center gap-3.5 login-rise">
          <img src="/brand/mv-isotipo-blanco.png" alt="M&V" className="h-8 w-auto" />
          <span className="font-heading font-semibold text-lg tracking-tight">M&amp;V Gestión Inteligente</span>
        </div>
        <div className="login-rise -mt-10" style={{ animationDelay: ".12s" }}>
          <h1 className="font-heading font-semibold text-[2.1rem] leading-[1.18] tracking-tight">
            Tu Estado de Situación
            <br />
            en 3 pasos
          </h1>
          <ol className="mt-9 space-y-5">
            {PASOS.map(([t, d], i) => (
              <li key={t} className="flex gap-3.5">
                <span className={`mt-0.5 w-6 h-6 rounded-full grid place-items-center text-xs font-semibold flex-shrink-0 ${i === 0 ? "bg-white text-navy" : "bg-white/15 text-white/80"}`}>
                  {i + 1}
                </span>
                <span>
                  <span className={`block font-semibold ${i === 0 ? "text-white" : "text-white/80"}`}>{t}</span>
                  <span className="block text-sm text-white/60 mt-0.5">{d}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
        <Credit className="text-center !text-[13px] text-white/70" />
      </section>

      {/* Formulario */}
      <section className="flex flex-col justify-center items-center px-5 sm:px-14 py-5 md:py-10 md:overflow-y-auto">
        <div className="md:hidden flex items-center gap-3 mb-4">
          <img src="/brand/mv-isotipo.png" alt="M&V" className="h-8 w-auto" />
          <span className="font-heading font-semibold text-navy text-lg">M&amp;V Gestión Inteligente</span>
        </div>
        <form onSubmit={submit} className="w-full max-w-[460px] login-rise" style={{ animationDelay: ".08s" }}>
          <p className="text-[13px] text-slate-500 text-center md:text-left">Paso 1 de 3</p>
          <h2 className="font-heading font-semibold text-navy text-[1.45rem] md:text-[1.65rem] leading-tight mt-1 text-center md:text-left">Comienza tu Estado de Situación</h2>
          <p className="text-sm text-slate-500 mt-1 mb-4 md:mt-1.5 md:mb-7 text-center md:text-left">
            Con esta información evaluamos tu crédito hipotecario. No necesitas cuenta.
          </p>

          <div className="grid gap-2.5 md:gap-4 sm:grid-cols-2">
            <div>
              <label className={label} htmlFor="rut">RUT</label>
              <div className="relative">
                <input
                  id="rut"
                  value={f.rut}
                  onChange={(e) => {
                    const v = e.target.value;
                    setF({ ...f, rut: /^[0-9kK.\-\s]*$/.test(v) && v.replace(/[^0-9kK]/g, "").length > 1 ? formatRut(v) : v });
                  }}
                  placeholder="12.345.678-5"
                  autoComplete="off"
                  required
                  className={`${input} pr-8 ${f.rut ? (rutOk ? "!border-green-400" : "!border-red-300") : ""}`}
                />
                {rutOk && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-green-600 text-sm">✓</span>}
              </div>
              {f.rut && !rutOk && <p className="text-xs text-red-600 mt-1">Revisa el dígito verificador.</p>}
            </div>
            <div>
              <label className={label} htmlFor="email">Correo</label>
              <input id="email" type="email" placeholder="nombre@correo.cl" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required className={input} />
            </div>
            <div className="sm:col-span-2">
              <label className={label} htmlFor="nombre">Nombres y apellidos</label>
              <input id="nombre" value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} required maxLength={120} className={input} />
            </div>
          </div>

          <label className="mt-3 md:mt-5 flex items-start gap-2.5 text-[12px] leading-relaxed text-slate-500 bg-slate-50 rounded-lg p-2.5 md:p-3">
            <input type="checkbox" checked={f.consent} onChange={(e) => setF({ ...f, consent: e.target.checked })} className="mt-0.5 w-4 h-4 flex-shrink-0 accent-[#0B55A0]" />
            <span>
              {CONSENT_TEXT}{" "}
              <Link href="/privacidad" target="_blank" className="text-brand font-medium hover:underline">Política de privacidad</Link>.
            </span>
          </label>

          {error && <p className="mt-4 text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

          <div className="mt-4 md:mt-6 flex flex-col-reverse md:flex-row items-center justify-between gap-3">
            <Link href="/login" className="text-[13px] text-slate-500 hover:text-brand">
              ¿Ya eres cliente? <span className="font-semibold text-brand">Ingresa a tu portal</span>
            </Link>
            <button type="submit" disabled={sending} className="btn-brand h-11 px-9 rounded-full text-sm font-semibold uppercase tracking-wide disabled:opacity-60 w-full max-w-[260px] md:w-auto">
              {sending ? "Preparando…" : "Comenzar"}
            </button>
          </div>
        </form>
        <Credit className="md:hidden text-center mt-5 text-slate-400" />
      </section>
    </div>
  );
}
