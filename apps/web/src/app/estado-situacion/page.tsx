"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Credit from "@/components/ui/Credit";
import { formatRut, validateRut } from "@/lib/rut";
import { CONSENT_TEXT } from "@/lib/estado-situacion";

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
    "w-full h-11 px-3.5 rounded-lg border border-[#dfe4ec] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-brand/25 focus:border-brand";

  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      <header className="bg-navy text-white">
        <div className="max-w-xl mx-auto px-5 py-5 flex items-center gap-3">
          <img src="/brand/mv-isotipo.png" alt="M&V" className="h-7 w-auto brightness-0 invert" />
          <span className="font-heading font-semibold">M&amp;V Gestión Inteligente</span>
        </div>
      </header>

      <main className="flex-1 w-full max-w-xl mx-auto px-5 py-8">
        <h1 className="font-heading text-2xl font-semibold text-navy">Estado de Situación</h1>
        <p className="text-sm text-slate-600 mt-2">
          Con esta información evaluamos tu crédito hipotecario. Ingresa tu RUT para comenzar; al continuar recibirás
          tu link personal para completarlo por partes y volver cuando quieras.
        </p>

        <form onSubmit={submit} className="mt-6 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">RUT</label>
            <input
              value={f.rut}
              onChange={(e) => {
                const v = e.target.value;
                setF({ ...f, rut: /^[0-9kK.\-\s]*$/.test(v) && v.replace(/[^0-9kK]/g, "").length > 1 ? formatRut(v) : v });
              }}
              placeholder="12.345.678-5"
              inputMode="text"
              autoComplete="off"
              required
              className={`${input} ${f.rut && !rutOk ? "border-red-300" : ""}`}
            />
            {f.rut && !rutOk && <p className="text-xs text-red-600 mt-1">Revisa el RUT y su dígito verificador.</p>}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Nombres y apellidos</label>
            <input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} required maxLength={120} className={input} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Correo</label>
            <input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required className={input} />
          </div>
          <label className="flex items-start gap-2.5 text-xs text-slate-600">
            <input type="checkbox" checked={f.consent} onChange={(e) => setF({ ...f, consent: e.target.checked })} className="mt-0.5 accent-[#0B55A0]" required />
            <span>
              {CONSENT_TEXT}{" "}
              <Link href="/privacidad" target="_blank" className="text-brand underline">Política de privacidad</Link>.
            </span>
          </label>
          {error && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
          <button type="submit" disabled={sending} className="btn-brand w-full h-11 rounded-full text-sm font-semibold uppercase tracking-wide disabled:opacity-60">
            {sending ? "Preparando…" : "Comenzar"}
          </button>
        </form>
        <p className="text-xs text-slate-500 mt-4">
          ¿Ya eres cliente? <Link href="/login" className="text-brand font-semibold hover:underline">Ingresa a tu portal</Link> para ver y actualizar tu Estado de Situación.
        </p>
      </main>
      <footer className="py-5 flex flex-col items-center gap-1 text-slate-400">
        <Credit className="text-center" />
      </footer>
    </div>
  );
}
