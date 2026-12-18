import { prisma } from "@/lib/db";
import { createActivationLink } from "@/lib/activation";
import { sendNewPasswordEmail, sendWelcomeEmail } from "@/lib/email";
import { formatRut } from "@/lib/rut";

/**
 * Crea un link de activación nuevo para el cliente y le envía el correo de bienvenida.
 * Devuelve el link para que el equipo también pueda copiarlo (por ejemplo, para WhatsApp).
 */
export async function sendClientWelcome(clientId: string, sentById?: string) {
  const client = await prisma.client.findUnique({
    where: { id: clientId },
    include: {
      user: { select: { id: true, name: true, email: true, rut: true, activatedAt: true, lastLoginAt: true } },
      executive: { select: { name: true } },
      projects: {
        take: 1,
        orderBy: { createdAt: "asc" },
        select: { unitNumber: true, type: true, name: true, proyecto: { select: { name: true, comuna: true } } },
      },
    },
  });
  if (!client) throw new Error("Cliente no encontrado");

  const { url, expiresAt } = await createActivationLink(client.user.id);
  const u = client.projects[0];
  const unidad = u
    ? [
        u.unitNumber ? `${u.type === "Casa" ? "Casa" : "Depto"} ${u.unitNumber}` : null,
        [u.proyecto?.name ?? u.name, u.proyecto?.comuna].filter(Boolean).join(", "),
      ].filter(Boolean).join(" · ")
    : null;

  // Si el correo falla, el link igual sirve: el equipo lo puede copiar y enviar por otro medio.
  let emailStatus = "SENT";
  try {
    // Si ya activó su cuenta, el correo es para crear una clave nueva (no la bienvenida).
    if (client.user.activatedAt || client.user.lastLoginAt) {
      emailStatus = await sendNewPasswordEmail(client.user.email, { name: client.user.name, url, expiresAt }, { clientId, sentById });
    } else emailStatus = await sendWelcomeEmail(
    client.user.email,
    {
      name: client.user.name,
      rut: client.user.rut ? formatRut(client.user.rut) : "",
      activationUrl: url,
      expiresAt,
      unidad,
      asesor: client.executive?.name ?? null,
    },
    { clientId, sentById }
    );
  } catch (e) {
    emailStatus = "FAILED";
    console.error("Correo de bienvenida:", e);
  }
  return { url, expiresAt, emailStatus };
}
