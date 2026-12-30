"use client";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { call, messageOf } from "@/lib/client";
import { emvWithAmount, merchantName } from "@/lib/emv";
import type { Settings } from "@/lib/settings";

type Note = { tone: string; text: string } | null;

/** Lee el QR de una foto o captura en el propio navegador: la imagen no se sube a ningún lado. */
async function readQr(file: File) {
  const { default: jsQR } = await import("jsqr");
  const bitmap = await createImageBitmap(file);
  // Las capturas grandes se leen mejor reducidas; se prueban varios tamaños.
  for (const side of [900, 1400, 600]) {
    const k = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bitmap.width * k);
    c.height = Math.round(bitmap.height * k);
    const x = c.getContext("2d")!;
    x.drawImage(bitmap, 0, 0, c.width, c.height);
    const found = jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
    if (found?.data) return found.data.trim();
  }
  throw new Error("No encontramos un QR en esa imagen. Prueba con una captura más nítida, sin recortar los bordes.");
}

function useSave() {
  const router = useRouter();
  const [note, setNote] = useState<Note>(null);
  const [busy, setBusy] = useState(false);
  const save = async (data: Partial<Settings>, done = "Guardado.") => {
    setBusy(true);
    setNote(null);
    try {
      await call("/api/erp/ajustes", "PATCH", data);
      setNote({ tone: "ok", text: done });
      router.refresh();
    } catch (e) {
      setNote({ tone: "bad", text: messageOf(e) });
    }
    setBusy(false);
  };
  return { note, setNote, busy, save };
}
const Message = ({ note }: { note: Note }) =>
  note && (
    <p className={`note ${note.tone}`} role="status">
      {note.text}
    </p>
  );

export function WalletSettings({ id, name, settings }: { id: "yape" | "plin"; name: string; settings: Settings }) {
  const { note, setNote, busy, save } = useSave();
  const saved = settings[`${id}_emv`];
  const [code, setCode] = useState(saved);
  const [op, setOp] = useState(settings[`${id}_max_op`]);
  const [day, setDay] = useState(settings[`${id}_max_day`]);
  const [test, setTest] = useState("");

  let merchant = "";
  let problem = "";
  if (code.trim()) {
    try {
      merchant = merchantName(code) || "sin nombre";
    } catch (e) {
      problem = messageOf(e);
    }
  }
  const good = Boolean(code.trim()) && !problem;
  useEffect(() => {
    if (!good) return setTest("");
    QRCode.toString(emvWithAmount(code, 100), { type: "svg", margin: 2 }).then(setTest);
  }, [code, good]);

  return (
    <form
      className="tile setting"
      onSubmit={(e) => {
        e.preventDefault();
        save({ [`${id}_emv`]: code.trim(), [`${id}_max_op`]: op, [`${id}_max_day`]: day });
      }}
    >
      <div className="row between">
        <h2 className="h3">{name}</h2>
        <span className={`tag ${saved ? "ok" : "warn"}`}>{saved ? "Cobrando de verdad" : "QR de prueba"}</span>
      </div>
      <label className="field">
        <span>Sube la imagen de tu QR de cobro de {name}</span>
        <input
          id={`${id}-imagen`}
          className="input"
          type="file"
          accept="image/*"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            setNote(null);
            try {
              setCode(await readQr(file));
            } catch (err) {
              setNote({ tone: "bad", text: messageOf(err) });
            }
          }}
        />
      </label>
      <label className="field">
        <span>Contenido del QR (se llena solo al subir la imagen)</span>
        <textarea id={`${id}-codigo`} className="input mono small" rows={3} value={code} onChange={(e) => setCode(e.target.value)} spellCheck={false} />
      </label>
      {problem && <p className="note bad">{problem}</p>}
      {good && (
        <div className="row" style={{ alignItems: "start", flexWrap: "nowrap" }}>
          <div style={{ width: 150, flex: "none", background: "#fff" }} role="img" aria-label="QR de S/ 1.00" dangerouslySetInnerHTML={{ __html: test }} />
          <p className="small">
            A nombre de <b>{merchant}</b>. Este QR pide <b>S/ 1.00</b>: escanéalo con otro celular y confirma que el nombre y el monto salgan bien antes de guardar.
          </p>
        </div>
      )}
      <div className="form-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
        <label className="field">
          <span>Tope por operación S/</span>
          <input id={`${id}-op`} className="input mono" type="number" min={1} required value={op} onChange={(e) => setOp(e.target.value)} />
        </label>
        <label className="field">
          <span>Tope por día S/</span>
          <input id={`${id}-dia`} className="input mono" type="number" min={1} required value={day} onChange={(e) => setDay(e.target.value)} />
        </label>
      </div>
      <Message note={note} />
      <button className="btn" style={{ justifySelf: "start" }} disabled={busy || Boolean(problem)}>
        {busy ? "Guardando…" : `Guardar ${name}`}
      </button>
    </form>
  );
}

