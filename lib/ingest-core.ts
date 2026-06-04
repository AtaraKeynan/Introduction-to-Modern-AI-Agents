import fs from "fs";
import path from "path";
import { buildChunkPrefix, chunkArticleText, freeEncoder } from "./chunk";
import { loadArticles, type Article } from "./csv";
import { embedTexts } from "./openai-client";
import { upsertVectors, type ChunkMetadata } from "./pinecone";

const BATCH = 50;
const UPSERT_BATCH = 100;

export type IngestOptions = {
  csvPath: string;
  limit?: number;
  chunkSize: number;
  overlapRatio: number;
  namespace?: string;
};

export async function ingestArticles(opts: IngestOptions): Promise<{
  articles: number;
  chunks: number;
}> {
  const articles = loadArticles(opts.csvPath, opts.limit);
  console.log(
    `Ingest: ${articles.length} articles | chunk_size=${opts.chunkSize} overlap=${opts.overlapRatio} namespace=${opts.namespace ?? "(default)"}`
  );

  const manifest = articles.map((a) => ({
    article_id: a.article_id,
    title: a.title,
    authors: a.authors,
    url: a.url,
    tags: a.tags,
  }));
  fs.mkdirSync(path.join(process.cwd(), "data"), { recursive: true });
  fs.writeFileSync(
    path.join(process.cwd(), "data", "articles.json"),
    JSON.stringify(manifest, null, 0)
  );

  type Pending = { id: string; text: string; metadata: ChunkMetadata };
  const pending: Pending[] = [];

  for (const article of articles) {
    const prefix = buildChunkPrefix({
      title: article.title,
      authors: article.authors,
      tags: article.tags,
    });
    const chunks = chunkArticleText(
      article.text,
      prefix,
      opts.chunkSize,
      opts.overlapRatio
    );
    chunks.forEach((chunkText, chunkIndex) => {
      pending.push({
        id: `${article.article_id}-${chunkIndex}`,
        text: chunkText,
        metadata: {
          article_id: article.article_id,
          title: article.title,
          authors: article.authors,
          url: article.url,
          tags: article.tags,
          chunk_index: String(chunkIndex),
          chunk_text: chunkText.slice(0, 35000),
        },
      });
    });
  }

  console.log(`Total chunks: ${pending.length}`);
  freeEncoder();

  for (let i = 0; i < pending.length; i += BATCH) {
    const batch = pending.slice(i, i + BATCH);
    const vectors = await embedTexts(batch.map((p) => p.text));
    const records = batch.map((p, j) => ({
      id: p.id,
      values: vectors[j],
      metadata: p.metadata,
    }));
    for (let u = 0; u < records.length; u += UPSERT_BATCH) {
      await upsertVectors(records.slice(u, u + UPSERT_BATCH), opts.namespace);
    }
    console.log(
      `  upserted ${Math.min(i + BATCH, pending.length)} / ${pending.length}`
    );
  }

  return { articles: articles.length, chunks: pending.length };
}

export function getCsvPath(): string {
  return (
    process.env.DATA_CSV_PATH ??
    path.join(process.cwd(), "data", "medium-english-50mb.csv")
  );
}

export function getIngestLimit(): number | undefined {
  return process.env.INGEST_LIMIT
    ? parseInt(process.env.INGEST_LIMIT, 10)
    : undefined;
}
