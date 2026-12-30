import Anthropic from "@anthropic-ai/sdk";
import { aiSystemPrompt } from "./chatbot";

/** Solo hay IA si configuraste tu propia clave; sin ella el chat usa la base de conocimiento. */
export const aiReady = () => Boolean(process.env.ANTHROPIC_API_KEY);

export type Turn = { role: "user" | "assistant"; content: string };

let client: Anthropic | undefined;

/** Devuelve los trozos de texto de la respuesta. Lanza un error si el modelo no entregó nada útil. */
export async function* askClaude(history: Turn[]): AsyncGenerator<string> {
  client ??= new Anthropic({ timeout: 45_000, maxRetries: 1 });
  const stream = client.beta.messages.stream({
    model: process.env.CHAT_MODEL || "claude-opus-5-6",
    max_tokens: 4000,
    output_config: { effort: "low" }, // respuestas de chat: cortas y rápidas
    // Si un filtro de seguridad rechaza la consulta por error, la API reintenta con otro modelo.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: [{ type: "text", text: await aiSystemPrompt(), cache_control: { type: "ephemeral" } }],
    messages: history,
  });
  let any = false;
  for await (const event of stream) {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta" && event.delta.text) {
      any = true;
      yield event.delta.text;
    }
  }
  const final = await stream.finalMessage();
  if (!any || final.stop_reason === "refusal") throw new Error(`El modelo no respondió (${final.stop_reason}).`);
}
