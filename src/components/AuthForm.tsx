"use client";
import { useState } from "react";
import { call, messageOf } from "@/lib/client";

export function AuthForm({ back }: { back: string | null }) {
  const [mode, setMode] = useState<"ingresar" | "registro">("ingresar");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { role } = await call<{ role: string }>(`/api/auth/${mode}`, "POST", Object.fromEntries(new FormData(e.currentTarget)));
      // Carga completa: la cabecera y el caché del router deben enterarse de la sesión nueva.
      location.assign(back ?? (role === "staff" ? "/erp" : "/cuenta"));
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={mode === "ingresar"} onClick={() => setMode("ingresar")}>
          Ingresar
        </button>
        <button type="button" role="tab" aria-selected={mode === "registro"} onClick={() => setMode("registro")}>
          Crear cuenta
        </button>
      </div>
      <form onSubmit={submit}>
        {mode === "registro" && (
          <label className="field">
            <span>Nombre o razón social</span>
            <input className="input on-white" name="name" autoComplete="name" required minLength={2} />
          </label>
        )}
        <label className="field">
          <span>Correo</span>
          <input className="input on-white" name="email" type="email" autoComplete="username" required />
        </label>
        <label className="field">
          <span>Contraseña{mode === "registro" && " (mínimo 8 caracteres)"}</span>
          <input
            className="input on-white"
            name="password"
            type="password"
            required
            minLength={mode === "registro" ? 8 : undefined}
            autoComplete={mode === "registro" ? "new-password" : "current-password"}
          />
        </label>
        {error && (
          <p className="note bad" role="alert">
            {error}
          </p>
        )}
        <button className="btn" disabled={busy}>
          {busy ? "Un momento…" : mode === "registro" ? "Crear cuenta" : "Ingresar"}
        </button>
      </form>
    </div>
  );
}