export function ContactSettings({ settings }: { settings: Settings }) {
  const { note, busy, save } = useSave();
  return (
    <form
      className="tile setting"
      onSubmit={(e) => {
        e.preventDefault();
        save(Object.fromEntries(new FormData(e.currentTarget)) as Partial<Settings>);
      }}
    >
      <h2 className="h3">Contacto</h2>
      <label className="field">
        <span>WhatsApp que atiende a los clientes</span>
        <input className="input mono" name="whatsapp" type="tel" required defaultValue={settings.whatsapp} />
      </label>
      <label className="field">
        <span>Usuario de Instagram</span>
        <input className="input" name="instagram" required defaultValue={settings.instagram} />
      </label>
      <Message note={note} />
      <button className="btn" style={{ justifySelf: "start" }} disabled={busy}>
        Guardar contacto
      </button>
    </form>
  );
}

export function AiSettings({ enabled, hasKey }: { enabled: boolean; hasKey: boolean }) {
  const { note, busy, save } = useSave();
  return (
    <section className="tile setting">
      <div className="row between">
        <h2 className="h3">IA del chatbot</h2>
        <span className={`tag ${hasKey && enabled ? "ok" : "off"}`}>{hasKey ? (enabled ? "Encendida" : "Apagada") : "Sin clave"}</span>
      </div>
      {hasKey ? (
        <>
          <p>El cliente puede elegir entre conversar con IA o usar respuestas rápidas. Cada mensaje con IA consume saldo de tu cuenta de Anthropic.</p>
          <Message note={note} />
          <button type="button" className="btn line" style={{ justifySelf: "start" }} disabled={busy} onClick={() => save({ ai_enabled: enabled ? "0" : "1" }, enabled ? "IA apagada: el chat usa la base de conocimiento." : "IA encendida.")}>
            {enabled ? "Apagar IA" : "Encender IA"}
          </button>
        </>
      ) : (
        <p>
          El chat ya funciona con la base de conocimiento. Para sumar IA, agrega <code>ANTHROPIC_API_KEY</code> a las variables del servidor y reinícialo.
        </p>
      )}
    </section>
  );
}

export function DemoSettings({ count }: { count: number }) {
  const router = useRouter();
  const [note, setNote] = useState<Note>(null);
  const [busy, setBusy] = useState(false);
  if (!count && !note) return null;
  return (
    <section id="demo" className="tile setting">
      <h2 className="h3">Historial de demostración</h2>
      <p>Hay {count} pedidos inventados para que el portal de decisiones tenga qué mostrar. Tus pedidos, clientes y productos reales no se tocan.</p>
      <Message note={note} />
      <button
        type="button"
        className="btn danger"
        style={{ justifySelf: "start" }}
        disabled={busy || !count}
        onClick={async () => {
          if (!confirm(`¿Borrar los ${count} pedidos de demostración? No se puede deshacer.`)) return;
          setBusy(true);
          try {
            const { orders } = await call<{ orders: number }>("/api/erp/demo", "DELETE");
            setNote({ tone: "ok", text: `Se borraron ${orders} pedidos de demostración.` });
            router.refresh();
          } catch (e) {
            setNote({ tone: "bad", text: messageOf(e) });
          }
          setBusy(false);
        }}
      >
        Borrar demostración
      </button>
    </section>
  );
}
