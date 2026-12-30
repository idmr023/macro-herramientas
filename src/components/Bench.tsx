"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { call } from "@/lib/client";
import { money } from "@/lib/format";
import type { Product } from "@/lib/types";
import type { Part } from "@/three/parts";
import type { Mode, Side, Viewer } from "@/three/viewer";
import { AddButton } from "./Cart";
import { ArrowLeft, ArrowRight, Close, Explode, Minus, Plus, Rotate, Ruler } from "./Icons";
import "./bench.css";

const MODES: { id: Mode; label: string; icon: React.ReactNode }[] = [
  { id: "girar", label: "Girar", icon: <Rotate /> },
  { id: "desarmar", label: "Desarmar", icon: <Explode /> },
  { id: "medidas", label: "Medidas", icon: <Ruler /> },
];
const SIDES: Side[] = ["ancho", "alto", "fondo"];

export function Bench({ product: p, parts }: { product: Product; parts: Part[] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const spots = useRef(new Map<string, HTMLElement>());
  const rulers = useRef(new Map<Side, HTMLElement>());
  const viewer = useRef<Viewer | null>(null);
  const section = useRef<HTMLElement>(null);
  const [mode, setMode] = useState<Mode>("girar");
  const [split, setSplit] = useState(100);
  const [part, setPart] = useState<string | null>(null);
  const [size, setSize] = useState<Record<Side, number> | null>(null);
  const [touched, setTouched] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    call("/api/vistas", "POST", { id: p.id }).catch(() => {});
  }, [p.id]);

  useEffect(() => {
    let off = false;
    let made: Viewer | null = null;
    import("@/three/viewer")
      .then(({ createViewer }) => {
        if (off || !canvas.current) return;
        made = createViewer(canvas.current, spots.current, rulers.current, { kind: p.model_kind, url: p.model_url }, { onReady: setSize, onTouch: () => setTouched(true) });
        viewer.current = made;
      })
      .catch((error) => {
        console.warn("Vista 3D no disponible:", error);
        if (!off) setFailed(true);
      });
    return () => {
      off = true;
      viewer.current = null;
      made?.dispose();
    };
  }, [p.model_kind, p.model_url]);

  const change = (next: Mode) => {
    setMode(next);
    setPart(null);
    setSplit(100);
    viewer.current?.setMode(next);
  };
  const show = (id: string | null) => {
    setPart(id);
    if (id && mode === "medidas") {
      setMode("girar");
      viewer.current?.setMode("girar");
    }
    viewer.current?.focus(id);
    if (id && section.current && section.current.getBoundingClientRect().bottom < innerHeight * 0.45) section.current.scrollIntoView();
  };
  const index = parts.findIndex((x) => x.id === part);
  const current = parts[index];
  const hop = (d: number) => show(parts[(index + d + parts.length) % parts.length].id);

  return (
    <>
      <section className="bench" ref={section} aria-label={`Vista 3D de ${p.name}`}>
        <div className="bench-info">
          <Link href="/#catalogo" className="back">
            <ArrowLeft /> Volver al puente grúa
          </Link>
          <p className="small muted">
            <span className="mono">{p.sku}</span>, {p.category.toLowerCase()}
          </p>
          <h1>{p.name}</h1>
          <p className="muted">{p.description}</p>
          <div className="bench-buy">
            <p className="price">{money(p.price_cents)}</p>
            <p className="small" style={{ color: p.stock ? "var(--green)" : "var(--red)" }}>
              {p.stock ? (p.stock <= 5 ? `Quedan ${p.stock} en almacén de Lima` : "En stock en almacén de Lima") : "Agotado por ahora"}
            </p>
            <div className="row">
              <AddButton id={p.id} name={p.short_name} stock={p.stock} />
              <Link href="/pedido" className="btn ghost">
                Ir a mi pedido
              </Link>
            </div>
          </div>
        </div>

        <div
          className="bench-stage"
          tabIndex={0}
          role="group"
          aria-label="Modelo 3D. Flechas para girar, más y menos para acercar o alejar."
          onKeyDown={(e) => {
            if (e.target !== e.currentTarget) return;
            const v = viewer.current;
            if (e.key === "ArrowLeft") v?.turn(-0.5);
            else if (e.key === "ArrowRight") v?.turn(0.5);
            else if (e.key === "ArrowUp") v?.turn(0, -0.35);
            else if (e.key === "ArrowDown") v?.turn(0, 0.35);
            else if (e.key === "+" || e.key === "=") v?.zoom(1);
            else if (e.key === "-") v?.zoom(-1);
            else return;
            e.preventDefault();
          }}
        >
          {failed ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/productos/${p.model_kind}.webp`} alt={p.name} width={480} height={480} />
          ) : (
            <canvas ref={canvas} aria-hidden="true" />
          )}
          {parts.map((x, i) => (
            <button
              key={x.id}
              type="button"
              className="spot"
              data-on="0"
              aria-pressed={part === x.id}
              aria-label={x.label}
              onClick={() => show(part === x.id ? null : x.id)}
              ref={(el) => {
                if (el) spots.current.set(x.id, el);
                else spots.current.delete(x.id);
              }}
            >
              <b>{i + 1}</b>
              {mode === "desarmar" && <span>{x.label}</span>}
            </button>
          ))}
          {SIDES.map((s) => (
            <div
              key={s}
              className="ruler mono"
              data-on="0"
              ref={(el) => {
                if (el) rulers.current.set(s, el);
                else rulers.current.delete(s);
              }}
            >
              {size ? `${Math.round(size[s])} cm` : ""}
            </div>
          ))}

          {!failed && (
            <>
              <div className="bench-zoom">
                <button type="button" onClick={() => viewer.current?.zoom(1)} aria-label="Acercar">
                  <Plus />
                </button>
                <button type="button" onClick={() => viewer.current?.zoom(-1)} aria-label="Alejar">
                  <Minus />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPart(null);
                    viewer.current?.reset();
                  }}
                  aria-label="Volver a la vista inicial"
                >
                  <Rotate />
                </button>
              </div>
              {current && (
                <div className="part-card" aria-live="polite">
                  <button type="button" className="part-close" onClick={() => show(null)} aria-label="Cerrar">
                    <Close />
                  </button>
                  <p className="mono small muted">
                    {index + 1} de {parts.length}
                  </p>
                  <h2 className="h3">{current.label}</h2>
                  <p className="small">{current.text}</p>
                  <div className="row between">
                    <button type="button" className="btn ghost sm" onClick={() => hop(-1)} aria-label="Parte anterior">
                      <ArrowLeft />
                    </button>
                    <button type="button" className="btn ghost sm" onClick={() => hop(1)}>
                      Siguiente <ArrowRight />
                    </button>
                  </div>
                </div>
              )}
              <div className="bench-bar">
                {mode === "desarmar" && (
                  <label className="split">
                    <span className="small">Separación</span>
                    <input
                      id="separacion"
                      type="range"
                      min={0}
                      max={130}
                      value={split}
                      onChange={(e) => {
                        setSplit(Number(e.target.value));
                        viewer.current?.setSplit(Number(e.target.value) / 100);
                      }}
                    />
                  </label>
                )}
                {mode === "medidas" && <p className="small muted">Medidas aproximadas del modelo 3D</p>}
                {mode === "girar" && !touched && <p className="small muted">Arrastra para girar. Rueda o pellizca para acercar.</p>}
                <div className="modes" role="group" aria-label="Modo de vista">
                  {MODES.filter((m) => m.id !== "desarmar" || parts.length > 1).map((m) => (
                    <button key={m.id} type="button" aria-pressed={mode === m.id} onClick={() => change(m.id)}>
                      {m.icon}
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {parts.length > 0 && (
        <section className="wrap section parts">
          <h2 className="h2">
            Qué es <b>cada parte</b>
          </h2>
          <ol>
            {parts.map((x, i) => (
              <li key={x.id}>
                <button type="button" onClick={() => show(x.id)} aria-pressed={part === x.id} disabled={failed}>
                  <b className="mono">{i + 1}</b>
                  <span>
                    <strong>{x.label}</strong>
                    {x.text}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}
