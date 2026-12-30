/**
 * QR interoperable peruano (estándar EMVCo "Merchant-Presented Mode").
 * El QR de cobro de Yape o Plin es un texto TLV: 2 dígitos de etiqueta + 2 de longitud + valor.
 * A partir del QR estático del negocio armamos uno con monto: 01=12 (dinámico), 54=monto, 63=CRC nuevo.
 */
export type Field = { tag: string; value: string };

export function crc16(text: string): string {
  let crc = 0xffff;
  for (const byte of new TextEncoder().encode(text)) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function parseEmv(payload: string): Field[] {
  const text = payload.trim();
  const fields: Field[] = [];
  let i = 0;
  while (i < text.length) {
    const head = /^(\d{2})(\d{2})$/.exec(text.slice(i, i + 4));
    if (!head) throw new Error("El contenido no parece un QR de cobro (formato EMV).");
    const size = Number(head[2]);
    const value = text.slice(i + 4, i + 4 + size);
    if (value.length !== size) throw new Error("El contenido del QR está incompleto.");
    fields.push({ tag: head[1], value });
    i += 4 + size;
  }
  const last = fields.at(-1);
  if (fields[0]?.tag !== "00" || last?.tag !== "63") throw new Error("El contenido no parece un QR de cobro (formato EMV).");
  if (crc16(text.slice(0, -4)) !== last.value.toUpperCase()) throw new Error("El código de control del QR no coincide: vuelve a leerlo.");
  return fields;
}

const encode = ({ tag, value }: Field) => tag + String(value.length).padStart(2, "0") + value;

export function emvWithAmount(payload: string, amountCents: number): string {
  if (!Number.isInteger(amountCents) || amountCents <= 0) throw new Error("Monto inválido.");
  const fields = parseEmv(payload)
    .filter((f) => f.tag !== "54" && f.tag !== "63")
    .map((f) => (f.tag === "01" ? { tag: "01", value: "12" } : f));
  const amount: Field = { tag: "54", value: (amountCents / 100).toFixed(2) };
  const at = fields.findIndex((f) => Number(f.tag) > 54);
  fields.splice(at === -1 ? fields.length : at, 0, amount);
  const body = fields.map(encode).join("") + "6304";
  return body + crc16(body);
}

export const merchantName = (payload: string) => parseEmv(payload).find((f) => f.tag === "59")?.value ?? "";

/** Divide el total en operaciones que respeten el tope de la billetera. */
export function splitAmount(totalCents: number, maxPerOperationCents: number): number[] {
  const parts: number[] = [];
  for (let rest = totalCents; rest > 0; rest -= maxPerOperationCents) parts.push(Math.min(rest, maxPerOperationCents));
  return parts;
}
