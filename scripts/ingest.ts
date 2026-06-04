import "dotenv/config";
import { ingestArticles, getCsvPath, getIngestLimit } from "../lib/ingest-core";
import { chunk_size, overlap_ratio } from "../lib/config";

async function main() {
  const ns = process.env.PINECONE_NAMESPACE || undefined;
  await ingestArticles({
    csvPath: getCsvPath(),
    limit: getIngestLimit(),
    chunkSize: chunk_size,
    overlapRatio: overlap_ratio,
    namespace: ns,
  });
  console.log("Ingest complete.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
