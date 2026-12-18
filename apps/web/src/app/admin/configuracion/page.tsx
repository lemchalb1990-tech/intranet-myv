"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { MOTIVOS } from "@/lib/reuniones";

interface Settings {
  id: string;
  platformName: string;
  logoUrl: string | null;
  primaryColor: string;
  accentColor: string;
  emailProvider: string;
  smtpHost: string | null;
  smtpPort: number | null;
  smtpSecure: boolean;
  smtpUser: string | null;
  smtpPassword: string | null;
  smtpFrom: string | null;
  resendApiKey: string | null;
  resendFrom: string | null;
  preReservaNotifyEmails: string | null;
  reservaBankInfo: string | null;
  welcomeVideoUrl: string | null;
  agendaUrl: string | null;
}

interface Status { id: string; name: string; color: string; order: number }

export default function ConfiguracionPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [statuses, setStatuses] = useState<Status[]>([]);
  const [form, setForm] = useState<Partial<Settings>>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [integraciones, setIntegraciones] = useState<{ name: string; ok: boolean; detail: string }[]>([]);
  useEffect(() => {
    fetch("/api/dashboard").then((r) => (r.ok ? r.json() : null)).then((d) => d?.integraciones && setIntegraciones(d.integraciones)).catch(() => {});
  }, []);

  function load() {
    Promise.all([
      fetch("/api/settings").then((r) => r.json()),
      fetch("/api/statuses").then((r) => r.json()),
    ]).then(([s, st]) => {
      setSettings(s);
      setForm(s);
      setStatuses(st);
    });
  }

  useEffect(() => { load(); }, []);

  function handleLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      if (logoFile) fd.append("logo", logoFile);
      Object.entries(form).forEach(([k, v]) => {
        if (k !== "id" && k !== "logoUrl" && k !== "createdAt" && k !== "updatedAt") {
          fd.append(k, String(v ?? ""));
        }
      });

      const res = await fetch("/api/settings", { method: "PATCH", body: fd });
      const data = await res.json();
      setSettings(data);
      setForm(data);
      setLogoFile(null);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch { /* silent */ }
    finally { setSaving(false); }
  }

  // Status management
  const [newStatus, setNewStatus] = useState({ name: "", color: "#94a3b8" });
  const [addingStatus, setAddingStatus] = useState(false);

  async function handleAddStatus() {
    if (!newStatus.name) return;
    setAddingStatus(true);
    await fetch("/api/statuses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...newStatus, order: statuses.length }),
    });
    setNewStatus({ name: "", color: "#94a3b8" });
    load();
    setAddingStatus(false);
  }

  async function handleDeleteStatus(id: string) {
    const res = await fetch(`/api/statuses/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const d = await res.json();
      alert(d.error);
      return;
    }
    load();
  }

  async function handleEditStatus(id: string, name: string, color: string) {
    await fetch(`/api/statuses/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, color }),
    });
    load();
  }

  if (!settings) {
    return (
      <div className="flex items-center justify-center h-48">
        <div className="w-6 h-6 border-2 border-slate-300 border-t-slate-600 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="grid gap-4 items-start lg:grid-cols-[230px_minmax(0,1fr)]">
      <div className="lg:col-span-2">
        <h1 className="text-xl font-semibold text-slate-800">Configuración</h1>
      </div>

      <nav className="bg-white rounded-xl border p-3 lg:sticky lg:top-2" aria-label="Secciones de configuración">
        {[
          ["Usuarios y roles", "/admin/ejecutivos"],
          ["Perfiles y permisos", "/admin/perfiles"],
          ["Plantillas de correo", "/admin/notificaciones"],
          ["Entidades financieras", "/admin/entidades"],
          ["Listas de documentos y guías", "/admin/requisitos"],
          ["Biblioteca de guías", "/admin/biblioteca"],
        ].map(([l, h]) => (
          <Link key={h} href={h} className="block px-3 py-2 rounded-lg text-sm text-slate-700 hover:bg-slate-50">{l}</Link>
        ))}
        <div className="my-2 border-t border-slate-100" />
        {[
          ["Empresa", "#empresa"],
          ["Correo saliente", "#correo"],
          ["Reservas", "#reservas"],
          ["Bienvenida al cliente", "#bienvenida"],
          ["Motivos de reunión", "#reuniones"],
          ["Estados de unidades", "#estados"],
          ["Integraciones", "#integraciones"],
        ].map(([l, h]) => (
          <a key={h} href={h} className="block px-3 py-2 rounded-lg text-sm text-slate-700 hover:bg-brand/10 hover:text-brand">{l}</a>
        ))}
      </nav>

      <div className="space-y-4 min-w-0">
      <form onSubmit={handleSave} className="grid gap-4 lg:grid-cols-2 items-start">
        {/* Branding */}
        <section id="empresa" className="scroll-mt-4 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-700">Identidad de la plataforma</h2>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Nombre de la plataforma</label>
            <input
              type="text"
              value={form.platformName ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, platformName: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Logo</label>
            <div className="flex items-center gap-4">
              {(logoPreview ?? settings.logoUrl) && (
                <img src={logoPreview ?? settings.logoUrl!} alt="Logo" className="h-12 w-auto object-contain rounded border border-slate-200" />
              )}
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-600 hover:bg-slate-50 transition"
              >
                {settings.logoUrl || logoFile ? "Cambiar logo" : "Subir logo"}
              </button>
              <input ref={logoInputRef} type="file" accept="image/*" className="hidden" onChange={handleLogoChange} />
            </div>
            <p className="text-xs text-slate-400 mt-1">PNG, SVG o JPG recomendado. Fondo transparente ideal.</p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Color primario</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={form.primaryColor ?? "#475569"}
                  onChange={(e) => setForm((f) => ({ ...f, primaryColor: e.target.value }))}
                  className="w-10 h-9 flex-shrink-0 rounded border border-slate-200 cursor-pointer p-0.5"
                />
                <input
                  type="text"
                  value={form.primaryColor ?? ""}
                  onChange={(e) => setForm((f) => ({ ...f, primaryColor: e.target.value }))}
                  className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300 font-mono"
                  maxLength={7}
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Color de acento</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={form.accentColor ?? "#0f172a"}
                  onChange={(e) => setForm((f) => ({ ...f, accentColor: e.target.value }))}
                  className="w-10 h-9 flex-shrink-0 rounded border border-slate-200 cursor-pointer p-0.5"
                />
                <input
                  type="text"
                  value={form.accentColor ?? ""}
                  onChange={(e) => setForm((f) => ({ ...f, accentColor: e.target.value }))}
                  className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300 font-mono"
                  maxLength={7}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Email */}
        <section id="correo" className="scroll-mt-4 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-700">Configuración de email</h2>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Proveedor</label>
            <select
              value={form.emailProvider ?? "smtp"}
              onChange={(e) => setForm((f) => ({ ...f, emailProvider: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300 bg-white"
            >
              <option value="smtp">SMTP</option>
              <option value="resend">Resend</option>
            </select>
          </div>

          {form.emailProvider === "resend" ? (
            <>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">API Key de Resend</label>
                <input type="password" value={form.resendApiKey ?? ""} onChange={(e) => setForm((f) => ({ ...f, resendApiKey: e.target.value }))} placeholder="re_..." className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Email remitente</label>
                <input type="email" value={form.resendFrom ?? ""} onChange={(e) => setForm((f) => ({ ...f, resendFrom: e.target.value }))} placeholder="no-reply@tudominio.cl" className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300" />
              </div>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-sm font-medium text-slate-700 mb-1">Servidor SMTP</label>
                <input type="text" value={form.smtpHost ?? ""} onChange={(e) => setForm((f) => ({ ...f, smtpHost: e.target.value }))} placeholder="smtp.gmail.com" className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300" />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-sm font-medium text-slate-700 mb-1">Puerto</label>
                <input type="number" value={form.smtpPort ?? 587} onChange={(e) => setForm((f) => ({ ...f, smtpPort: Number(e.target.value) }))} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300" />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-sm font-medium text-slate-700 mb-1">Usuario</label>
                <input type="email" value={form.smtpUser ?? ""} onChange={(e) => setForm((f) => ({ ...f, smtpUser: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300" />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-sm font-medium text-slate-700 mb-1">Contraseña</label>
                <input type="password" value={form.smtpPassword ?? ""} onChange={(e) => setForm((f) => ({ ...f, smtpPassword: e.target.value }))} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300" />
              </div>
              <div className="col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-1">Email remitente</label>
                <input type="email" value={form.smtpFrom ?? ""} onChange={(e) => setForm((f) => ({ ...f, smtpFrom: e.target.value }))} placeholder="no-reply@empresa.cl" className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300" />
              </div>
              <div className="col-span-2 flex items-center gap-2">
                <input type="checkbox" id="smtpSecure" checked={form.smtpSecure ?? false} onChange={(e) => setForm((f) => ({ ...f, smtpSecure: e.target.checked }))} className="rounded" />
                <label htmlFor="smtpSecure" className="text-sm text-slate-700">Usar SSL/TLS (puerto 465)</label>
              </div>
            </div>
          )}
        </section>

        <section id="reservas" className="scroll-mt-4 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-700">Reservas</h2>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Correos que reciben el aviso de pre-reserva</label>
            <input
              type="text"
              value={form.preReservaNotifyEmails ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, preReservaNotifyEmails: e.target.value }))}
              placeholder="jefatura@myv.cl, operaciones@myv.cl"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300"
            />
            <p className="text-xs text-slate-400 mt-1">Separados por coma. También se avisa a los usuarios con perfil Jefe(a) de ventas.</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Datos bancarios para la transferencia de la reserva</label>
            <textarea
              rows={5}
              value={form.reservaBankInfo ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, reservaBankInfo: e.target.value }))}
              placeholder={"Banco:\nTipo de cuenta:\nN° de cuenta:\nTitular:\nRUT:\nCorreo:"}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300"
            />
            <p className="text-xs text-slate-400 mt-1">Se insertan en el correo del procedimiento de reserva (variable {"{{datos_bancarios}}"}).</p>
          </div>
        </section>

        <section id="bienvenida" className="scroll-mt-4 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-700">Correo de bienvenida al cliente</h2>
          <p className="text-xs text-slate-500 -mt-2">Se envía al crear el cliente, con su link personal para activar la cuenta (vence en 72 horas).</p>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Video &quot;Así funciona tu crédito hipotecario&quot; (link)</label>
            <input
              type="url"
              value={form.welcomeVideoUrl ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, welcomeVideoUrl: e.target.value }))}
              placeholder="https://youtu.be/..."
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300"
            />
            <p className="text-xs text-slate-400 mt-1">Si queda vacío, el correo no muestra el video.</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Link para agendar la primera reunión</label>
            <input
              type="url"
              value={form.agendaUrl ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, agendaUrl: e.target.value }))}
              placeholder="https://outlook.office365.com/book/..."
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300"
            />
            <p className="text-xs text-slate-400 mt-1">Por ejemplo, la página de Microsoft Bookings del gestor. Si queda vacío, el botón principal del correo es &quot;Activar mi cuenta&quot;.</p>
          </div>
        </section>

        <div className="flex items-center gap-3 lg:col-span-2">
          <button
            type="submit"
            disabled={saving}
            className="btn-brand h-10 px-6 rounded-full text-sm font-semibold uppercase tracking-wide disabled:opacity-60"
          >
            {saving ? "Guardando…" : "Guardar cambios"}
          </button>
          {saved && <span className="text-sm text-green-600 flex items-center gap-1.5">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
            Guardado
          </span>}
        </div>
      </form>

      {/* Motivos de reunión */}
      <section id="reuniones" className="scroll-mt-4 bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="text-sm font-semibold text-slate-700">Motivos de reunión</h2>
        <p className="text-xs text-slate-500 mt-1 mb-3">El cliente elige uno al solicitar una reunión desde su portal (bloques de 30 min, lunes a viernes 9:00–12:00 y 15:00–17:00, sin feriados).</p>
        <div className="flex flex-wrap gap-2">
          {MOTIVOS.map((m) => <span key={m} className="px-3 py-1 rounded-full bg-slate-100 text-xs font-medium text-slate-700">{m}</span>)}
        </div>
      </section>

      {/* Estados de unidades */}
      <section id="estados" className="scroll-mt-4 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <h2 className="text-sm font-semibold text-slate-700">Estados de unidades</h2>
        <div className="space-y-2">
          {statuses.map((s) => (
            <StatusRow key={s.id} status={s} onDelete={() => handleDeleteStatus(s.id)} onEdit={handleEditStatus} />
          ))}
        </div>
        <div className="flex gap-2 pt-1">
          <input
            type="color"
            value={newStatus.color}
            onChange={(e) => setNewStatus((f) => ({ ...f, color: e.target.value }))}
            className="w-10 h-9 flex-shrink-0 rounded border border-slate-200 cursor-pointer p-0.5"
          />
          <input
            type="text"
            placeholder="Nombre del estado"
            value={newStatus.name}
            onChange={(e) => setNewStatus((f) => ({ ...f, name: e.target.value }))}
            className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300"
          />
          <button
            onClick={handleAddStatus}
            disabled={addingStatus || !newStatus.name}
            className="btn-brand h-9 px-5 rounded-full text-sm font-semibold disabled:opacity-60"
          >
            Agregar
          </button>
        </div>
      </section>

      {/* Integraciones */}
      <section id="integraciones" className="scroll-mt-4 bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="text-sm font-semibold text-slate-700 mb-3">Integraciones</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {(integraciones.length ? integraciones : [{ name: "Cargando…", ok: false, detail: "" }]).map((i) => (
            <div key={i.name} className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-start justify-between gap-2">
                <p className="font-heading font-semibold text-navy text-sm">{i.name}</p>
                {i.detail && <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${i.ok ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-700"}`}>{i.ok ? "Conectado" : "Pendiente"}</span>}
              </div>
              <p className="text-xs text-slate-500 mt-2">{i.detail}</p>
            </div>
          ))}
          <div className="rounded-xl border border-slate-200 p-4">
            <div className="flex items-start justify-between gap-2">
              <p className="font-heading font-semibold text-navy text-sm">Videollamada</p>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-brand/10 text-brand">Teams</span>
            </div>
            <p className="text-xs text-slate-500 mt-2">El asesor envía el link de la reunión al confirmar la solicitud del cliente.</p>
          </div>
        </div>
      </section>
      </div>
    </div>
  );
}

