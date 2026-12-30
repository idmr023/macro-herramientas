"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { call, messageOf } from "@/lib/client";
import { REGIONS } from "@/lib/shipping";
import type { User } from "@/lib/types";
import { useCart } from "./Cart";

export function LogoutButton({ className = "btn ghost" }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={() => call("/api/auth/salir", "POST").finally(() => location.assign("/"))}>
      Salir
    </button>
  );
}

export function RepeatButton({ items }: { items: { id: number; qty: number }[] }) {
  const { set } = useCart();
  const router = useRouter();
  return (
    <button
      type="button"
      className="btn ghost sm"
      style={{ marginLeft: -14 }}
      onClick={() => {
        items.forEach((i) => set(i.id, i.qty));
        router.push("/pedido");
      }}
    >
      Pedir lo mismo
    </button>
  );
}

export function ProfileForm({ user }: { user: User }) {
  const router = useRouter();
  const [state, setState] = useState<{ tone: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setState(null);
    try {
      await call("/api/perfil", "PATCH", Object.fromEntries(new FormData(e.currentTarget)));
      setState({ tone: "ok", text: "Datos guardados." });
      router.refresh();
    } catch (err) {
      setState({ tone: "bad", text: messageOf(err) });
    }
    setBusy(false);
  };
  return (
    <form className="tile stack" onSubmit={submit}>
      <h2 className="h3">Mis datos</h2>
      <label className="field">
        <span>Nombre o razón social</span>
        <input className="input" name="name" required minLength={2} defaultValue={user.name} autoComplete="name" />
      </label>
      <label className="field">
        <span>DNI o RUC</span>
        <input className="input mono" name="doc" inputMode="numeric" defaultValue={user.doc} />
      </label>
      <label className="field">
        <span>Celular</span>
        <input className="input mono" name="phone" type="tel" defaultValue={user.phone} autoComplete="tel-national" />
      </label>
      <label className="field">
        <span>Departamento</span>
        <select className="input" name="region" defaultValue={user.region}>
          <option value="">Sin elegir</option>
          {REGIONS.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Dirección</span>
        <input className="input" name="address" defaultValue={user.address} autoComplete="street-address" />
      </label>
      {state && (
        <p className={`note ${state.tone}`} role="status">
          {state.text}
        </p>
      )}
      <button className="btn" disabled={busy}>
        {busy ? "Guardando…" : "Guardar datos"}
      </button>
    </form>
  );
}

export function PasswordForm() {
  const [state, setState] = useState<{ tone: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setState(null);
    try {
      await call("/api/perfil/clave", "PATCH", Object.fromEntries(new FormData(form)));
      form.reset();
      setState({ tone: "ok", text: "Contraseña cambiada. Cerramos tus otras sesiones." });
    } catch (err) {
      setState({ tone: "bad", text: messageOf(err) });
    }
    setBusy(false);
  };
  return (
    <details className="tile">
      <summary>Cambiar contraseña</summary>
      <form className="stack" style={{ marginTop: 16 }} onSubmit={submit}>
        <label className="field">
          <span>Contraseña actual</span>
          <input className="input" name="current" type="password" required autoComplete="current-password" />
        </label>
        <label className="field">
          <span>Contraseña nueva (mínimo 8 caracteres)</span>
          <input className="input" name="next" type="password" required minLength={8} autoComplete="new-password" />
        </label>
        {state && (
          <p className={`note ${state.tone}`} role="status">
            {state.text}
          </p>
        )}
        <button className="btn line" disabled={busy}>
          {busy ? "Cambiando…" : "Cambiar contraseña"}
        </button>
      </form>
    </details>
  );
}
