import "dotenv/config";
import fs from "fs";
import path from "path";
import { loadArticles } from "../lib/csv";
import { buildGoldenQuestions } from "../lib/golden";
import { ingestArticles, getCsvPath } from "../lib/ingest-core";
import { evalRetrieval } from "../lib/retrieval-eval";

const ARTICLE_LIMIT = parseInt(process.env.INGEST_LIMIT ?? "500", 10);
const CHUNK_GRID = [512, 768];
const OVERLAP_GRID = [0.1, 0.15, 0.2];
const TOP_K_GRID = [8, 12, 15, 20];

function nsName(chunkSize: number, overlap: number): string {
  return `tune-cs${chunkSize}-ov${Math.round(overlap * 100)}`;
}

type ResultRow = {
  chunk_size: number;
  overlap_ratio: number;
  top_k: number;
  hits: number;
  total: number;
  score: number;
  byType: Record<number, { hits: number; total: number }>;
};

async function main() {
  const csvPath = getCsvPath();
  const articles = loadArticles(csvPath, ARTICLE_LIMIT);
  const golden = buildGoldenQuestions(articles);

  const goldenPath = path.join(process.cwd(), "eval", "golden_questions_500.json");
  fs.mkdirSync(path.dirname(goldenPath), { recursive: true });
  fs.writeFileSync(goldenPath, JSON.stringify(golden, null, 2));
  console.log(`Golden questions: ${golden.length} → ${goldenPath}\n`);

  if (golden.length < 4) {
    console.error("Too few golden questions; check CSV load.");
    process.exit(1);
  }

  const skipIngest = process.argv.includes("--eval-only");
  const results: ResultRow[] = [];

  for (const chunkSize of CHUNK_GRID) {
    for (const overlap of OVERLAP_GRID) {
      const namespace = nsName(chunkSize, overlap);
      if (!skipIngest) {
        console.log(`\n=== Ingest ${namespace} ===`);
        await ingestArticles({
          csvPath,
          limit: ARTICLE_LIMIT,
          chunkSize,
          overlapRatio: overlap,
          namespace,
        });
      }

      for (const topK of TOP_K_GRID) {
        const { hits, total, byType } = await evalRetrieval(
          golden,
          topK,
          namespace
        );
        const score = total > 0 ? hits / total : 0;
        results.push({
          chunk_size: chunkSize,
          overlap_ratio: overlap,
          top_k: topK,
          hits,
          total,
          score,
          byType,
        });
        console.log(
          `[${namespace} top_k=${topK}] ${hits}/${total} (${(score * 100).toFixed(0)}%)`
        );
      }
    }
  }

  results.sort((a, b) => b.score - a.score || b.hits - a.hits);
  const best = results[0];

  const reportPath = path.join(process.cwd(), "data", "tune_results.json");
  fs.writeFileSync(
    reportPath,
    JSON.stringify({ article_limit: ARTICLE_LIMIT, results, best }, null, 2)
  );

  console.log("\n========== TOP 5 CONFIGS ==========");
  for (const r of results.slice(0, 5)) {
    console.log(
      `chunk=${r.chunk_size} overlap=${r.overlap_ratio} top_k=${r.top_k} → ${r.hits}/${r.total} (${(r.score * 100).toFixed(0)}%)`
    );
  }

  console.log("\n========== RECOMMENDED ==========");
  console.log(
    `CHUNK_SIZE=${best.chunk_size}\nOVERLAP_RATIO=${best.overlap_ratio}\nTOP_K=${best.top_k}`
  );
  console.log(`Full report: ${reportPath}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
