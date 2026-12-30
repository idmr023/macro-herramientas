import type { Metadata } from "next";
import { Users } from "@/components/erp/Users";
import { listUsers } from "@/lib/analytics";
import { requireStaff } from "@/lib/auth";

export const metadata: Metadata = { title: "Usuarios" };

export default async function UsersPage() {
  await requireStaff();
  return (
    <>
      <div className="erp-head">
        <h1 className="h2">Usuarios</h1>
      </div>
      <Users users={await listUsers()} />
    </>
  );
}
