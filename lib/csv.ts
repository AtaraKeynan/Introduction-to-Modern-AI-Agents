import fs from "fs";
import { parse } from "csv-parse/sync";

export type Article = {
  article_id: string;
  title: string;
  text: string;
  url: string;
  authors: string;
  timestamp: string;
  tags: string;
};

export function loadArticles(csvPath: string, limit?: number): Article[] {
  const raw = fs.readFileSync(csvPath, "utf-8");
  const rows = parse(raw, {
    columns: true,
    skip_empty_lines: true,
    relax_quotes: true,
    relax_column_count: true,
  }) as Record<string, string>[];

  const articles: Article[] = [];
  for (let i = 0; i < rows.length; i++) {
    if (limit !== undefined && articles.length >= limit) break;
    const row = rows[i];
    articles.push({
      article_id: String(i),
      title: row.title ?? "",
      text: row.text ?? "",
      url: row.url ?? "",
      authors: row.authors ?? "",
      timestamp: row.timestamp ?? "",
      tags: row.tags ?? "",
    });
  }
  return articles;
}
