import { get_encoding, Tiktoken } from "tiktoken";
import { chunk_size, overlap_ratio } from "./config";

let encoder: Tiktoken | null = null;

function getEncoder(): Tiktoken {
  if (!encoder) encoder = get_encoding("cl100k_base");
  return encoder;
}

export function countTokens(text: string): number {
  return getEncoder().encode(text).length;
}

export function buildChunkPrefix(meta: {
  title: string;
  authors: string;
  tags: string;
}): string {
  return `Title: ${meta.title}\nAuthors: ${meta.authors}\nTags: ${meta.tags}\n---\n`;
}

export function chunkArticleText(
  body: string,
  prefix: string,
  sizeTokens: number = chunk_size,
  overlap: number = overlap_ratio
): string[] {
  const enc = getEncoder();
  const prefixTokens = enc.encode(prefix);
  const bodyTokens = enc.encode(body);
  const maxBody = Math.max(1, sizeTokens - prefixTokens.length);
  const step = Math.max(1, Math.floor(maxBody * (1 - overlap)));

  const chunks: string[] = [];
  let start = 0;
  while (start < bodyTokens.length) {
    const slice = bodyTokens.slice(start, start + maxBody);
    const bodyPart = new TextDecoder().decode(enc.decode(slice));
    chunks.push(prefix + bodyPart);
    if (start + maxBody >= bodyTokens.length) break;
    start += step;
  }
  if (chunks.length === 0) {
    chunks.push(prefix + body.slice(0, 8000));
  }
  return chunks;
}

export function freeEncoder(): void {
  if (encoder) {
    encoder.free();
    encoder = null;
  }
}
