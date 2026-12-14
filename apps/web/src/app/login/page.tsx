"use client";

import { useState, useEffect } from "react";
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
  const [platformName, setPlatformName] = useState("Intranet MYV");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [primaryColor, setPrimaryColor] = useState("#475569");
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
        if (d.platformName) setPlatformName(d.platformName);
        if (d.logoUrl) setLogoUrl(d.logoUrl);
        if (d.primaryColor) setPrimaryColor(d.primaryColor);
        setMicrosoftLogin(!!d.microsoftLogin);
        const code = new URLSearchParams(window.location.search).get("error");
        if (code) setError(MS_ERRORS[code] ?? "No se pudo ingresar con Microsoft.");
      })
      .catch(() => {});
  }, [router]);

  function handleIdentifierChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = e.target.value;
    if (value.includes("@")) {
      setIdentifier(value);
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
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div
            className="px-8 py-6 flex flex-col items-center gap-3"
            style={{ backgroundColor: primaryColor }}
          >
            {logoUrl ? (
              <img src={logoUrl} alt={platformName} className="h-10 object-contain" />
            ) : (
              <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center">
                <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                </svg>
              </div>
            )}
            <h1 className="text-white font-semibold text-lg tracking-tight">{platformName}</h1>
          </div>

          <form onSubmit={handleSubmit} className="px-8 py-6 flex flex-col gap-4">
            <div>
              <p className="text-slate-500 text-sm text-center mb-5">Ingresa tus credenciales para continuar</p>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-slate-700" htmlFor="identifier">
                RUT o Email
              </label>
              <input
                id="identifier"
                type="text"
                placeholder="12.345.678-9 o correo@ejemplo.com"
                value={identifier}
                onChange={handleIdentifierChange}
                autoComplete="username"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400 focus:border-transparent transition bg-white"
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-slate-700" htmlFor="password">
                Contraseña
              </label>
              <input
                id="password"
                type="password"
                placeholder="••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400 focus:border-transparent transition bg-white"
                required
              />
            </div>

            {error && (
              <div className="bg-red-50 border border-red-100 rounded-lg px-3 py-2 text-sm text-red-600">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              style={{ backgroundColor: primaryColor }}
              className="w-full py-2.5 rounded-lg text-white text-sm font-medium transition hover:opacity-90 disabled:opacity-60 mt-1"
            >
              {loading ? "Iniciando sesión..." : "Ingresar"}
            </button>
            {microsoftLogin && (
              <>
                <div className="flex items-center gap-3 text-xs text-slate-400">
                  <span className="h-px flex-1 bg-slate-200" /> o <span className="h-px flex-1 bg-slate-200" />
                </div>
                <a
                  href="/api/auth/microsoft"
                  className="w-full py-2.5 rounded-lg border border-slate-200 text-slate-700 text-sm font-medium flex items-center justify-center gap-2 hover:bg-slate-50 transition"
                >
                  <svg className="w-4 h-4" viewBox="0 0 21 21" aria-hidden="true">
                    <rect x="1" y="1" width="9" height="9" fill="#f25022" />
                    <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
                    <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
                    <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
                  </svg>
                  Ingresar con Microsoft (equipo M&amp;V)
                </a>
              </>
            )}
          </form>
        </div>
        <p className="text-center text-xs text-slate-400 mt-4">
          ¿Problemas para ingresar? Contacta al administrador.
        </p>
      </div>
    </div>
  );
}
