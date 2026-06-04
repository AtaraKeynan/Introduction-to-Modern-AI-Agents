import { embedQuery } from "./openai-client";
import { queryVectors } from "./pinecone";
import type { GoldenQ } from "./golden";

function dedupeArticleIds(
  matches: { metadata: { article_id?: string } }[]
): string[] {
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const m of matches) {
    const id = String(m.metadata.article_id ?? "");
    if (id && !seen.has(id)) {
      seen.add(id);
      ids.push(id);
    }
  }
  return ids;
}

export function scoreQuestion(
  q: GoldenQ,
  articleIds: string[]
): boolean {
  if (q.type === 2) {
    const expected = q.expected_article_ids ?? [];
    const hit = expected.filter((id) => articleIds.includes(id)).length;
    return hit >= 3;
  }
  const expected = q.expected_article_ids ?? [];
  return expected.some((e) => articleIds.includes(e));
}

export async function evalRetrieval(
  questions: GoldenQ[],
  topK: number,
  namespace?: string
): Promise<{ hits: number; total: number; byType: Record<number, { hits: number; total: number }> }> {
  const byType: Record<number, { hits: number; total: number }> = {
    1: { hits: 0, total: 0 },
    2: { hits: 0, total: 0 },
    3: { hits: 0, total: 0 },
    4: { hits: 0, total: 0 },
  };
  let hits = 0;

  for (const q of questions) {
    const vec = await embedQuery(q.question);
    const raw = await queryVectors(vec, topK, namespace);
    const ids = dedupeArticleIds(raw);
    const ok = scoreQuestion(q, ids);
    if (ok) hits++;
    byType[q.type].total++;
    if (ok) byType[q.type].hits++;
  }

  return { hits, total: questions.length, byType };
}
