"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { BotReply } from "@/lib/chatbot";
import { messageOf } from "@/lib/client";
import { money } from "@/lib/format";
import { waLink } from "@/lib/settings-shared";
import type { Product } from "@/lib/types";
import { AddButton, useCart } from "./Cart";
import { Chat, Close, Send, WhatsApp } from "./Icons";
import "./chat.css";

type Message = { id: number; who: "yo" | "bot"; text: string; skus?: string[]; options?: BotReply["options"]; whatsapp?: boolean };
const START = ["Deseo comprar", "Necesito más ayuda"];

/** La IA marca equipos y el pase a WhatsApp con [[...]]; aquí se vuelven fichas y botones. */
export function readTags(raw: string) {
  const skus: string[] = [];
  let whatsapp = false;
  const text = raw
    .replace(/\[\[\s*([^[\]]+?)\s*\]\]/g, (_, tag: string) => {
      if (tag.toUpperCase() === "WHATSAPP") whatsapp = true;
      else if (!skus.includes(tag)) skus.push(tag);
      return "";
    })
    .replace(/\[\[?[^\]]*\]?$/, "") // etiqueta a medio llegar
    .replace(/[ \t]+\n/g, "\n")
    .trim();
  return { text, skus: skus.slice(0, 3), whatsapp };
}

export function ChatWidget({ whatsapp, ai, quick }: { whatsapp: string; ai: boolean; quick: string[] }) {
  const path = usePathname();
  const { lines } = useCart();
  const [open, setOpen] = useState(false);
  const [smart, setSmart] = useState(ai);
  const [log, setLog] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const next = useRef(1);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    if (!products.length)
      fetch("/api/catalogo")
        .then((r) => (r.ok ? r.json() : []))
        .then(setProducts)
        .catch(() => {});
    if (matchMedia("(min-width: 561px)").matches) input.current?.focus();
  }, [open, products.length]);
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [log, open]);
  useEffect(() => {
    // En el celular el chat tapa la página: al ir a una ficha se cierra solo.
    if (matchMedia("(max-width: 560px)").matches) setOpen(false);
  }, [path]);

  const cartText = () => {
    const rows = lines.flatMap((l) => {
      const p = products.find((x) => x.id === l.id);
      return p ? [`- ${l.qty} x ${p.name} (${p.sku})`] : [];
    });
    return rows.length ? `Hola Macro Herramientas, necesito ayuda con este pedido:\n${rows.join("\n")}` : "Hola Macro Herramientas, necesito ayuda para elegir un equipo.";
  };

  const send = async (text: string) => {
    const message = text.trim();
    if (!message || busy) return;
    setDraft("");
    setBusy(true);
    const history = log.filter((m) => m.text).map((m) => ({ role: m.who === "yo" ? "user" : "assistant", content: m.text }));
    const mine = next.current++;
    const reply = next.current++;
    setLog((l) => [...l, { id: mine, who: "yo", text: message }, { id: reply, who: "bot", text: "" }]);
    const update = (m: Partial<Message>) => setLog((l) => l.map((x) => (x.id === reply ? { ...x, ...m } : x)));
    try {
      const res = await fetch("/api/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message, ai: smart, history }) });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "No pude responder. Inténtalo otra vez.");
      if (res.headers.get("content-type")?.includes("application/json")) update((await res.json()) as BotReply);
      else {
        const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
        let raw = "";
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          raw += value;
          update(readTags(raw));
        }
        const end = readTags(raw);
        // Si respondió solo con una etiqueta, que no quede un globo vacío.
        update({ ...end, text: end.text || "Mira esto:" });
      }
    } catch (e) {
      update({ text: e instanceof TypeError ? "No hay conexión. Revisa tu internet e inténtalo otra vez." : messageOf(e), whatsapp: true });
    }
    setBusy(false);
  };

  const close = () => {
    setOpen(false);
    opener.current?.focus();
  };

  return (
    <>
      <button ref={opener} type="button" className="chat-open" aria-expanded={open} onClick={() => setOpen(!open)} data-hidden={open}>
        <Chat size={22} /> <span>¿Te ayudo?</span>
      </button>
      {open && (
        <section className="chat" aria-label="Asistente de Macro Herramientas" onKeyDown={(e) => e.key === "Escape" && close()}>
          <header>
            <b>Asistente Macro</b>
            {ai && (
              <div className="chat-mode" role="group" aria-label="Modo de respuesta">
                <button type="button" aria-pressed={smart} onClick={() => setSmart(true)}>
                  Con IA
                </button>
                <button type="button" aria-pressed={!smart} onClick={() => setSmart(false)}>
                  Rápido
                </button>
              </div>
            )}
            <button type="button" className="chat-close" onClick={close} aria-label="Cerrar chat">
              <Close />
            </button>
          </header>
          <div className="chat-log" ref={list} aria-live="polite">
            <div className="bubble">Hola. Dime qué trabajo vas a hacer o elige una opción.</div>
            <div className="chat-options">
              {START.map((o, i) => (
                <button key={o} type="button" className={i ? "" : "main"} onClick={() => send(o)}>
                  {o}
                </button>
              ))}
              {!log.length && quick.map((q) => (
                <button key={q} type="button" onClick={() => send(q)}>
                  {q}
                </button>
              ))}
            </div>
            {log.map((m) => (
              <div key={m.id} className="turn">
                <div className={`bubble ${m.who}`}>{m.text || <span className="typing" role="status" aria-label="Escribiendo" />}</div>
                {m.skus?.map((sku) => {
                  const p = products.find((x) => x.sku === sku);
                  return (
                    p && (
                      <div key={sku} className="chat-item">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={`/productos/${p.model_kind}.webp`} alt="" width={64} height={64} />
                        <div>
                          <Link href={`/equipo/${p.slug}`}>{p.short_name}</Link>
                          <span className="mono small">{money(p.price_cents)}</span>
                        </div>
                        <AddButton id={p.id} name={p.short_name} stock={p.stock} className="btn sm" label="Agregar" />
                      </div>
                    )
                  );
                })}
                {m.options && (
                  <div className="chat-options">
                    {m.options.map((o) => (
                      <button key={o.label} type="button" onClick={() => send(o.send ?? o.label)}>
                        {o.label}
                      </button>
                    ))}
                  </div>
                )}
                {m.whatsapp && (
                  <a className="btn green sm" href={waLink(whatsapp, cartText())} target="_blank" rel="noreferrer">
                    Hablar por WhatsApp <WhatsApp />
                  </a>
                )}
              </div>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(draft);
            }}
          >
            <input ref={input} id="chat-mensaje" className="input on-white" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Escribe tu pregunta" aria-label="Tu pregunta" maxLength={600} autoComplete="off" />
            <button className="btn" disabled={busy || !draft.trim()} aria-label="Enviar">
              <Send />
            </button>
          </form>
        </section>
      )}
    </>
  );
}
