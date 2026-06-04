import "dotenv/config";
import fs from "fs";
import path from "path";
import { loadArticles } from "../lib/csv";
import { embedQuery } from "../lib/openai-client";
import { queryVectors } from "../lib/pinecone";
import { answerQuestion } from "../lib/rag";
import { top_k } from "../lib/config";

type GoldenQ = {
  id: string;
  type: 1 | 2 | 3 | 4;
  question: string;
  expected_article_ids?: string[];
  expected_titles?: string[];
  expected_authors?: string[];
  tag?: string;
};

function normalize(s: string): string {
  return s.toLowerCase().replace(/\s+/g, " ").trim();
}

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

async function retrievalHit(q: GoldenQ): Promise<boolean> {
  const vec = await embedQuery(q.question);
  const raw = await queryVectors(vec, top_k);
  const ids = dedupeArticleIds(raw);
  const expected = q.expected_article_ids ?? [];
  return expected.some((e) => ids.includes(e));
}

function checkAnswer(q: GoldenQ, response: string): boolean {
  const r = normalize(response);
  if (q.type === 1) {
    const titleOk = (q.expected_titles ?? []).some((t) =>
      r.includes(normalize(t))
    );
    const authorOk = (q.expected_authors ?? []).some((a) =>
      r.includes(normalize(a.split(",")[0] ?? a))
    );
    return titleOk && authorOk;
  }
  if (q.type === 2) {
    const hits = (q.expected_titles ?? []).filter((t) =>
      r.includes(normalize(t))
    );
    return hits.length >= 3;
  }
  if (q.type === 3 || q.type === 4) {
    return (q.expected_titles ?? []).some((t) => r.includes(normalize(t)));
  }
  return false;
}

function buildGoldenFromCsv(articles: ReturnType<typeof loadArticles>): GoldenQ[] {
  const qs: GoldenQ[] = [];
  const withTag = articles.filter((a) => a.tags.toLowerCase().includes("education"));
  if (withTag.length >= 3) {
    qs.push({
      id: "t2-education",
      type: 2,
      question: "List exactly 3 articles about education. Return only the titles.",
      expected_titles: withTag.slice(0, 3).map((a) => a.title),
      tag: "education",
    });
  }
  const sample = articles.find((a) => a.text.length > 2000 && a.title.length > 10);
  if (sample) {
    const theme = (sample.tags || sample.title).slice(0, 80);
    qs.push({
      id: "t1-fact",
      type: 1,
      question: `Find an article related to ${theme}. Provide the title and author.`,
      expected_article_ids: [sample.article_id],
      expected_titles: [sample.title],
      expected_authors: [sample.authors],
    });
    qs.push({
      id: "t3-summary",
      type: 3,
      question: `Find an article titled "${sample.title}" or on a similar topic and summarise its central argument in 2-3 sentences.`,
      expected_article_ids: [sample.article_id],
      expected_titles: [sample.title],
    });
    qs.push({
      id: "t4-recommend",
      type: 4,
      question: `I want practical beginner-friendly advice on ${theme}. Which article would you recommend, and why?`,
      expected_article_ids: [sample.article_id],
      expected_titles: [sample.title],
    });
  }
  return qs;
}

async function main() {
  const mode = process.argv[2] ?? "retrieval";
  const goldenPath = path.join(process.cwd(), "eval", "golden_questions.json");
  let golden: GoldenQ[];

  if (fs.existsSync(goldenPath)) {
    golden = JSON.parse(fs.readFileSync(goldenPath, "utf-8"));
  } else {
    const csv = process.env.DATA_CSV_PATH!;
    const limit = process.env.INGEST_LIMIT
      ? parseInt(process.env.INGEST_LIMIT, 10)
      : 100;
    golden = buildGoldenFromCsv(loadArticles(csv, limit));
    fs.mkdirSync(path.dirname(goldenPath), { recursive: true });
    fs.writeFileSync(goldenPath, JSON.stringify(golden, null, 2));
    console.log(`Wrote ${goldenPath}`);
  }

  let hits = 0;
  for (const q of golden) {
    if (mode === "retrieval") {
      const ok = await retrievalHit(q);
      console.log(`${ok ? "PASS" : "FAIL"} [retrieval] ${q.id}`);
      if (ok) hits++;
    } else {
      const { response } = await answerQuestion(q.question);
      const ok = checkAnswer(q, response);
      console.log(`${ok ? "PASS" : "FAIL"} [e2e] ${q.id}`);
      if (!ok) console.log("  response:", response.slice(0, 200));
      if (ok) hits++;
    }
  }
  console.log(`\n${hits}/${golden.length} passed (${mode})`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
