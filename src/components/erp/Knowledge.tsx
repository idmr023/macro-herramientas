"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { call, messageOf } from "@/lib/client";
import { dateTime } from "@/lib/format";
import type { KbEntry } from "@/lib/chatbot";

type Miss = { id: number; text: string; created_at: string };
type Editing = { entry?: KbEntry; miss?: Miss };

export function Knowledge({ kb, misses }: { kb: KbEntry[]; misses: Miss[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [error, setError] = useState("");
  const drop = async (url: string) => {
    setError("");
    try {
      await call(url, "DELETE");
      router.refresh();
    } catch (e) {
      setError(messageOf(e));
    }
  };
  return (
    <>
      <div className="erp-head">
        <div>
          <h1 className="h2">Chatbot</h1>
          <p className="muted">Estas respuestas usa el chat sin IA. Con IA, son la fuente de donde responde.</p>
        </div>
        <button type="button" className="btn" onClick={() => setEditing({})}>
          Agregar respuesta
        </button>
      </div>
      {error && <p className="note bad">{error}</p>}
      <div className="cols2" style={{ gridTemplateColumns: misses.length ? undefined : "minmax(0, 1fr)" }}>
        {misses.length > 0 && (
          <section>
            <h2 className="h3" style={{ marginBottom: 12 }}>
              No supo responder ({misses.length})
            </h2>
            <ul className="qa">
              {misses.map((m) => (
                <li key={m.id}>
                  <p>“{m.text}”</p>
                  <div className="row between">
                    <span className="small muted">{dateTime(m.created_at)}</span>
                    <span>
                      <button type="button" className="btn ghost sm" onClick={() => setEditing({ miss: m })}>
                        Responder
                      </button>
                      <button type="button" className="btn ghost sm" onClick={() => drop(`/api/erp/preguntas/${m.id}`)}>
                        Descartar
                      </button>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section>
          <h2 className="h3" style={{ marginBottom: 12 }}>
            Base de conocimiento ({kb.length})
          </h2>
          <ul className="qa">
            {kb.map((k) => (
              <li key={k.id} style={{ opacity: k.active ? 1 : 0.55 }}>
                <div className="row between" style={{ flexWrap: "nowrap", alignItems: "start" }}>
                  <div>
                    <b>{k.question}</b> {k.quick ? <span className="tag">Botón</span> : null} {!k.active && <span className="tag off">Apagada</span>}
                    <p className="small muted">{k.answer}</p>
                  </div>
                  <button type="button" className="btn ghost sm" onClick={() => setEditing({ entry: k })}>
                    Editar<span className="sr"> {k.question}</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
      {editing && <Editor {...editing} onClose={() => setEditing(null)} onDelete={drop} />}
    </>
  );
}

function Editor({ entry, miss, onClose, onDelete }: Editing & { onClose: () => void; onDelete: (url: string) => Promise<void> }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => dialog.current?.showModal(), []);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const f = new FormData(e.currentTarget);
    const data = { question: f.get("question"), keywords: f.get("keywords"), answer: f.get("answer"), quick: f.has("quick"), active: f.has("active"), miss: miss?.id };
    try {
      await (entry ? call(`/api/erp/respuestas/${entry.id}`, "PATCH", data) : call("/api/erp/respuestas", "POST", data));
      router.refresh();
      dialog.current?.close();
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };
  return (
    <dialog ref={dialog} className="drawer" onClose={onClose} aria-label="Respuesta del chatbot">
      <form onSubmit={submit}>
        <h2 className="h3">{entry ? "Editar respuesta" : "Agregar respuesta"}</h2>
        <label className="field">
          <span>Pregunta</span>
          <input className="input on-white" name="question" required minLength={4} maxLength={200} defaultValue={entry?.question ?? miss?.text} />
        </label>
        <label className="field">
          <span>Respuesta</span>
          <textarea className="input on-white" name="answer" required minLength={4} maxLength={900} rows={6} defaultValue={entry?.answer} />
        </label>
        <label className="field">
          <span>Palabras clave: cómo más lo podrían preguntar, separadas por espacios</span>
          <input className="input on-white" name="keywords" maxLength={300} defaultValue={entry?.keywords ?? miss?.text.replace(/[¿?¡!.,]/g, "")} />
        </label>
        <label className="check">
          <input type="checkbox" name="quick" defaultChecked={Boolean(entry?.quick)} /> Mostrar como botón al abrir el chat
        </label>
        <label className="check">
          <input type="checkbox" name="active" defaultChecked={entry ? Boolean(entry.active) : true} /> Activa
        </label>
        {error && (
          <p className="note bad" role="alert">
            {error}
          </p>
        )}
        <div className="foot">
          <button className="btn" disabled={busy}>
            {busy ? "Guardando…" : "Guardar respuesta"}
          </button>
          <button type="button" className="btn ghost" onClick={() => dialog.current?.close()}>
            Cancelar
          </button>
          {entry && (
            <button
              type="button"
              className="btn ghost"
              style={{ color: "var(--red)", marginLeft: "auto" }}
              onClick={async () => {
                if (!confirm("¿Borrar esta respuesta?")) return;
                await onDelete(`/api/erp/respuestas/${entry.id}`);
                dialog.current?.close();
              }}
            >
              Borrar
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
}
