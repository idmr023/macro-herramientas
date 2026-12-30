"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const LINKS = [
  ["pedidos", "Pedidos"],
  ["inventario", "Inventario"],
  ["decisiones", "Toma de Decisiones"],
  ["usuarios", "Usuarios"],
  ["chatbot", "Chatbot"],
  ["ajustes", "Ajustes"],
] as const;

export function ErpNav({ badges }: { badges: Partial<Record<string, number>> }) {
  const path = usePathname();
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    // En pantallas angostas el menú se desliza: deja a la vista la sección actual.
    const on = nav.current?.querySelector<HTMLElement>("[aria-current]");
    if (on) nav.current!.scrollLeft = on.offsetLeft - nav.current!.offsetLeft - 24;
  }, [path]);
  return (
    <nav ref={nav} className="erp-nav" aria-label="ERP">
      {LINKS.map(([id, label]) => (
        <Link key={id} href={`/erp/${id}`} aria-current={path.startsWith(`/erp/${id}`) ? "page" : undefined}>
          {label}
          {badges[id] ? <span className="count">{badges[id]}</span> : null}
        </Link>
      ))}
    </nav>
  );
}
