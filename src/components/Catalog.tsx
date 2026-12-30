"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { int, money, moneyShort } from "@/lib/format";
import type { Product } from "@/lib/types";
import type { Crane } from "@/three/crane";
import { AddButton } from "./Cart";
import { ArrowLeft, ArrowRight, Rotate, Search } from "./Icons";
import "./catalog.css";

const SORTS = {
  ventas: "Más vendidos",
  az: "Nombre: A a Z",
  za: "Nombre: Z a A",
  menor: "Precio: menor a mayor",
  mayor: "Precio: mayor a menor",
} as const;
type Sort = keyof typeof SORTS;

const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const byName = (a: Product, b: Product) => a.name.localeCompare(b.name, "es");
const COMPARE: Record<Sort, (a: Product, b: Product) => number> = {
  ventas: (a, b) => b.sold - a.sold || byName(a, b),
  az: byName,
  za: (a, b) => byName(b, a),
  menor: (a, b) => a.price_cents - b.price_cents,
  mayor: (a, b) => b.price_cents - a.price_cents,
};

export function Catalog({ products }: { products: Product[] }) {
  const router = useRouter();
  const top = useMemo(() => Math.ceil(Math.max(...products.map((p) => p.price_cents), 0) / 10000) * 100, [products]);
  const [sort, setSort] = useState<Sort>("ventas");
  const [cat, setCat] = useState("");
  const [grade, setGrade] = useState("");
  const [max, setMax] = useState(top);
  const [query, setQuery] = useState("");
  const [focusId, setFocusId] = useState<number | null>(products[0]?.id ?? null);
  const [more, setMore] = useState(false);
  const [mode, setMode] = useState<"loading" | "crane" | "flat">("loading");

  const canvas = useRef<HTMLCanvasElement>(null);
  const tags = useRef(new Map<number, HTMLElement>());
  const crane = useRef<Crane | null>(null);
  const restored = useRef(false);

  const term = useDeferredValue(query);
  const list = useMemo(() => {
    const words = plain(term).split(/\s+/).filter(Boolean);
    return products
      .filter((p) => {
        const hay = plain(`${p.name} ${p.sku} ${p.category} ${p.grade} ${p.capacity} ${p.build} ${p.description}`);
        return (!cat || p.category === cat) && (!grade || p.grade === grade) && p.price_cents <= max * 100 && words.every((w) => hay.includes(w));
      })
      .sort(COMPARE[sort]);
  }, [products, cat, grade, max, term, sort]);

  const ids = useMemo(() => list.map((p) => p.id), [list]);
  const idsRef = useRef(ids);
  idsRef.current = ids;
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const focus = (focusId !== null && list.find((p) => p.id === focusId)) || list[0] || null;
  const position = focus ? list.indexOf(focus) : -1;
  const count = (key: "category" | "grade", value: string) => products.filter((p) => p[key] === value).length;

  // Los filtros viven en la URL: se pueden compartir y sobreviven al volver de una ficha.
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const s = q.get("orden");
    if (s && s in SORTS) setSort(s as Sort);
    setCat(q.get("linea") ?? "");
    setGrade(q.get("grado") ?? "");
    setQuery(q.get("q") ?? "");
    const m = Number(q.get("hasta"));
    if (m > 0 && m < top) setMax(m);
    restored.current = true;
  }, [top]);
  useEffect(() => {
    if (!restored.current) return;
    const q = new URLSearchParams();
    if (sort !== "ventas") q.set("orden", sort);
    if (cat) q.set("linea", cat);
    if (grade) q.set("grado", grade);
    if (max < top) q.set("hasta", String(max));
    if (term) q.set("q", term);
    const url = location.pathname + (q.size ? `?${q}` : "") + location.hash;
    if (url !== location.pathname + location.search + location.hash) history.replaceState(history.state, "", url);
  }, [sort, cat, grade, max, term, top]);

  useEffect(() => {
    let off = false;
    let made: Crane | null = null;
    (async () => {
      try {
        const { createCrane } = await import("@/three/crane");
        if (off || !canvas.current) return;
        made = createCrane(canvas.current, tags.current, {
          onFocus: setFocusId,
          onOpen: (id) => openRef.current(id),
          onReady: () => !off && setMode("crane"),
        });
        crane.current = made;
        const last = Number(sessionStorage.getItem("macro-ultimo"));
        await made.load(products.map((p) => ({ id: p.id, kind: p.model_kind, url: p.model_url })), idsRef.current, last || undefined);
      } catch (error) {
        // Sin WebGL el catálogo sigue completo en una tira de fotos.
        console.warn("Vista 3D no disponible:", error);
        if (!off) setMode("flat");
      }
    })();
    return () => {
      off = true;
      crane.current = null;
      made?.dispose();
    };
  }, [products]);

  useEffect(() => {
    crane.current?.setOrder(ids);
  }, [ids]);

  const open = async (id: number) => {
    const p = byId.get(id);
    if (!p) return;
    sessionStorage.setItem("macro-ultimo", String(id));
    router.prefetch(`/equipo/${p.slug}`);
    await crane.current?.open(id);
    router.push(`/equipo/${p.slug}`);
  };
  const openRef = useRef(open);
  openRef.current = open;

  const step = (delta: number) => {
    if (mode === "crane") crane.current?.move(delta);
    else setFocusId(list[Math.min(Math.max(position + delta, 0), list.length - 1)]?.id ?? null);
  };
  const jump = (index: number) => (mode === "crane" ? crane.current?.go(index) : setFocusId(list[index].id));
  const reset = () => {
    setCat("");
    setGrade("");
    setMax(top);
    setQuery("");
  };
  const loops = mode === "crane" && list.length >= 8; // igual que LOOP_FROM en crane.ts
  const filtered = Boolean(cat || grade || query || max < top);
  const tick = (p: Product) => (sort === "az" || sort === "za" ? p.short_name[0] : sort === "ventas" ? `${p.sold}` : int(p.price_cents / 100));

  return (
    <div className="crane">
      <div className="wrap crane-filters">
        <div className="chips" role="group" aria-label="Línea de equipos">
          <button type="button" aria-pressed={!cat} onClick={() => setCat("")}>
            Todo <span>{products.length}</span>
          </button>
          {[...new Set(products.map((p) => p.category))].sort((a, b) => a.localeCompare(b, "es")).map((c) => (
            <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(cat === c ? "" : c)}>
              {c} <span>{count("category", c)}</span>
            </button>
          ))}
        </div>
        <div className="crane-controls">
          <label className="field find">
            <span>Buscar</span>
            <span className="find-box">
              <Search />
              <input id="buscar" className="input" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rotomartillo, 2400W, MH-INV-250" autoComplete="off" />
            </span>
          </label>
          <label className="field">
            <span>Ordenar</span>
            <select id="orden" className="input" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              {Object.entries(SORTS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="btn line more" aria-expanded={more} onClick={() => setMore(!more)}>
            {more ? "Menos filtros" : "Más filtros"}
          </button>
          <label className="field extra" data-open={more}>
            <span>Exigencia</span>
            <select id="grado" className="input" value={grade} onChange={(e) => setGrade(e.target.value)}>
              <option value="">Todas</option>
              {[...new Set(products.map((p) => p.grade))].map((g) => (
                <option key={g} value={g}>
                  {g} ({count("grade", g)})
                </option>
              ))}
            </select>
          </label>
          <label className="field range extra" data-open={more}>
            <span>
              Hasta <b className="mono">{moneyShort(max * 100)}</b>
            </span>
            <input id="hasta" type="range" min={300} max={top} step={50} value={max} onChange={(e) => setMax(Number(e.target.value))} />
          </label>
        </div>
      </div>

      <div
        className="crane-stage"
        data-mode={mode}
        role="group"
        aria-label="Catálogo en puente grúa. Usa las flechas para mover la viga y Enter para abrir el equipo."
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") step(1);
          else if (e.key === "ArrowLeft") step(-1);
          else if (e.key === "Home") jump(0);
          else if (e.key === "End") jump(list.length - 1);
          else if (e.key === "Enter" && focus && e.target === e.currentTarget) open(focus.id);
          else return;
          e.preventDefault();
        }}
      >
        <canvas ref={canvas} aria-hidden="true" />
        {products.map((p) => (
          <div
            key={p.id}
            className="hang-tag"
            data-on="0"
            aria-hidden="true"
            ref={(el) => {
              if (el) tags.current.set(p.id, el);
              else tags.current.delete(p.id);
            }}
          >
            <b>{p.short_name}</b>
            <span className="mono">{moneyShort(p.price_cents)}</span>
          </div>
        ))}
        {mode !== "crane" && (
          <ol className="strip">
            {list.map((p) => (
              <li key={p.id}>
                <Link href={`/equipo/${p.slug}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/productos/${p.model_kind}.webp`} alt="" width={480} height={480} loading="lazy" />
                  {p.name}, {money(p.price_cents)}
                </Link>
              </li>
            ))}
          </ol>
        )}
        {!list.length && (
          <div className="crane-empty">
            <p className="h3">Ningún equipo cuelga con esos filtros</p>
            <button type="button" className="btn sm" onClick={reset}>
              Quitar filtros
            </button>
          </div>
        )}
        <button type="button" className="crane-arrow left" onClick={() => step(-1)} disabled={!loops && position <= 0} aria-label="Equipo anterior">
          <ArrowLeft size={24} />
        </button>
        <button type="button" className="crane-arrow right" onClick={() => step(1)} disabled={position < 0 || (!loops && position >= list.length - 1)} aria-label="Equipo siguiente">
          <ArrowRight size={24} />
        </button>
      </div>

      <div className="wrap">
        {focus && (
          <div className="pendant" aria-live="polite">
            <div className="pendant-main">
              <p className="small muted">
                <span className="mono">{focus.sku}</span>, {focus.grade.toLowerCase()}
              </p>
              <h3 className="pendant-name">
                <Link href={`/equipo/${focus.slug}`}>{focus.name}</Link>
              </h3>
              <p className="mono small muted">
                {focus.capacity}, {focus.weight_kg} kg
              </p>
            </div>
            <div className="pendant-price">
              <p className="price">{money(focus.price_cents)}</p>
              <p className="small" style={{ color: focus.stock ? "var(--green)" : "var(--red)" }}>
                {focus.stock ? (focus.stock <= 5 ? `Quedan ${focus.stock} en Lima` : "En stock, Lima") : "Agotado"}
              </p>
            </div>
            <div className="pendant-actions">
              <button type="button" className="btn" onClick={() => open(focus.id)}>
                Ver en 3D <Rotate />
              </button>
              <AddButton id={focus.id} name={focus.short_name} stock={focus.stock} className="btn line" label="Agregar" />
            </div>
          </div>
        )}
        {list.length > 1 && (
          <div className="rail" role="group" aria-label={`Posición en la viga. Orden: ${SORTS[sort]}`}>
            {list.map((p, i) => (
              <button key={p.id} type="button" onClick={() => jump(i)} aria-current={i === position} aria-label={p.short_name} title={p.name}>
                <i />
                <span className="mono">{tick(p)}</span>
              </button>
            ))}
          </div>
        )}
        <div className="rail-foot small muted">
          <span>
            {sort === "ventas" ? "Unidades vendidas en 90 días" : sort === "az" || sort === "za" ? "Inicial del equipo" : "Precio en soles"}
          </span>
          <span>
            {list.length} de {products.length} equipos
            {filtered && (
              <>
                {" "}
                <button type="button" className="link" onClick={reset}>
                  Quitar filtros
                </button>
              </>
            )}
          </span>
        </div>
      </div>
    </div>
  );
}
