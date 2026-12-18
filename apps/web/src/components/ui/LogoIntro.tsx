"use client";

import { useLayoutEffect, useState } from "react";
import { usePathname } from "next/navigation";

const FLAG = "mv-intro";

/** Logo que se construye en tres trazos sobre el fondo de la marca. */
export function LogoBuild({ opening = false }: { opening?: boolean }) {
  return (
    <div className={`mv-intro ${opening ? "mv-intro--open" : ""}`} role="status" aria-label="Ingresando">
      <span className="mv-intro__half mv-intro__half--l" />
      <span className="mv-intro__half mv-intro__half--r" />
      <div className="mv-intro__logo">
        {[0, 1, 2].map((i) => (
          <img key={i} src="/brand/mv-isotipo-blanco.png" alt="" className={`mv-intro__piece mv-intro__piece--${i}`} />
        ))}
        <span className="mv-intro__shine" />
      </div>
      <span className="mv-intro__bar" />
    </div>
  );
}

/** Marca que se usa justo antes de entrar: la siguiente pantalla se abre desde el logo. */
export function markIntro() {
  try { sessionStorage.setItem(FLAG, "1"); } catch {}
}

/**
 * Va en el layout raíz: si se acaba de iniciar sesión, al llegar a la nueva pantalla
 * el fondo del logo se abre en dos y deja ver la plataforma.
 */
export default function IntroOpen() {
  const pathname = usePathname();
  const [show, setShow] = useState(false);

  // useLayoutEffect: se cubre la pantalla antes de pintarla, sin parpadeo.
  useLayoutEffect(() => {
    let flag = false;
    try { flag = sessionStorage.getItem(FLAG) === "1"; } catch {}
    if (!flag || pathname === "/login") return;
    try { sessionStorage.removeItem(FLAG); } catch {}
    // eslint-disable-next-line react-hooks/set-state-in-effect -- debe mostrarse antes del primer pintado
    setShow(true);
    const off = setTimeout(() => setShow(false), 1100);
    return () => clearTimeout(off);
  }, [pathname]);

  return show ? <LogoBuild opening /> : null;
}
