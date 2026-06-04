import OpenAI from "openai";
import { CHAT_MODEL, EMBEDDING_MODEL } from "./config";

function getClient(): OpenAI {
  const apiKey = process.env.LLMOD_API_KEY;
  if (!apiKey) throw new Error("LLMOD_API_KEY is not set");
  return new OpenAI({
    apiKey,
    baseURL: process.env.LLMOD_BASE_URL ?? "https://api.llmod.ai/v1",
  });
}

export async function embedTexts(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  const client = getClient();
  const res = await client.embeddings.create({
    model: EMBEDDING_MODEL,
    input: texts,
  });
  return res.data
    .sort((a, b) => a.index - b.index)
    .map((d) => d.embedding);
}

export async function embedQuery(text: string): Promise<number[]> {
  const [vec] = await embedTexts([text]);
  return vec;
}

export async function chatCompletion(
  system: string,
  user: string
): Promise<string> {
  const client = getClient();
  const res = await client.chat.completions.create({
    model: CHAT_MODEL,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  });
  return res.choices[0]?.message?.content ?? "";
}
