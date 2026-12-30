import type { Metadata } from "next";
import { Knowledge } from "@/components/erp/Knowledge";
import { requireStaff } from "@/lib/auth";
import { listKb } from "@/lib/chatbot";
import { all } from "@/lib/db";

export const metadata: Metadata = { title: "Chatbot" };

export default async function ChatbotPage() {
  await requireStaff();
  const [kb, misses] = await Promise.all([listKb(false), all<{ id: number; text: string; created_at: string }>("SELECT id, text, created_at FROM chat_misses ORDER BY id DESC LIMIT 100")]);
  return <Knowledge kb={kb} misses={misses} />;
}
