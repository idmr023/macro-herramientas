import { describe, expect, it } from "vitest";
import { crc16, emvWithAmount, merchantName, parseEmv, splitAmount } from "@/lib/emv";

const f = (tag: string, v: string) => tag + String(v.length).padStart(2, "0") + v;
const sign = (body: string) => body + "6304" + crc16(body + "6304");
const QR = sign(f("00", "01") + f("01", "11") + f("39", "0f1e2d3c4b5a69788796a5b4c3d2e1f0") + f("52", "5251") + f("53", "604") + f("58", "PE") + f("59", "MACRO HERRAMIENTAS") + f("60", "Lima"));
const get = (qr: string, tag: string) => parseEmv(qr).find((x) => x.tag === tag)?.value;

describe("QR de Yape y Plin", () => {
  it("usa el CRC del estándar EMV (vector conocido)", () => expect(crc16("123456789")).toBe("29B1"));
  it("agrega el monto, lo vuelve dinámico y conserva la cuenta del negocio", () => {
    const qr = emvWithAmount(QR, 123450);
    expect(get(qr, "54")).toBe("1234.50");
    expect(get(qr, "01")).toBe("12");
    expect(get(qr, "39")).toBe(get(QR, "39"));
    expect(merchantName(qr)).toBe("MACRO HERRAMIENTAS");
    expect(parseEmv(qr).map((x) => x.tag)).toEqual(["00", "01", "39", "52", "53", "54", "58", "59", "60", "63"]);
  });
  it("reemplaza un monto anterior en vez de duplicarlo", () => expect(emvWithAmount(emvWithAmount(QR, 100), 2590)).toBe(emvWithAmount(QR, 2590)));
  it("rechaza lo que no es un QR de cobro, está cortado o alterado", () => {
    expect(() => parseEmv("https://example.com")).toThrow(/QR de cobro/);
    expect(() => parseEmv(QR.slice(0, -10))).toThrow();
    expect(() => parseEmv(QR.replace("MACRO", "MICRO"))).toThrow(/código de control/);
    expect(() => emvWithAmount(QR, 0)).toThrow();
  });
  it("divide según el tope por operación sin perder céntimos", () => {
    expect(splitAmount(151430, 50000)).toEqual([50000, 50000, 50000, 1430]);
    expect(splitAmount(50000, 50000)).toEqual([50000]);
    expect(splitAmount(0, 50000)).toEqual([]);
  });
});
