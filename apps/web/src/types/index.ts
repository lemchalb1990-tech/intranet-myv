import type { AnyRole } from "@/lib/permissions";
export type Role = AnyRole;
export type DocumentStatus = "PENDING" | "UPLOADED" | "APPROVED" | "REJECTED";

export interface UserSession {
  userId: string;
  role: Role;
  rut: string;
}

export interface ApiError {
  error: string;
}
