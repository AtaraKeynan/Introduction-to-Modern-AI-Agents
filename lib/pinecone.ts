import { Pinecone, type RecordMetadata } from "@pinecone-database/pinecone";

export type ChunkMetadata = RecordMetadata & {
  article_id: string;
  title: string;
  authors: string;
  url: string;
  tags: string;
  chunk_index: string;
  chunk_text: string;
};

function getIndex() {
  const apiKey = process.env.PINECONE_API_KEY;
  const indexName = process.env.PINECONE_INDEX ?? "medium-rag";
  if (!apiKey) throw new Error("PINECONE_API_KEY is not set");
  const pc = new Pinecone({ apiKey });
  return pc.index(indexName);
}

function getNamespaceTarget(namespace?: string) {
  const index = getIndex();
  if (namespace) return index.namespace(namespace);
  return index;
}

export async function upsertVectors(
  records: {
    id: string;
    values: number[];
    metadata: ChunkMetadata;
  }[],
  namespace?: string
): Promise<void> {
  if (records.length === 0) return;
  const target = getNamespaceTarget(namespace);
  await target.upsert(records);
}

export async function queryVectors(
  vector: number[],
  topK: number,
  namespace?: string
): Promise<
  {
    id: string;
    score: number;
    metadata: ChunkMetadata;
  }[]
> {
  const target = getNamespaceTarget(namespace);
  const res = await target.query({
    vector,
    topK,
    includeMetadata: true,
  });
  return (res.matches ?? []).map((m) => ({
    id: m.id ?? "",
    score: m.score ?? 0,
    metadata: (m.metadata ?? {}) as ChunkMetadata,
  }));
}
