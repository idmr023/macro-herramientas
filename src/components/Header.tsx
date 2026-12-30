import Link from "next/link";
import type { User as Person } from "@/lib/types";
import { CartLink } from "./Cart";
import { Hex } from "./Emblem";
import { Gear, User, Wrench } from "./Icons";

export function Header({ user }: { user: Person | null }) {
  return (
    <header className="header">
      <div className="wrap">
        <Link href="/" className="brand">
          <Hex />
          <span>
            Macro
            <br />
            Herramientas
          </span>
        </Link>
        <nav className="row" style={{ gap: "inherit", flexWrap: "nowrap" }} aria-label="Principal">
          <Link href="/#catalogo" className="nav-link" aria-label="Catálogo">
            <Wrench />
            <span className="t">Catálogo</span>
          </Link>
          <Link href="/#cobertura" className="nav-link text-only">
            Envíos
          </Link>
          {user?.role === "staff" && (
            <Link href="/erp" className="nav-link" aria-label="ERP">
              <Gear />
              <span className="t">ERP</span>
            </Link>
          )}
          <Link href={user ? "/cuenta" : "/ingresar"} className="nav-link" aria-label={user ? "Mi cuenta" : "Ingresar"}>
            <User />
            <span className="t">{user ? "Mi cuenta" : "Ingresar"}</span>
          </Link>
          <CartLink />
        </nav>
      </div>
    </header>
  );
}
