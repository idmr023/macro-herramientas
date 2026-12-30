import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import "@/components/shop.css";
import { currentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Ingresar" };

/** Solo rutas propias: evita que un enlace armado mande a otra web después de ingresar. */
const safe = (path: unknown) => (typeof path === "string" && /^\/(?![/\\])[\w\-/?=&%.#]*$/.test(path) ? path : null);

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ volver?: string }> }) {
  const back = safe((await searchParams).volver);
  const user = await currentUser();
  if (user) redirect(back ?? (user.role === "staff" ? "/erp" : "/cuenta"));
  return (
    <div className="wrap page auth">
      <div>
        <h1 className="h2" style={{ marginBottom: 24 }}>
          Entra a <b>tu cuenta</b>
        </h1>
        <AuthForm back={back} />
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/productos/tecle.webp" alt="" width={480} height={480} />
    </div>
  );
}
