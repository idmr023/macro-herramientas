import { beforeAll, describe, expect, it } from "vitest";
import "./db";
import { addProduct } from "./db";
import { CATALOGO, PREGUNTAS } from "../db/catalogo";
import { all, run } from "@/lib/db";
import { answerFromKb } from "@/lib/chatbot";

beforeAll(async () => {
  for (const p of CATALOGO) await addProduct({ sku: p.sku, name: p.name, short_name: p.short, category: p.category, description: p.description, model_kind: p.kind });
  for (const k of PREGUNTAS) await run("INSERT INTO kb (question, keywords, answer, quick) VALUES (?, ?, ?, ?)", [k.q, k.k, k.a, k.quick ? 1 : 0]);
});

describe("chatbot sin IA", () => {
  it("'Deseo comprar' lleva por línea hasta los equipos", async () => {
    const a = await answerFromKb("Deseo comprar");
    expect(a.options!.length).toBeGreaterThan(4);
    expect((await answerFromKb(a.options![0].send!)).skus!.length).toBeGreaterThan(0);
  });
  it("'Necesito más ayuda' ofrece WhatsApp", async () => expect((await answerFromKb("Necesito más ayuda")).whatsapp).toBe(true));
  it.each([
    ["cuanto demora el envio a cusco?", /Lima y Callao entregamos/],
    ["aceptan yape", /Yape, Plin y tarjeta/],
    ["dan factura?", /RUC/],
    ["¿tienen garantía?", /garantía/i],
  ])("%s", async (q, re) => expect((await answerFromKb(q)).text).toMatch(re));
  it.each([
    ["cuanto cuesta el generador", "MH-GEN-7500"],
    ["quiero un esmeril", "MH-AMO-2400"],
    ["algo para levantar un motor", "MH-TEC-3T"],
    ["tienes taladro para concreto", "MH-ROT-1500"],
  ])("%s → %s", async (q, sku) => expect((await answerFromKb(q)).skus).toContain(sku));
  it("lo que no sabe lo admite y lo guarda para el staff", async () => {
    expect((await answerFromKb("venden cemento?")).whatsapp).toBe(true);
    expect(await all("SELECT text FROM chat_misses")).toEqual([{ text: "venden cemento?" }]);
  });
});
