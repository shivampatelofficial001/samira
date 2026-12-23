import { generateText } from "ai";
import { resolveAIModel } from "@/lib/ai/provider";

export function fallbackConversationTitle(userPrompt: string): string {
  const cleaned = userPrompt.replace(/\s+/g, " ").trim();
  if (cleaned.length <= 52) return cleaned || "New Chat";
  return `${cleaned.slice(0, 49).trim()}...`;
}

export async function generateConversationTitle(params: {
  userMessage: string;
  assistantPreview?: string;
}): Promise<string> {
  const fallback = fallbackConversationTitle(params.userMessage);
  try {
    const resolved = resolveAIModel(undefined, "fast");
    const { text } = await generateText({
      model: resolved.model,
      maxOutputTokens: 24,
      abortSignal: AbortSignal.timeout(6000),
      prompt: [
        "Write a concise, clear chat title of 3 to 6 words summarizing this conversation (like ChatGPT/Gemini/Claude).",
        "Rules: Output ONLY the title text. No quotes, no markdown, no emojis, no trailing period. Match the user's language (English, Gujarati, or Hindi).",
        `User message: ${params.userMessage.slice(0, 400)}`,
        params.assistantPreview ? `Assistant reply start: ${params.assistantPreview.slice(0, 200)}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    });

    const cleaned = text
      .replace(/^["'`*#\-\s]+|["'`*.\s]+$/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 64);

    return cleaned.length >= 2 ? cleaned : fallback;
  } catch {
    return fallback;
  }
}
