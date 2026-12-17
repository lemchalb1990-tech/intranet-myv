import { prisma } from "./db";

export async function getSettings() {
  let settings = await prisma.settings.findFirst();
  if (!settings) {
    settings = await prisma.settings.create({
      data: {
        platformName: "M&V Gestión Inteligente",
        primaryColor: "#0B55A0",
        accentColor: "#192D50",
        emailProvider: "smtp",
      },
    });
  }
  return settings;
}
