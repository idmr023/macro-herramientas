import { run } from "@/lib/db";
import { api, number, staffOnly } from "@/lib/http";

export const DELETE = api<{ params: Promise<{ id: string }> }>(async (_req, { params }) => {
  await staffOnly();
  await run("DELETE FROM chat_misses WHERE id = ?", [number((await params).id, "Pregunta", { min: 1, integer: true })]);
});
