import { describe, expect, it } from "vitest";
import { addProduct, buyer } from "./db";
import { all, one, run } from "@/lib/db";
import { insights } from "@/lib/analytics";
import { addPayment, amountDue, createOrder, HOLD_HOURS, orderFor, releaseExpired, reviewPayment, setStatus } from "@/lib/orders";

const stock = async (id: number) => (await one<{ stock: number }>("SELECT stock FROM products WHERE id = ?", [id]))!.stock;
const order = async (lines: { id: number; qty: number }[]) => {
  const { code, token } = await createOrder({ ...buyer, lines }, null);
  return { token, get: async () => (await orderFor(code, null, token))!, code };
};

describe("stock", () => {
  it("cien compradores a la vez no venden más de lo que hay", async () => {
    const id = await addProduct({ stock: 7 });
    const results = await Promise.allSettled(Array.from({ length: 100 }, () => createOrder({ ...buyer, lines: [{ id, qty: 1 }] }, null)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(7);
    expect(await stock(id)).toBe(0);
  });
  it("si un equipo no alcanza, no se descuenta ninguno", async () => {
    const [a, b] = [await addProduct(), await addProduct({ stock: 1 })];
    await expect(createOrder({ ...buyer, lines: [{ id: a, qty: 2 }, { id: b, qty: 2 }] }, null)).rejects.toThrow(/Solo quedan 1/);
    expect(await stock(a)).toBe(10);
  });
  it("anular devuelve el stock una sola vez", async () => {
    const id = await addProduct();
    const o = await (await order([{ id, qty: 3 }])).get();
    expect(await stock(id)).toBe(7);
    await setStatus(o.id, "anulado", null);
    await setStatus(o.id, "anulado", null);
    expect(await stock(id)).toBe(10);
    await expect(setStatus(o.id, "listo", null)).rejects.toThrow(/anulado/);
  });
  it("lo no pagado vence; lo que está en revisión se queda", async () => {
    const id = await addProduct();
    const [a, b] = [await order([{ id, qty: 1 }]), await order([{ id, qty: 1 }])];
    await addPayment((await b.get()).id, "yape", 5000, "111111", "en_revision");
    await run("UPDATE orders SET created_at = ? WHERE code IN (?, ?)", [new Date(Date.now() - (HOLD_HOURS + 1) * 36e5).toISOString(), a.code, b.code]);
    await releaseExpired();
    expect((await a.get()).status).toBe("anulado");
    expect((await b.get()).status).toBe("pedido");
    expect(await stock(id)).toBe(9);
  });
});

describe("cobro", () => {
  it("el precio sale de la base, con envío, y solo queda pagado al cubrir el total", async () => {
    const staff = (await run("INSERT INTO users (email, name, role, password_hash, created_at) VALUES ('s@example.com', 'Staff', 'staff', 'x', '2026-01-01')")).id;
    const id = await addProduct({ price_cents: 60000, weight_kg: 10 });
    const o = await order([{ id, qty: 1 }]);
    const first = await o.get();
    expect(first.total_cents).toBe(60000 + 2900);
    await addPayment(first.id, "yape", 50000, "200001", "en_revision");
    expect(amountDue(await o.get())).toBe(12900);
    await addPayment(first.id, "plin", 12900, "200002", "en_revision");
    const [p1, p2] = (await o.get()).payments;
    await reviewPayment(p1.id, true, staff);
    expect((await o.get()).payment_status).toBe("en_revision");
    await reviewPayment(p2.id, false, staff);
    expect((await o.get()).payment_status).toBe("pendiente");
    expect(amountDue(await o.get())).toBe(12900);
    await addPayment(first.id, "tarjeta", 12900, "mp-1", "aprobado");
    await addPayment(first.id, "tarjeta", 12900, "mp-1", "aprobado"); // aviso repetido de la pasarela
    expect((await o.get()).payment_status).toBe("pagado");
    expect((await o.get()).payments).toHaveLength(3);
  });
  it("un número de operación no sirve para dos pedidos", async () => {
    const id = await addProduct();
    const [a, b] = [await order([{ id, qty: 1 }]), await order([{ id, qty: 1 }])];
    await addPayment((await a.get()).id, "yape", 100, "333333", "en_revision");
    await expect(addPayment((await b.get()).id, "yape", 100, "333333", "en_revision")).rejects.toThrow(/ya fue registrado/);
  });
  it("sin enlace ni sesión no se ve el pedido ajeno", async () => {
    const o = await order([{ id: await addProduct(), qty: 1 }]);
    const user = { id: 999, email: "", name: "", phone: "", doc: "", region: "", address: "", role: "cliente" as const };
    expect(await orderFor(o.code, null)).toBeNull();
    expect(await orderFor(o.code, null, "otro-token")).toBeNull();
    expect(await orderFor(o.code, user)).toBeNull();
    expect(await orderFor(o.code, { ...user, role: "staff" })).not.toBeNull();
  });
});

describe("Toma de Decisiones con la base", () => {
  it("cuenta solo ventas pagadas y avisa de un pago que llegó tarde", async () => {
    await run("DELETE FROM payments");
    await run("UPDATE orders SET payment_status = 'pendiente'");
    const id = await addProduct({ price_cents: 90000, cost_cents: 50000 });
    const [paid, open, late] = [await order([{ id, qty: 2 }]), await order([{ id, qty: 1 }]), await order([{ id, qty: 1 }])];
    await addPayment((await paid.get()).id, "tarjeta", 180000, "mp-10", "aprobado");
    await setStatus((await late.get()).id, "anulado", null);
    await new Promise((r) => setTimeout(r, 5));
    await addPayment((await late.get()).id, "pagoefectivo", 90000, "mp-11", "aprobado");
    const d = await insights(30);
    expect(d.now).toEqual({ revenue: 180000, orders: 1, profit: 80000 });
    expect(d.series.reduce((t, b) => t + b.revenue, 0)).toBe(180000);
    expect(d.products.find((p) => p.id === id)).toMatchObject({ units: 2, stock: 7, tied: 350000 });
    expect(d.advice.some((a) => /anulado recibió un pago tarde/.test(a.title))).toBe(true);
    expect((await open.get()).payment_status).toBe("pendiente");
    expect((await all("SELECT id FROM stock_moves WHERE product_id = ?", [id])).length).toBe(4);
  });
});
