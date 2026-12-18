// Se usa en el navegador y en el servidor: sin imports del servidor.

/** Reglas de la clave del cliente: mínimo 10 caracteres, una mayúscula y un número. */
export function passwordChecks(pwd: string) {
  return {
    largo: pwd.length >= 10,
    mayuscula: /[A-ZÁÉÍÓÚÑ]/.test(pwd),
    numero: /\d/.test(pwd),
  };
}

export function isStrongPassword(pwd: string) {
  const c = passwordChecks(pwd);
  return c.largo && c.mayuscula && c.numero && pwd.length <= 200;
}