function StatusRow({
  status, onDelete, onEdit,
}: {
  status: Status;
  onDelete: () => void;
  onEdit: (id: string, name: string, color: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(status.name);
  const [color, setColor] = useState(status.color);

  function save() {
    onEdit(status.id, name, color);
    setEditing(false);
  }

  if (editing) {
    return (
      <div className="flex items-center gap-2">
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-8 h-8 rounded border border-slate-200 cursor-pointer p-0.5" />
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="flex-1 px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-slate-300" />
        <button onClick={save} className="text-xs px-3 py-1.5 bg-slate-800 text-white rounded-lg hover:bg-slate-700">Guardar</button>
        <button onClick={() => setEditing(false)} className="text-xs px-3 py-1.5 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50">Cancelar</button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 py-1">
      <div className="w-4 h-4 rounded-full flex-shrink-0" style={{ backgroundColor: status.color }} />
      <span className="flex-1 text-sm text-slate-700">{status.name}</span>
      <button onClick={() => setEditing(true)} className="text-xs text-slate-400 hover:text-slate-600 transition px-2 py-1 rounded hover:bg-slate-100">Editar</button>
      <button onClick={onDelete} className="text-xs text-red-400 hover:text-red-600 transition px-2 py-1 rounded hover:bg-red-50">Eliminar</button>
    </div>
  );
}
