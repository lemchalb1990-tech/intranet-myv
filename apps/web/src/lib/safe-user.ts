/** Campos de User que se pueden incluir en respuestas: nunca la contraseña ni el OID de Microsoft. */
export const SAFE_USER_SELECT = {
  id: true,
  rut: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  createdAt: true,
  consentAt: true,
  lastLoginAt: true,
} as const;
