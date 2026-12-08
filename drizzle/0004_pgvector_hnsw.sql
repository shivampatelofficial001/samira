CREATE INDEX IF NOT EXISTS "idx_memories_embedding_hnsw"
  ON "memories" USING hnsw ("embedding" vector_cosine_ops);

CREATE INDEX IF NOT EXISTS "idx_knowledge_docs_embedding_hnsw"
  ON "knowledge_docs" USING hnsw ("embedding" vector_cosine_ops);
