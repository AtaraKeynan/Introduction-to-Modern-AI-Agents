import type { Article } from "./csv";

export type GoldenQ = {
  id: string;
  type: 1 | 2 | 3 | 4;
  question: string;
  expected_article_ids?: string[];
  expected_titles?: string[];
  expected_authors?: string[];
  tag?: string;
};

function tagCount(articles: Article[], tag: string): Article[] {
  const t = tag.toLowerCase();
  return articles.filter((a) => a.tags.toLowerCase().includes(t));
}

function topTags(articles: Article[], minCount: number): string[] {
  const counts = new Map<string, number>();
  for (const a of articles) {
    const matches = a.tags.match(/'([^']+)'/g) ?? [];
    for (const m of matches) {
      const tag = m.replace(/'/g, "").trim();
      if (tag) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .filter(([, c]) => c >= minCount)
    .sort((a, b) => b[1] - a[1])
    .map(([t]) => t);
}

export function buildGoldenQuestions(articles: Article[]): GoldenQ[] {
  const qs: GoldenQ[] = [];

  const tags = topTags(articles, 5);
  const listTag = tags.find((t) => tagCount(articles, t).length >= 5) ?? tags[0];
  if (listTag) {
    const group = tagCount(articles, listTag).slice(0, 5);
    qs.push({
      id: "t2-list",
      type: 2,
      question: `List exactly 3 articles about ${listTag.toLowerCase()}. Return only the titles.`,
      expected_article_ids: group.slice(0, 3).map((a) => a.article_id),
      expected_titles: group.slice(0, 3).map((a) => a.title),
      tag: listTag,
    });
  }

  const mental = tagCount(articles, "mental health");
  const sunlight = articles.find(
    (a) =>
      a.title.toLowerCase().includes("sunlight") &&
      a.text.toLowerCase().includes("serotonin")
  );
  const lazy = articles.find((a) =>
    a.title.toLowerCase().includes("lazy")
  );
  const media = articles.find((a) =>
    a.title.toLowerCase().includes("copycat") ||
    a.title.toLowerCase().includes("media")
  );
  const covid = articles.find((a) =>
    a.title.toLowerCase().includes("covid") &&
    a.title.toLowerCase().includes("young")
  );

  if (sunlight) {
    qs.push({
      id: "t1-sunlight",
      type: 1,
      question:
        "Find an article that discusses how exposure to sunlight affects serotonin and mental wellbeing. Provide the title and author.",
      expected_article_ids: [sunlight.article_id],
      expected_titles: [sunlight.title],
      expected_authors: [sunlight.authors],
    });
    qs.push({
      id: "t3-sunlight",
      type: 3,
      question:
        "Find an article that argues sunlight exposure is linked to serotonin production and can support mental health, and summarise its central argument in 2-3 sentences.",
      expected_article_ids: [sunlight.article_id],
      expected_titles: [sunlight.title],
    });
  }

  if (lazy) {
    qs.push({
      id: "t1-lazy",
      type: 1,
      question:
        "Find an article that explains the difference between laziness and depression. Provide the title and author.",
      expected_article_ids: [lazy.article_id],
      expected_titles: [lazy.title],
      expected_authors: [lazy.authors],
    });
    qs.push({
      id: "t4-lazy",
      type: 4,
      question:
        "I feel low on energy and wonder if I am lazy or actually depressed. Which article would you recommend, and why?",
      expected_article_ids: [lazy.article_id],
      expected_titles: [lazy.title],
    });
  }

  if (media) {
    qs.push({
      id: "t3-media",
      type: 3,
      question:
        "Find an article about responsible media reporting on suicide to prevent copycat suicides, and summarise its main point in 2-3 sentences.",
      expected_article_ids: [media.article_id],
      expected_titles: [media.title],
    });
  }

  if (covid) {
    qs.push({
      id: "t1-covid",
      type: 1,
      question:
        "Find an article about how young adults are affected mentally by COVID-19. Provide the title and author.",
      expected_article_ids: [covid.article_id],
      expected_titles: [covid.title],
      expected_authors: [covid.authors],
    });
  }

  if (mental.length > 0) {
    const m = mental[0];
    qs.push({
      id: "t4-mental",
      type: 4,
      question:
        "I want practical, beginner-friendly advice on improving my mental health during stressful times. Which article would you recommend, and why?",
      expected_article_ids: [m.article_id],
      expected_titles: [m.title],
    });
  }

  return qs;
}
