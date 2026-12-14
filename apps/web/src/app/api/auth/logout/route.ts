import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { logAccess } from "@/lib/access-log";

export async function POST() {
  const session = await getSession();
  if (session) await logAccess("LOGOUT", { userId: session.userId });
  const response = NextResponse.json({ ok: true });
  response.cookies.set("auth_token", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 0,
    path: "/",
  });
  return response;
}
