# Medium Article RAG

Technion *Introduction to AI Agents* — individual RAG assignment.

## Setup

1. Copy `.env.example` to `.env` and fill keys (or use the provided local `.env`).
2. `npm install`
3. Ingest vectors (start with subset, then full corpus):

```bash
# 100 articles (dev)
INGEST_LIMIT=100 npm run ingest

# full corpus (~7682 articles) — remove INGEST_LIMIT from .env first
npm run ingest
```

4. Run locally: `npm run dev` → http://localhost:3000

## API

- `GET /api/stats` → `{ chunk_size, overlap_ratio, top_k }`
- `POST /api/prompt` → `{ "question": "..." }`

## Hyperparameter tuning (500 articles)

```bash
npm run tune
```

Tests `chunk_size` ∈ {512, 768}, `overlap_ratio` ∈ {0.10, 0.15, 0.20}, `top_k` ∈ {8, 12, 15, 20} using Pinecone namespaces. Results: `data/tune_results.json`.

After tuning, set winning values in `.env` and ingest to default namespace:

```bash
# CHUNK_SIZE=... OVERLAP_RATIO=... TOP_K=...
unset PINECONE_NAMESPACE
npm run ingest
```

## Evaluation

```bash
npm run eval
npm run eval:e2e
```

## Hyperparameters (default)

| Parameter | Value |
|-----------|-------|
| chunk_size | 512 tokens |
| overlap_ratio | 0.15 |
| top_k | 12 (was 8; raised for type-2 multi-article questions) |

Override via env: `CHUNK_SIZE`, `OVERLAP_RATIO`, `TOP_K`.

## Deploy (Vercel)

Set env vars: `LLMOD_API_KEY`, `LLMOD_BASE_URL`, `PINECONE_API_KEY`, `PINECONE_INDEX`, optional `CHUNK_SIZE`, `OVERLAP_RATIO`, `TOP_K`.

Push to GitHub; Vercel deploys automatically. **Do not** run ingest on Vercel — run locally once Pinecone is ready.

## Models

- Embeddings: `4UHRUIN-text-embedding-3-small` (1536 dims)
- Chat: `4UHRUIN-gpt-5-mini`
- API base: `https://api.llmod.ai/v1`
