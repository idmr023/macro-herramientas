"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { call, messageOf } from "@/lib/client";
import { int, moneyShort, plural } from "@/lib/format";
import type { StaffProduct } from "@/lib/products";
import { CATEGORIES, GRADES, MODEL_KINDS } from "@/lib/types";

type Quick = "price" | "cost" | "stock" | "reorder_point";
type Draft = Partial<Record<Quick, string>>;
const now = (p: StaffProduct): Record<Quick, number> => ({ price: p.price_cents / 100, cost: p.cost_cents / 100, stock: p.stock, reorder_point: p.reorder_point });

export function Inventory({ products, focus }: { products: StaffProduct[]; focus: number | null }) {
  const router = useRouter();
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const [query, setQuery] = useState("");
  const [only, setOnly] = useState<"todos" | "reponer">("todos");
  const [errors, setErrors] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<StaffProduct | "nuevo" | null>(null);

  useEffect(() => {
    if (focus) document.getElementById(`eq-${focus}`)?.scrollIntoView({ block: "center" });
  }, [focus]);

  const low = (p: StaffProduct) => p.active === 1 && p.stock <= p.reorder_point;
  const q = query.trim().toLowerCase();
  const list = products.filter((p) => (only === "todos" || low(p)) && (!q || `${p.name} ${p.sku} ${p.category}`.toLowerCase().includes(q)));
  const dirty = Object.keys(drafts).map(Number);

  const edit = (p: StaffProduct, key: Quick, value: string) =>
    setDrafts((all) => {
      const draft = { ...all[p.id], [key]: value };
      if (value !== "" && Number(value) === now(p)[key]) delete draft[key];
      const { [p.id]: _, ...rest } = all;
      return Object.keys(draft).length ? { ...rest, [p.id]: draft } : rest;
    });

  const save = async () => {
    setBusy(true);
    const failed: Record<number, string> = {};
    const left: Record<number, Draft> = {};
    for (const id of dirty) {
      const p = products.find((x) => x.id === id)!;
      const d = drafts[id];
      try {
        await call(`/api/erp/productos/${id}`, "PATCH", { ...d, ...(d.stock !== undefined ? { stock_from: p.stock } : {}) });
      } catch (e) {
        failed[id] = messageOf(e);
        left[id] = d;
      }
    }
    setErrors(failed);
    setDrafts(left);
    setBusy(false);
    router.refresh();
  };

  const cell = (p: StaffProduct, key: Quick, label: string, step = "1") => {
    const value = drafts[p.id]?.[key];
    return (
      <td className="r" data-label={label}>
        <input
          className={`input ${step === "1" ? "n" : ""}`}
          type="number"
          min={0}
          step={step}
          inputMode="decimal"
          aria-label={`${label} de ${p.short_name}`}
          data-dirty={value !== undefined}
          value={value ?? now(p)[key]}
          onChange={(e) => edit(p, key, e.target.value)}
          onFocus={(e) => e.target.select()}
        />
      </td>
    );
  };

  return (
    <>
      <div className="erp-head">
        <div>
          <h1 className="h2">Inventario</h1>
          <p className="muted">
            {plural(products.filter((p) => p.active).length, "equipo publicado", "equipos publicados")}, {plural(products.reduce((t, p) => t + p.stock, 0), "unidad", "unidades")},{" "}
            {moneyShort(products.reduce((t, p) => t + p.stock * p.cost_cents, 0))} al costo
          </p>
        </div>
        <button type="button" className="btn" onClick={() => setEditing("nuevo")}>
          Agregar equipo
        </button>
      </div>
      <div className="row between" style={{ marginBottom: 12 }}>
        <div className="seg" role="group" aria-label="Mostrar">
          <button type="button" aria-pressed={only === "todos"} onClick={() => setOnly("todos")}>
            Todos
          </button>
          <button type="button" aria-pressed={only === "reponer"} onClick={() => setOnly("reponer")}>
            Por reponer ({products.filter(low).length})
          </button>
        </div>
        <input id="buscar-equipo" className="input on-white" style={{ width: "min(100%, 300px)" }} type="search" placeholder="Buscar equipo o SKU" aria-label="Buscar equipo o SKU" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <div className="sheet inv">
        <table>
          <thead>
            <tr>
              <th>Equipo</th>
              <th className="r">Precio S/</th>
              <th className="r">Costo S/</th>
              <th className="r">Margen</th>
              <th className="r">Stock</th>
              <th className="r">Reponer en</th>
              <th className="r">Vendidos 90 días</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.map((p) => {
              const d = { ...now(p), ...drafts[p.id] };
              const price = Number(d.price);
              const margin = price ? Math.round(((price - Number(d.cost)) / price) * 100) : 0;
              return (
                <tr key={p.id} id={`eq-${p.id}`} data-focus={focus === p.id} data-off={!p.active}>
                  <td>
                    <div className="who">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/productos/${p.model_kind}.webp`} alt="" width={52} height={52} />
                      <div>
                        <b>{p.short_name}</b>
                        <p className="small muted">
                          <span className="mono">{p.sku}</span>
                          {!p.active && ", oculto"}
                        </p>
                        {low(p) && <span className={`tag ${p.stock ? "warn" : "bad"}`}>{p.stock ? "Por reponer" : "Agotado"}</span>}
                        {errors[p.id] && (
                          <p className="small" role="alert" style={{ color: "var(--red)" }}>
                            {errors[p.id]}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>
                  {cell(p, "price", "Precio S/", "0.01")}
                  {cell(p, "cost", "Costo S/", "0.01")}
                  <td className="r" data-label="Margen" style={margin < 10 ? { color: "var(--red)" } : undefined}>
                    {margin}%
                  </td>
                  {cell(p, "stock", "Stock")}
                  {cell(p, "reorder_point", "Reponer en")}
                  <td className="r" data-label="Vendidos en 90 días">{int(p.sold)}</td>
                  <td>
                    <button type="button" className="btn ghost sm" onClick={() => setEditing(p)}>
                      Editar<span className="sr"> {p.short_name}</span>
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!list.length && <p style={{ padding: 24 }}>{only === "reponer" && !q ? "Ningún equipo está por debajo de su punto de reposición." : "Ningún equipo coincide con la búsqueda."}</p>}
      </div>
      {dirty.length > 0 && (
        <div className="savebar">
          <span>{plural(dirty.length, "equipo con cambios", "equipos con cambios")} sin guardar</span>
          <span className="row">
            <button type="button" className="btn ghost sm" disabled={busy} onClick={() => setDrafts({})}>
              Descartar
            </button>
            <button type="button" className="btn sm" disabled={busy} onClick={save}>
              {busy ? "Guardando…" : "Guardar cambios"}
            </button>
          </span>
        </div>
      )}
      {editing && <Editor key={editing === "nuevo" ? 0 : editing.id} product={editing === "nuevo" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function Editor({ product: p, onClose }: { product: StaffProduct | null; onClose: () => void }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => dialog.current?.showModal(), []);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const data: Record<string, unknown> = Object.fromEntries(new FormData(e.currentTarget));
    data.active = data.active === "on";
    try {
      if (p) await call(`/api/erp/productos/${p.id}`, "PATCH", { ...data, stock_from: p.stock });
      else await call("/api/erp/productos", "POST", data);
      router.refresh();
      dialog.current?.close();
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };
  const field = (name: string, label: string, value: string | number | undefined, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="field">
      <span>{label}</span>
      <input className="input on-white" name={name} defaultValue={value} {...props} />
    </label>
  );
  const num = { type: "number", min: 0, required: true, inputMode: "decimal" } as const;

  return (
    <dialog ref={dialog} className="drawer" onClose={onClose} aria-label={p ? `Editar ${p.name}` : "Agregar equipo"}>
      <form onSubmit={submit}>
        <div className="row between">
          <h2 className="h3">{p ? "Editar equipo" : "Agregar equipo"}</h2>
          {p && (
            <Link href={`/equipo/${p.slug}`} target="_blank" className="small">
              Ver ficha en la tienda
            </Link>
          )}
        </div>
        {field("name", "Nombre", p?.name, { required: true, minLength: 3, maxLength: 120 })}
        <div className="form-grid">
          {field("short_name", "Nombre corto (cartel del catálogo)", p?.short_name, { required: true, maxLength: 28 })}
          {field("sku", "SKU", p?.sku, { required: true, maxLength: 30 })}
          <label className="field">
            <span>Línea</span>
            <select className="input on-white" name="category" defaultValue={p?.category}>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Exigencia</span>
            <select className="input on-white" name="grade" defaultValue={p?.grade}>
              {GRADES.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </label>
        </div>
        <label className="field">
          <span>Descripción</span>
          <textarea className="input on-white" name="description" required minLength={10} maxLength={600} defaultValue={p?.description} />
        </label>
        <div className="form-grid">
          {field("capacity", "Capacidad", p?.capacity, { maxLength: 80 })}
          {field("build", "Construcción", p?.build, { maxLength: 80 })}
        </div>
        <div className="form-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))" }}>
          {field("price", "Precio S/", p ? p.price_cents / 100 : undefined, { ...num, step: "0.01" })}
          {field("cost", "Costo S/", p ? p.cost_cents / 100 : undefined, { ...num, step: "0.01" })}
          {field("stock", "Stock", p?.stock ?? 0, num)}
          {field("reorder_point", "Reponer en", p?.reorder_point ?? 5, num)}
          {field("weight_kg", "Peso kg", p?.weight_kg, { ...num, step: "0.1" })}
          {field("warranty_months", "Garantía (meses)", p?.warranty_months ?? 12, num)}
        </div>
        <fieldset>
          <legend className="label" style={{ marginBottom: 6 }}>
            Modelo 3D
          </legend>
          <div className="kinds">
            {MODEL_KINDS.map((k) => (
              <label key={k} title={k}>
                <input type="radio" name="model_kind" value={k} defaultChecked={(p?.model_kind ?? "caja") === k} aria-label={k} />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/productos/${k}.webp`} alt="" width={84} height={84} loading="lazy" />
              </label>
            ))}
          </div>
        </fieldset>
        {field("model_url", "Modelo propio .glb (opcional, reemplaza al de arriba)", p?.model_url, { placeholder: "/modelos/mi-equipo.glb" })}
        <label className="check">
          <input type="checkbox" name="active" defaultChecked={p ? p.active === 1 : true} /> Publicado en la tienda
        </label>
        {error && (
          <p className="note bad" role="alert">
            {error}
          </p>
        )}
        <div className="foot">
          <button className="btn" disabled={busy}>
            {busy ? "Guardando…" : p ? "Guardar equipo" : "Agregar equipo"}
          </button>
          <button type="button" className="btn ghost" onClick={() => dialog.current?.close()}>
            Cancelar
          </button>
        </div>
      </form>
    </dialog>
  );
}
