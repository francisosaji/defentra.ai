import { localSupportReply } from "@/lib/support-knowledge";

type ChatMsg = { role: "user" | "assistant"; content: string };

type Provider = {
  name: string;
  url: string;
  key: string;
  model: string;
};

function firstProvider(): Provider | null {
  const lovable = process.env.LOVABLE_API_KEY?.trim();
  if (lovable) {
    return {
      name: "lovable",
      url: "https://ai.gateway.lovable.dev/v1/chat/completions",
      key: lovable,
      model: process.env.LOVABLE_CHAT_MODEL?.trim() || "google/gemini-3-flash-preview",
    };
  }
  const openai = process.env.OPENAI_API_KEY?.trim();
  if (openai) {
    return {
      name: "openai",
      url: "https://api.openai.com/v1/chat/completions",
      key: openai,
      model: process.env.OPENAI_CHAT_MODEL?.trim() || "gpt-4o-mini",
    };
  }
  const groq = process.env.GROQ_API_KEY?.trim();
  if (groq) {
    return {
      name: "groq",
      url: "https://api.groq.com/openai/v1/chat/completions",
      key: groq,
      model: process.env.GROQ_CHAT_MODEL?.trim() || "llama-3.1-8b-instant",
    };
  }
  return null;
}

export function aiChatConfigured(): boolean {
  return !!firstProvider();
}

export async function completeSupportChat(
  systemPrompt: string,
  messages: ChatMsg[],
): Promise<{ reply: string; error: string | null }> {
  const provider = firstProvider();
  if (!provider) {
    return { reply: localSupportReply(messages), error: null };
  }

  try {
    const res = await fetch(provider.url, {
      method: "POST",
      headers: { Authorization: `Bearer ${provider.key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: provider.model,
        messages: [{ role: "system", content: systemPrompt }, ...messages],
        temperature: 0.4,
        max_tokens: 700,
      }),
    });

    if (res.status === 429) {
      return { reply: localSupportReply(messages), error: null };
    }
    if (res.status === 402) {
      return { reply: localSupportReply(messages), error: null };
    }
    if (!res.ok) {
      console.error("supportChat provider error", provider.name, res.status, await res.text().catch(() => ""));
      return { reply: localSupportReply(messages), error: null };
    }

    const json = await res.json();
    const reply: string = json?.choices?.[0]?.message?.content ?? "";
    if (!reply.trim()) return { reply: localSupportReply(messages), error: null };
    return { reply, error: null };
  } catch (err) {
    console.error("supportChat error:", err);
    return { reply: localSupportReply(messages), error: null };
  }
}
