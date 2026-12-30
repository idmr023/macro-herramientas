import { describe, expect, it } from "vitest";
import { advise, series, type ProductInsight } from "@/lib/analytics";
import { checkPassword, hashPassword } from "@/lib/password";
import { parseProduct } from "@/lib/product-input";
import { quoteShipping, REGIONS } from "@/lib/shipping";
import { isDoc, isEmail, isPhone } from "@/lib/validate";

describe("datos del cliente", () => {
  it("documento", () => {
    expect(isDoc("45678912")).toBe(true);
    expect(isDoc("20100070970")).toBe(true);
    expect(isDoc("20100070971")).toBe(false);
    expect(isDoc("123")).toBe(false);
  });
  it("celular y correo", () => {
    expect(isPhone("+51 987 654 321")).toBe(true);
    expect(isPhone("014567890")).toBe(false);
    expect(isEmail("a@b.pe")).toBe(true);
    expect(isEmail("a@b")).toBe(false);
  });
  it("la contraseña se guarda cifrada con sal", async () => {
    const [a, b] = await Promise.all([hashPassword("clave-larga"), hashPassword("clave-larga")]);
    expect(a).not.toBe(b);
    expect(await checkPassword("clave-larga", a)).toBe(true);
    expect(await checkPassword("clave-corta", a)).toBe(false);
  });
});

describe("envío", () => {
  it("Lima es gratis desde S/ 800", () => {
    expect(quoteShipping("lima", 10, 79999)!.cents).toBe(2900);
    expect(quoteShipping("lima", 10, 80000)!.cents).toBe(0);
  });
  it("cubre los 24 departamentos y rechaza lo desconocido", () => {
    expect(new Set(REGIONS.map((r) => r.id)).size).toBe(24);
    expect(quoteShipping("marte", 1, 1)).toBeNull();
  });
});

describe("edición de productos", () => {
  it("convierte soles a céntimos sin errores de decimales", () => expect(parseProduct({ price: "1150.29", cost: 0.29 })).toEqual({ cols: ["price_cents", "cost_cents"], values: [115029, 29] }));
  it.each([{ price: -1 }, { price: "abc" }, { category: "Otra" }, { model_url: "javascript:alert(1).glb" }, { model_url: "//malo.com/x.glb" }, { reorder_point: 1.5 }])("rechaza %o", (d) =>
    expect(() => parseProduct(d)).toThrow(),
  );
});

describe("Toma de Decisiones", () => {
  const base: ProductInsight = { id: 1, name: "X", short_name: "X", slug: "x", sku: "X", stock: 50, reorder_point: 5, price_cents: 10000, cost_cents: 6000, units: 30, revenue: 300000, profit: 120000, units30: 10, views: 0, idle: 1, never: false, coverage: 150, tied: 300000 };
  const none = { waiting: 0, review: 0, late: 0, misses: 0 };
  it("no inventa consejos cuando todo va bien", () => expect(advise([base], [], none, 90)).toEqual([]));
  it("pide reponer lo que se acaba, con cantidad", () => {
    const [a] = advise([{ ...base, stock: 3, coverage: 9 }], [], none, 90);
    expect(a).toMatchObject({ level: "urgente", title: "Repón X: quedan 3" });
    expect(a.detail).toContain("Pide 12 ");
  });
  it("señala lo que se queda y hasta dónde bajar", () => {
    const [a] = advise([{ ...base, idle: 60, units30: 0, coverage: null }], [], none, 90);
    expect(a.title).toContain("no se vende hace 60 días");
    expect(a.detail).toContain("70");
  });
  it("la serie incluye los días sin ventas y usa la hora de Lima", () => {
    const at = Date.parse("2026-12-30T03:00:00Z"); // en Lima todavía es 29
    const s = series([{ day: "2026-12-29", revenue: 500, orders: 1 }], 30, at);
    expect(s).toHaveLength(30);
    expect(s.at(-1)).toMatchObject({ start: "2026-12-29", revenue: 500 });
    expect(s[0].revenue).toBe(0);
    expect(series([], 90, at)).toHaveLength(12);
  });
});
