"use client";

import { useState, useEffect } from "react";
import Credit from "@/components/ui/Credit";
import { useRouter } from "next/navigation";
import { formatRut, validateRut } from "@/lib/rut";

const MS_ERRORS: Record<string, string> = {
  microsoft_no_configurado: "El ingreso con Microsoft no está habilitado.",
  usuario_no_registrado: "Tu cuenta de Microsoft no está registrada en la plataforma o está inactiva. Pide al administrador que te agregue al equipo.",
  sesion_expirada: "La solicitud de ingreso expiró. Intenta nuevamente.",
  estado_invalido: "La solicitud de ingreso no es válida. Intenta nuevamente.",
  no_se_pudo_validar: "No se pudo validar tu cuenta de Microsoft. Intenta nuevamente.",
};

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [microsoftLogin, setMicrosoftLogin] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (d.role) {
          router.replace(d.role === "CLIENT" ? "/portal" : "/admin");
        }
      })
      .catch(() => {});

    fetch("/api/public/settings")
      .then((r) => r.json())
      .then((d) => {
        setMicrosoftLogin(!!d.microsoftLogin);
        const code = new URLSearchParams(window.location.search).get("error");
        if (code) setError(MS_ERRORS[code] ?? "No se pudo ingresar con Microsoft.");
      })
      .catch(() => {});
  }, [router]);

  function handleIdentifierChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = e.target.value;
    // Solo se da formato de RUT si lo escrito parece un RUT (números, puntos, guion y K).
    // Antes se borraban las letras, y no se podía escribir un correo antes de llegar a la "@".
    if (!/^[0-9kK.\-\s]*$/.test(value)) {
      setIdentifier(value.trimStart());
    } else {
      const raw = value.replace(/[^0-9kK]/g, "");
      if (raw.length <= 9) {
        setIdentifier(raw.length > 1 ? formatRut(raw) : raw);
      }
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const isEmail = identifier.includes("@");
    if (!isEmail && !validateRut(identifier)) {
      setError("El RUT ingresado no es válido.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Error al iniciar sesión");
        return;
      }

      router.push(data.role === "CLIENT" ? "/portal" : "/admin");
    } catch {
      setError("Error de conexión. Intenta nuevamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen grid md:grid-cols-[57%_43%] bg-white">
      {/* Columna de marca, como en la maqueta de la propuesta */}
      <section className="relative overflow-hidden hidden md:flex flex-col justify-between px-20 py-16 text-white bg-navy">
        {/* Fotos de proyectos de myvgestion.cl, con cambio suave y el degradado de la marca encima */}
        <div className="absolute inset-0" aria-hidden="true">
          {[1, 2, 3].map((n) => (
            <div key={n} className="login-photo" style={{ backgroundImage: `url(/brand/login-${n}.webp)`, animationDelay: `${(n - 1) * 8}s` }} />
          ))}
          <div className="absolute inset-0 bg-[linear-gradient(160deg,rgba(25,45,80,.90)_0%,rgba(18,63,120,.72)_50%,rgba(11,85,160,.55)_100%)]" />
        </div>
        <div className="relative flex items-center gap-4 login-rise">
          <img src="/brand/mv-isotipo-blanco.png" alt="M&V" className="h-9 w-auto" />
          <span className="font-heading font-semibold text-xl tracking-tight">M&amp;V Gestión Inteligente</span>
        </div>
        <div className="relative max-w-[640px] -mt-24 login-rise" style={{ animationDelay: ".12s" }}>
          <h1 className="font-heading font-semibold text-[2.45rem] leading-[1.18] tracking-tight">
            Tu crédito hipotecario,
            <br />
            paso a paso y en un solo lugar.
          </h1>
          <p className="mt-6 text-lg leading-relaxed text-white/85">
            Revisa el avance de tus operaciones, completa tu Estado de Situación, sube tus documentos y agenda
            reuniones con tu asesor.
          </p>
        </div>
        <p className="relative text-sm text-white/70 login-rise" style={{ animationDelay: ".24s" }}>
          Gestión de crédito hipotecario · myvgestion.cl
        </p>
      </section>

      {/* Formulario */}
      <section className="flex flex-col justify-center px-6 sm:px-16 lg:px-28 py-12">
        <div className="md:hidden flex items-center gap-3 mb-10">
          <img src="/brand/mv-isotipo.png" alt="M&V" className="h-8 w-auto" />
          <span className="font-heading font-semibold text-navy text-lg">M&amp;V Gestión Inteligente</span>
        </div>
        <form onSubmit={handleSubmit} className="w-full max-w-[400px] flex flex-col login-rise" style={{ animationDelay: ".08s" }}>
          <h2 className="font-heading font-semibold text-navy text-[1.65rem] text-center">Ingresar</h2>
          <p className="text-sm text-slate-500 mt-1 mb-7 text-center">Clientes: usa tu RUT o correo y tu clave.</p>

          <label className="text-[13px] font-medium text-[#1f2a3d] mb-1.5" htmlFor="identifier">
            RUT o correo
          </label>
          <input
            id="identifier"
            type="text"
            placeholder="12.345.678-5"
            value={identifier}
            onChange={handleIdentifierChange}
            autoComplete="username"
            className="w-full h-[38px] px-3 rounded-lg border border-[#cfd6e2] text-[15px] text-[#1f2a3d] focus:outline-none focus:ring-2 focus:ring-brand/25 focus:border-brand transition bg-white"
            required
          />

          <label className="text-[13px] font-medium text-[#1f2a3d] mb-1.5 mt-5" htmlFor="password">
            Clave
          </label>
          <input
            id="password"
            type="password"
            placeholder="••••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            className="w-full h-[38px] px-3 rounded-lg border border-[#cfd6e2] text-[15px] text-[#1f2a3d] focus:outline-none focus:ring-2 focus:ring-brand/25 focus:border-brand transition bg-white"
            required
          />
          <p className="text-right mt-2.5">
            <button
              type="button"
              onClick={() => setError("Pide a tu asesor o al administrador que te asigne una clave nueva.")}
              className="text-[13px] font-semibold text-brand hover:underline"
            >
              ¿Olvidaste tu clave?
            </button>
          </p>

          {error && (
            <div className="mt-4 bg-red-50 border border-red-100 rounded-lg px-3 py-2 text-sm text-red-600">{error}</div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-brand mt-6 w-full h-[42px] rounded-full text-[13px] font-semibold uppercase tracking-wide transition disabled:opacity-60"
          >
            {loading ? "Ingresando..." : "Ingresar"}
          </button>

          {/* Ingreso del equipo con Microsoft 365: aparece solo cuando está configurado */}
          {microsoftLogin && (
            <a
              href="/api/auth/microsoft"
              className="mt-4 w-full h-[42px] rounded-full border border-[#cfd6e2] text-navy text-sm font-medium flex items-center justify-center gap-2 hover:bg-slate-50 transition"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 21 21" aria-hidden="true">
                <rect x="1" y="1" width="9" height="9" fill="#f25022" />
                <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
                <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
                <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
              </svg>
              Ingresar con Microsoft 365
            </a>
          )}
        </form>
        <p className="mt-10 text-center text-[11px] text-slate-400"><a href="/privacidad" className="hover:underline">Privacidad y cookies</a></p>
        <Credit className="mt-1 text-center text-slate-400" />
      </section>
    </div>
  );
}
