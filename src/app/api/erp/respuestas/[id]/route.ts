import { run } from "@/lib/db";
import { api, body, number, staffOnly } from "@/lib/http";
import { parseAnswer } from "@/lib/kb-input";

type Ctx = { params: Promise<{ id: string }> };
const idOf = async (ctx: Ctx) => number((await ctx.params).id, "Respuesta", { min: 1, integer: true });

export const PATCH = api<Ctx>(async (req, ctx) => {
  await staffOnly();
  await run("UPDATE kb SET question = ?, keywords = ?, answer = ?, quick = ?, active = ? WHERE id = ?", [...parseAnswer(await body(req)), await idOf(ctx)]);
});
export const DELETE = api<Ctx>(async (_req, ctx) => {
  await staffOnly();
  await run("DELETE FROM kb WHERE id = ?", [await idOf(ctx)]);
});
