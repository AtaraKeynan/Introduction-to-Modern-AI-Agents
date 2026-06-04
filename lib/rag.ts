import { buildChunkPrefix } from "./chunk";
import { chatCompletion, embedQuery } from "./openai-client";
import { queryVectors, type ChunkMetadata } from "./pinecone";
import { SYSTEM_PROMPT, top_k } from "./config";

export type ContextItem = {
  article_id: string;
  title: string;
  chunk: string;
  score: number;
};

export type RagResult = {
  response: string;
  context: ContextItem[];
  Augmented_prompt: { System: string; User: string };
};

function dedupeByArticle(
  matches: { score: number; metadata: ChunkMetadata }[]
): { score: number; metadata: ChunkMetadata }[] {
  const best = new Map<string, { score: number; metadata: ChunkMetadata }>();
  for (const m of matches) {
    const aid = String(m.metadata.article_id ?? "");
    const prev = best.get(aid);
    if (!prev || m.score > prev.score) best.set(aid, m);
  }
  return [...best.values()].sort((a, b) => b.score - a.score);
}

function formatContext(matches: { score: number; metadata: ChunkMetadata }[]): string {
  return matches
    .map((m, i) => {
      const md = m.metadata;
      return `[${i + 1}] article_id=${md.article_id} score=${m.score.toFixed(4)}
Title: ${md.title}
Authors: ${md.authors}
Tags: ${md.tags}
Passage:
${md.chunk_text}`;
    })
    .join("\n\n");
}

export async function answerQuestion(question: string): Promise<RagResult> {
  const queryVector = await embedQuery(question);
  const ns = process.env.PINECONE_NAMESPACE || undefined;
  const raw = await queryVectors(queryVector, top_k, ns);
  const deduped = dedupeByArticle(raw);
  const contextBlocks = deduped.slice(0, top_k);
  const contextStr = formatContext(contextBlocks);

  const userPrompt = `Use only the following retrieved Medium article passages to answer the question.

${contextStr}

Question: ${question}`;

  const response = await chatCompletion(SYSTEM_PROMPT, userPrompt);

  const context: ContextItem[] = contextBlocks.map((m) => ({
    article_id: String(m.metadata.article_id ?? ""),
    title: String(m.metadata.title ?? ""),
    chunk: String(m.metadata.chunk_text ?? ""),
    score: m.score,
  }));

  return {
    response,
    context,
    Augmented_prompt: { System: SYSTEM_PROMPT, User: userPrompt },
  };
}
