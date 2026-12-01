"""hddrag-mcp: минимальный локальный RAG поверх документного корпуса на HDD."""

from .store import (
    DEFAULT_EMBED_URL,
    EmbeddingError,
    chunk_text,
    delete_doc,
    embed_texts,
    grep_docs,
    hash_embedding,
    ingest_directory,
    ingest_file,
    list_docs,
    prune_missing,
    rag_search,
    read_doc,
    stats,
)

__version__ = "0.2.0"

__all__ = [
    "DEFAULT_EMBED_URL",
    "EmbeddingError",
    "chunk_text",
    "delete_doc",
    "embed_texts",
    "grep_docs",
    "hash_embedding",
    "ingest_directory",
    "ingest_file",
    "list_docs",
    "prune_missing",
    "rag_search",
    "read_doc",
    "stats",
    "__version__",
]
