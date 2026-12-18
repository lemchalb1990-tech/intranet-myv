import type { Metadata } from "next";
import { DM_Sans, Open_Sans } from "next/font/google";
import "./globals.css";
import IntroOpen from "@/components/ui/LogoIntro";

// Identidad de M&V Gestión Inteligente (myvgestion.cl), igual que la maqueta de la propuesta:
// DM Sans para títulos y Open Sans para el texto.
const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-dm-sans", weight: ["400", "500", "600", "700"] });
const openSans = Open_Sans({ subsets: ["latin"], variable: "--font-open-sans" });

export const metadata: Metadata = {
  title: "M&V Gestión Inteligente",
  description: "Plataforma de gestión de ventas y crédito hipotecario",
  icons: { icon: "/brand/mv-isotipo.png" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${dmSans.variable} ${openSans.variable} h-full`}>
      <body className="min-h-full antialiased">
        {children}
        <IntroOpen />
      </body>
    </html>
  );
}
