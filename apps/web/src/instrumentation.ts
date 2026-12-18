// Se ejecuta una vez al iniciar el servidor (ver node_modules/next/dist/docs/01-app/02-guides/instrumentation.md).
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.DISABLE_TASK_REMINDERS === "1") return;
  const { sendDueTaskReminders } = await import("./lib/task-reminders");
  const run = () =>
    sendDueTaskReminders()
      .then((n) => { if (n) console.log(`[recordatorios] ${n} correo(s) de tareas enviados`); })
      .catch((e) => console.error("[recordatorios] error:", e));
  // Revisa cada 5 minutos si hay recordatorios de tareas por enviar.
  setInterval(run, 5 * 60 * 1000);
  setTimeout(run, 20 * 1000);
  console.log("[recordatorios] activos (cada 5 min)");
}
