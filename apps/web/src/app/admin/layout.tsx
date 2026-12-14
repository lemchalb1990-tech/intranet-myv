import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getRolePermissions } from "@/lib/authz";
import AdminShell from "@/components/layout/AdminShell";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user || user.role === "CLIENT") redirect("/login");

  const permissions = [...(await getRolePermissions(user.role))];

  return (
    <AdminShell user={{ name: user.name, role: user.role }} permissions={permissions}>
      {children}
    </AdminShell>
  );
}
