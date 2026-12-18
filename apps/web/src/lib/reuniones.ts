// Agenda de reuniones del portal: bloques de 30 min en el horario hábil del asesor (hora de Chile).

export const MOTIVOS = [
  "Reunión inicial · evaluación de crédito",
  "Revisión de documentos",
  "Resultado de la evaluación",
  "Simulación de dividendo",
  "Firma de promesa o escritura",
  "Entrega de la propiedad",
  "Otro motivo",
] as const;

export const HORAS = ["09:00", "10:00", "11:00", "12:00", "15:00", "16:00", "17:00"] as const;
export const DURACION_MIN = 30;
export const PREFIJO_TAREA = "Reunión con";

const TZ = "America/Santiago";

/** Feriados nacionales de fecha fija en Chile (MM-DD): esos días no se agenda. */
export const FERIADOS_FIJOS = ["01-01", "05-01", "05-21", "06-29", "08-15", "09-18", "09-19", "10-12", "10-31", "11-01", "12-08", "12-25"];
export const esFeriado = (fecha: string) => FERIADOS_FIJOS.includes(fecha.slice(5));

/** Minutos que Santiago está detrás de UTC en un instante dado. */
function offsetMin(at: Date) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(at)
      .map((x) => [x.type, x.value])
  );
  const local = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
  return Math.round((at.getTime() - local) / 60000);
}

/** Instante de "AAAA-MM-DD HH:MM" en hora de Chile. */
export function santiago(fecha: string, hora: string) {
  const [y, m, d] = fecha.split("-").map(Number);
  const [hh, mm] = hora.split(":").map(Number);
  const guess = new Date(Date.UTC(y, m - 1, d, hh, mm));
  return new Date(guess.getTime() + offsetMin(guess) * 60000);
}

/** Fecha "AAAA-MM-DD" (en Chile) de un instante. */
export function ymd(at: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(at);
}

/** Lunes (AAAA-MM-DD) de la semana de una fecha. */
export function lunes(fecha: string) {
  const [y, m, d] = fecha.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  const dow = (t.getUTCDay() + 6) % 7;
  t.setUTCDate(t.getUTCDate() - dow);
  return t.toISOString().slice(0, 10);
}

export function sumarDias(fecha: string, n: number) {
  const [y, m, d] = fecha.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

export function cuandoLargo(at: Date) {
  const s = at.toLocaleString("es-CL", { timeZone: TZ, hourCycle: "h23", weekday: "long", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const fin = new Date(at.getTime() + DURACION_MIN * 60000).toLocaleTimeString("es-CL", { timeZone: TZ, hourCycle: "h23", hour: "2-digit", minute: "2-digit" });
  return `${s.charAt(0).toUpperCase()}${s.slice(1).replace(",", " ·")} a ${fin}`;
}
