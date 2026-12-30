"use client";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

export type Line = { id: number; qty: number };
type Cart = {
  lines: Line[];
  ready: boolean;
  count: number;
  qtyOf: (id: number) => number;
  set: (id: number, qty: number) => void;
  add: (id: number, name: string, qty?: number) => void;
  clear: () => void;
};

const Context = createContext<Cart | null>(null);
const KEY = "macro-pedido";
const MAX = 99;

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<Line[]>([]);
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const read = () => {
      try {
        const saved = JSON.parse(localStorage.getItem(KEY) ?? "[]");
        if (Array.isArray(saved)) setLines(saved.filter((l) => Number.isInteger(l?.id) && Number.isInteger(l?.qty) && l.qty > 0));
      } catch {
        /* guardado ilegible: se empieza de cero */
      }
    };
    read();
    setReady(true);
    const sync = (e: StorageEvent) => e.key === KEY && read();
    addEventListener("storage", sync);
    return () => removeEventListener("storage", sync);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem(KEY, JSON.stringify(lines));
  }, [lines, ready]);

  const set = useCallback((id: number, qty: number) => {
    const next = Math.min(Math.max(Math.trunc(qty), 0), MAX);
    setLines((now) => {
      const rest = now.filter((l) => l.id !== id);
      if (!next) return rest;
      return now.some((l) => l.id === id) ? now.map((l) => (l.id === id ? { id, qty: next } : l)) : [...now, { id, qty: next }];
    });
  }, []);

  const add = useCallback((id: number, name: string, qty = 1) => {
    setLines((now) => {
      const found = now.find((l) => l.id === id);
      return found ? now.map((l) => (l.id === id ? { id, qty: Math.min(l.qty + qty, MAX) } : l)) : [...now, { id, qty }];
    });
    setToast(name);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 3800);
  }, []);

  const value = useMemo<Cart>(
    () => ({
      lines,
      ready,
      count: lines.reduce((n, l) => n + l.qty, 0),
      qtyOf: (id) => lines.find((l) => l.id === id)?.qty ?? 0,
      set,
      add,
      clear: () => setLines([]),
    }),
    [lines, ready, set, add],
  );

  return (
    <Context.Provider value={value}>
      {children}
      <div aria-live="polite">
        {toast && (
          <div className="toast">
            <span>{toast} está en tu pedido</span>
            <Link href="/pedido" onClick={() => setToast(null)}>
              Ver pedido
            </Link>
          </div>
        )}
      </div>
    </Context.Provider>
  );
}

export function useCart() {
  const cart = useContext(Context);
  if (!cart) throw new Error("useCart necesita CartProvider");
  return cart;
}

export function CartLink() {
  const { count } = useCart();
  return (
    <Link href="/pedido" className="nav-link" aria-label={`Mi pedido, ${count} ${count === 1 ? "equipo" : "equipos"}`}>
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
        <path d="M5 4H3.500v14h13V4H15M7 2.500h6v3H7zM7 10h6M7 13.500h6" />
      </svg>
      <span className="t">Mi pedido</span>
      <span className="count">{count}</span>
    </Link>
  );
}

export function Stepper({ id, max, name }: { id: number; max: number; name: string }) {
  const { qtyOf, set } = useCart();
  const qty = qtyOf(id);
  return (
    <div className="stepper" role="group" aria-label={`Cantidad de ${name}`}>
      <button type="button" onClick={() => set(id, qty - 1)} aria-label={qty === 1 ? "Quitar" : "Uno menos"}>
        −
      </button>
      <output>{qty}</output>
      <button type="button" onClick={() => set(id, qty + 1)} disabled={qty >= max} aria-label="Uno más">
        +
      </button>
    </div>
  );
}

export function AddButton({ id, name, stock, className = "btn", label = "Agregar al pedido" }: { id: number; name: string; stock: number; className?: string; label?: string }) {
  const { qtyOf, add, ready } = useCart();
  if (!stock)
    return (
      <button type="button" className={className} disabled>
        Agotado
      </button>
    );
  if (ready && qtyOf(id)) return <Stepper id={id} max={stock} name={name} />;
  return (
    <button type="button" className={className} onClick={() => add(id, name)}>
      {label}
    </button>
  );
}
