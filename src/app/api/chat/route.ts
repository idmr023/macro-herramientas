import Anthropic from "@anthropic-ai/sdk";
import { aiReady, askClaude, type Turn } from "@/lib/ai";
import { answerFromKb } from "@/lib/chatbot";
import { UserError } from "@/lib/errors";
import { api, body, clientIp, limit, text } from "@/lib/http";
import { getSettings } from "@/lib/settings";

function cleanHistory(value: unknown): Turn[] {
  if (!Array.isArray(value)) return [];
  const turns = value
    .slice(-12)
    .filter((t): t is Turn => (t?.role === "user" || t?.role === "assistant") && typeof t.content === "string" && t.content.trim() !== "")
    .map((t) => ({ role: t.role, content: t.content.slice(0, 1500) }));
  while (turns.length && turns[0].role !== "user") turns.shift();
  return turns;
}

/** Con IA responde en streaming de texto; sin IA (o si la IA falla) responde JSON desde la base. */
export const POST = api(async (req) => {
  const data = await body(req);
  const message = text(data.message, "tu mensaje", { min: 1, max: 600 });
  await limit(`chat:${clientIp(req)}`, 60, 600);

  const wantsAi = data.ai === true && aiReady() && (await getSettings()).ai_enabled === "1";
  if (!wantsAi) return answerFromKb(message);

  try {
    await limit(`chat-ia:${clientIp(req)}`, 40, 3600);
  } catch (error) {
    if (error instanceof UserError) return answerFromKb(message);
    throw error;
  }

  const chunks = askClaude([...cleanHistory(data.history), { role: "user", content: message }]);
  let first: IteratorResult<string>;
  try {
    first = await chunks.next();
  } catch (error) {
    // Clave inválida, sin saldo, límite o caída: el chat sigue atendiendo sin IA.
    if (error instanceof Anthropic.AuthenticationError) console.error("Chat con IA: ANTHROPIC_API_KEY no es válida.");
    else if (error instanceof Anthropic.RateLimitError) console.error("Chat con IA: límite de uso alcanzado.");
    else if (error instanceof Anthropic.APIError) console.error(`Chat con IA: error ${error.status}: ${error.message}`);
    else console.error("Chat con IA:", error);
    return answerFromKb(message);
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for (let step = first; !step.done; step = await chunks.next()) controller.enqueue(encoder.encode(step.value));
      } catch (error) {
        console.error("Chat con IA, corte a mitad de respuesta:", error);
        controller.enqueue(encoder.encode("… Se cortó la respuesta. Inténtalo otra vez o escríbenos por WhatsApp. [[WHATSAPP]]"));
      }
      controller.close();
    },
  });
  return new Response(stream, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
});
