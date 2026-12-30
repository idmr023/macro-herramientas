import { ChatWidget } from "@/components/ChatWidget";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { currentUser } from "@/lib/auth";
import { listKb } from "@/lib/chatbot";
import { aiReady } from "@/lib/ai";
import { getSettings } from "@/lib/settings";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [user, settings, kb] = await Promise.all([currentUser(), getSettings(), listKb()]);
  return (
    <>
      <Header user={user} />
      <main>{children}</main>
      <Footer settings={settings} />
      <ChatWidget whatsapp={settings.whatsapp} ai={aiReady() && settings.ai_enabled === "1"} quick={kb.filter((k) => k.quick).map((k) => k.question)} />
    </>
  );
}
