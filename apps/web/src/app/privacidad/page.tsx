import type { Metadata } from "next";
import Link from "next/link";
import Credit from "@/components/ui/Credit";

export const metadata: Metadata = { title: "Privacidad y cookies · M&V Gestión Inteligente" };

// Versión inicial y simple: debe revisarla el área legal de M&V antes de considerarla definitiva.
const ACTUALIZADA = "18-12-2026";

const SECCIONES: { titulo: string; texto: string[] }[] = [
  {
    titulo: "1. Quién trata tus datos",
    texto: [
      "M&V Gestión Inteligente SpA (\"M&V\") es responsable de los datos personales que se tratan en esta plataforma, que usamos para gestionar tu crédito hipotecario y la compra de tu propiedad.",
    ],
  },
  {
    titulo: "2. Qué datos tratamos",
    texto: [
      "Datos de identificación y contacto: nombre, RUT, correo, teléfono y domicilio.",
      "Datos de tu Estado de Situación: ingresos, empleo, deudas, patrimonio y antecedentes del grupo familiar que nos entregas.",
      "Los documentos que subes (cédula, liquidaciones, certificados, etc.).",
      "Datos de uso de la plataforma: ingresos, cambios y la dirección IP, para seguridad y auditoría.",
    ],
  },
  {
    titulo: "3. Para qué los usamos",
    texto: [
      "Evaluar tu capacidad de crédito, preparar y presentar tu solicitud a las instituciones financieras, coordinar la reserva, la promesa, la escritura y la entrega, y avisarte del avance de tu operación.",
      "No usamos tus datos para publicidad ni los vendemos.",
    ],
  },
  {
    titulo: "4. Con quién los compartimos",
    texto: [
      "Solo con quienes participan en tu operación y con tu autorización: bancos, mutuarias y otras instituciones financieras, la inmobiliaria y la notaría.",
      "También con proveedores que nos prestan servicios técnicos (servidor y envío de correos), que solo pueden usarlos para ese fin.",
    ],
  },
  {
    titulo: "5. Base legal",
    texto: [
      "Tratamos tus datos con tu consentimiento, que entregas al activar tu cuenta, conforme a la Ley N° 19.628 sobre protección de la vida privada y la normativa que la reemplace o complemente (Ley N° 21.719).",
    ],
  },
  {
    titulo: "6. Cuánto tiempo los guardamos",
    texto: [
      "Mientras dure tu operación y luego el tiempo que exijan las obligaciones legales o se necesite para atender reclamos. Después los eliminamos o anonimizamos.",
    ],
  },
  {
    titulo: "7. Cómo los protegemos",
    texto: [
      "Conexión cifrada (HTTPS), claves guardadas de forma irreversible, acceso del equipo según su perfil (cada asesor ve solo a sus clientes), links personales que vencen y registro de accesos.",
    ],
  },
  {
    titulo: "8. Tus derechos",
    texto: [
      "Puedes pedir acceso, rectificación, eliminación u oposición al tratamiento de tus datos, y retirar tu consentimiento. Escríbenos por medio de tu asesor o en los canales de contacto de myvgestion.cl; te responderemos dentro de los plazos legales.",
    ],
  },
  {
    titulo: "9. Cookies",
    texto: [
      "Usamos solo cookies técnicas, necesarias para que la plataforma funcione:",
      "• auth_token: mantiene tu sesión iniciada (hasta 7 días o hasta que cierres sesión).",
      "• Cookie temporal del ingreso con Microsoft 365, solo para el equipo de M&V (se borra al terminar el ingreso).",
      "No usamos cookies de analítica, publicidad ni de terceros. Si bloqueas las cookies en tu navegador, no podrás iniciar sesión.",
    ],
  },
];

export default function PrivacidadPage() {
  return (
    <div className="min-h-screen bg-canvas">
      <header className="bg-white border-b-[3px] border-brand">
        <div className="max-w-3xl mx-auto px-6 h-16 flex items-center gap-3">
          <img src="/brand/mv-isotipo.png" alt="M&V" className="h-8 w-auto" />
          <span className="font-heading font-semibold text-navy">M&amp;V Gestión Inteligente</span>
        </div>
      </header>
      <main className="max-w-3xl mx-auto px-6 py-10">
        <h1 className="font-heading font-semibold text-navy text-[1.75rem]">Política de privacidad y cookies</h1>
        <p className="text-sm text-slate-500 mt-1">Actualizada el {ACTUALIZADA}</p>
        <div className="mt-8 space-y-6 bg-white rounded-xl border border-[#e3e8f0] px-6 py-6">
          {SECCIONES.map((s) => (
            <section key={s.titulo}>
              <h2 className="font-heading font-semibold text-navy text-[17px]">{s.titulo}</h2>
              {s.texto.map((t) => (
                <p key={t} className="mt-1.5 text-[14px] leading-relaxed text-[#1f2a3d]">{t}</p>
              ))}
            </section>
          ))}
        </div>
        <div className="mt-6 flex items-center justify-between">
          <Link href="/login" className="text-sm text-brand hover:underline">Volver a ingresar</Link>
          <Credit className="text-slate-400" />
        </div>
      </main>
    </div>
  );
}
