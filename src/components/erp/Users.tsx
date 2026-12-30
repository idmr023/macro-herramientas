"use client";
import { useState } from "react";
import type { UserRow } from "@/lib/analytics";
import { date, int, money } from "@/lib/format";
import { regionById } from "@/lib/shipping";

export function Users({ users }: { users: UserRow[] }) {
  const [role, setRole] = useState<"todos" | "cliente" | "staff">("todos");
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const list = users.filter((u) => (role === "todos" || u.role === role) && (!q || `${u.name} ${u.email} ${u.phone}`.toLowerCase().includes(q)));
  const n = (r: string) => users.filter((u) => u.role === r).length;
  return (
    <>
      <div className="row between" style={{ marginBottom: 12 }}>
        <div className="seg" role="group" aria-label="Rol">
          {(["todos", "cliente", "staff"] as const).map((r) => (
            <button key={r} type="button" aria-pressed={role === r} onClick={() => setRole(r)}>
              {r === "todos" ? `Todos (${users.length})` : r === "cliente" ? `Clientes (${n(r)})` : `Staff (${n(r)})`}
            </button>
          ))}
        </div>
        <input id="buscar-usuario" className="input on-white" style={{ width: "min(100%, 300px)" }} type="search" placeholder="Nombre, correo o celular" aria-label="Buscar usuario" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <div className="sheet">
        <table>
          <thead>
            <tr>
              <th>Usuario</th>
              <th>Rol</th>
              <th>Celular</th>
              <th>Departamento</th>
              <th className="r">Pedidos</th>
              <th className="r">Ha comprado</th>
              <th>Último pedido</th>
              <th>Se registró</th>
            </tr>
          </thead>
          <tbody>
            {list.map((u) => (
              <tr key={u.id}>
                <td>
                  <b>{u.name}</b>
                  <p className="small muted">
                    {u.email}
                    {u.is_demo ? " (demo)" : ""}
                  </p>
                </td>
                <td>
                  <span className={`tag ${u.role === "staff" ? "" : "off"}`}>{u.role === "staff" ? "Staff" : "Cliente"}</span>
                </td>
                <td className="mono small">{u.phone}</td>
                <td>{regionById(u.region)?.name.replace(" Metropolitana y Callao", "")}</td>
                <td className="r">{int(u.orders)}</td>
                <td className="r">{money(u.spent)}</td>
                <td>{u.last_order ? date(u.last_order) : "Sin pedidos"}</td>
                <td>{date(u.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && <p style={{ padding: 24 }}>Nadie coincide con la búsqueda.</p>}
      </div>
    </>
  );
}
