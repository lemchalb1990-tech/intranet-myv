// Guías rápidas de uso por perfil que se muestran en Capacitación, junto con los videos
// y documentos que MYV carga en la Biblioteca. Sin dependencias de servidor.
import type { StaffRole } from "@/lib/permissions";

export interface GuideSection {
  title: string;
  steps: string[];
}

const COMUNES: GuideSection = {
  title: "Para todos",
  steps: [
    "Ingresa con tu correo y clave, o con tu cuenta de Microsoft si está habilitada.",
    "El menú de la izquierda muestra solo lo que tu perfil puede usar. Si te falta algo, pídeselo al administrador (Perfiles y permisos).",
    "Cada correo que la plataforma envía a un cliente queda en la pestaña Correos de su ficha.",
    "Los datos personales del cliente son confidenciales: cada consulta del Estado de Situación queda registrada.",
  ],
};

const RESERVA: GuideSection = {
  title: "Cargar una pre-reserva",
  steps: [
    "Clientes → Nuevo cliente (RUT, nombre, correo, celular). El cliente recibe un correo con su clave.",
    "En la ficha del cliente, define el perfil del comprador (dependiente, independiente, etc.): de eso dependen los documentos que se le piden.",
    "Nueva pre-reserva: elige proyecto y unidad, completa precio, forma de pago, origen del cliente (medio de llegada y campaña) y el monto de la reserva.",
    "Al guardar se piden al cliente los documentos de la 1.ª fase (Estado de Situación, cédula y comprobante de transferencia) y se avisa a la jefatura de ventas.",
    "Comparte el link del Estado de Situación desde la ficha (botón Estado de Situación → Enviar link) si el cliente no lo ha llenado.",
  ],
};

const EVALUADOR: GuideSection = {
  title: "Evaluador de crédito",
  steps: [
    "Elige al cliente para traer su renta, edad, perfil laboral y deudas desde el Estado de Situación (si tiene codeudor, se carga como complemento). DICOM se indica a mano.",
    "Por valor de la propiedad: ingresa el valor en UF y verás crédito, dividendo y si califica en cada tope de carga (25, 30 y 33 %), con la renta que falta si no califica.",
    "Las deudas de consumo se revisan contra el endeudamiento global (50 %): si lo superan, mandan sobre el tope hipotecario.",
    "Revisa las alertas: DICOM, edad al término del crédito (máximo 80 años), antigüedad laboral y bancarización.",
    "Pie: bono pie, monto al contado, cuotas y cuotón. Si es para invertir, ingresa el arriendo para ver el desembolso mensual y la rentabilidad.",
    "Cuánto puede comprar con su renta: precio máximo por tope. Imprime o guarda el reporte en PDF para la reunión.",
  ],
};

const OPERACION: GuideSection = {
  title: "Gestión de la operación",
  steps: [
    "Reservas: abre la pre-reserva, registra la reserva en la inmobiliaria (vía, fechas y UF del día) y envía el procedimiento de reserva: pide los documentos de la 2.ª fase según tipo de entrega y perfil.",
    "Revisa cada documento en la ficha del cliente → Documentos: Aprobar u Observar (el cliente recibe el aviso y puede reemplazarlo).",
    "Comparte la promesa, la oferta u otros documentos con el botón Compartir promesa / oferta: el cliente los ve en su portal.",
    "En la unidad avanza los pasos del proceso y cambia el estado; el cliente ve el avance general.",
    "Si el cliente desiste: Solicitar devolución con los datos bancarios, imprime el formulario y márcala como devuelta cuando se transfiera.",
  ],
};

const GUIDES: Record<StaffRole | "EXECUTIVE", GuideSection[]> = {
  ADMIN: [
    COMUNES,
    {
      title: "Administración",
      steps: [
        "Equipo: crea usuarios y asígnales un perfil. Perfiles y permisos: ajusta lo que puede hacer cada perfil (Restablecer vuelve a los valores sugeridos).",
        "Configuración: identidad, correo de salida, datos bancarios de la reserva y correos que reciben el aviso de pre-reserva.",
        "Notificaciones: edita el texto de los correos automáticos. Requisitos: documentos por fase, tipo de entrega y perfil.",
        "Biblioteca: sube o reemplaza videos y guías; al marcar perfiles en Capacitación, el contenido aparece aquí para ese equipo.",
        "Registro de accesos: ingresos, consentimientos y consultas de datos personales.",
      ],
    },
    OPERACION,
    EVALUADOR,
  ],
  OPERATOR: [COMUNES, OPERACION, RESERVA, EVALUADOR],
  SALES_ADVISOR: [COMUNES, RESERVA, EVALUADOR],
  SALES_MANAGER: [
    COMUNES,
    {
      title: "Seguimiento comercial",
      steps: [
        "Recibes un correo por cada pre-reserva nueva. Revísala en Reservas.",
        "Relación de ventas: todas las ventas con su origen y estado de reserva; exporta a Excel.",
        "Marketing: origen de los clientes cerrados por medio de llegada y campaña, con filtro de fechas.",
      ],
    },
    RESERVA,
    EVALUADOR,
  ],
  CREDIT_MANAGER: [
    COMUNES,
    {
      title: "Crédito hipotecario",
      steps: [
        "Revisa el Estado de Situación del cliente (ficha → Estado de Situación): el historial muestra cada cambio.",
        "Pide los requisitos desde la unidad (Pedir requisitos 1.ª / 2.ª fase) y revisa los documentos recibidos.",
        "Usa el Evaluador para estimar crédito y dividendo antes de enviar a las entidades.",
        "Avanza los pasos de la unidad a medida que avanza el crédito.",
      ],
    },
    EVALUADOR,
  ],
  DELIVERY: [
    COMUNES,
    {
      title: "Entrega",
      steps: [
        "Busca al cliente y abre su unidad para ver los pasos y documentos.",
        "Avanza los pasos de entrega; el cliente recibe el aviso y ve el estado general en su portal.",
      ],
    },
  ],
  MARKETING: [
    COMUNES,
    {
      title: "Origen de los clientes",
      steps: [
        "Marketing: clientes cerrados (con reserva registrada en la inmobiliaria) por medio de llegada y campaña.",
        "Filtra por fechas y exporta a Excel para cruzar con tus campañas.",
        "El origen lo registra el asesor en la pre-reserva: si falta, pídele que lo complete.",
      ],
    },
  ],
  EXECUTIVE: [COMUNES, RESERVA, OPERACION],
};

export function guidesFor(role: string): GuideSection[] {
  return GUIDES[role as StaffRole] ?? GUIDES.ADMIN;
}
