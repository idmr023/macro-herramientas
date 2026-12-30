import { run } from "@/lib/db";
import { api, body, staffOnly } from "@/lib/http";
import { parseAnswer } from "@/lib/kb-input";

export const POST = api(async (req) => {
  await staffOnly();
  const data = await body(req);
  const { id } = await run("INSERT INTO kb (question, keywords, answer, quick, active) VALUES (?, ?, ?, ?, ?)", parseAnswer(data));
  // Si nació de una pregunta que el chat no supo responder, esa pregunta queda resuelta.
  if (Number.isInteger(data.miss)) await run("DELETE FROM chat_misses WHERE id = ?", [data.miss as number]);
  return { id };
});
