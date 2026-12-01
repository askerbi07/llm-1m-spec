"""Тесты хранилища: индексация, prune, чтение, grep, миграция схемы, эмбеддинги."""

import math
import sqlite3
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from hddrag_mcp.store import (  # noqa: E402
    EmbeddingError,
    connect,
    db_path,
    delete_doc,
    embed_texts,
    grep_docs,
    hash_embedding,
    ingest_directory,
    ingest_file,
    list_docs,
    normalize,
    prune_missing,
    rag_search,
    read_doc,
    stats,
)

DEAD_URL = "http://127.0.0.1:9/v1/embeddings"


class StoreTestCase(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.root = self._tmp.name
        self.docs = Path(self.root) / "docs"
        self.docs.mkdir()

    def tearDown(self):
        self._tmp.cleanup()

    def write(self, rel: str, text: str) -> Path:
        path = self.docs / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")
        return path


class IngestTests(StoreTestCase):
    def test_multi_chunk_file_is_indexed(self):
        # регрессия: старый слой имел UNIQUE(path) и ронял файлы с >1 чанком
        self.write("big.md", "\n".join(f"line {i} " + "z" * 100 for i in range(200)))
        result = ingest_directory(self.root, allow_hash=True)
        self.assertEqual(result["indexed"], 1)
        self.assertEqual(result["errors"], 0)
        s = stats(self.root)
        self.assertGreater(s["chunks"], 1)
        self.assertEqual(s["docs"], 1)
        self.assertEqual(s["chunks"], s["fts_rows"])
        self.assertEqual(s["embedded_chunks"], s["chunks"])
        self.assertEqual(s["embed_kind"], "hash")

    def test_skip_unchanged_and_reindex_changed(self):
        self.write("a.md", "первый документ про кошек")
        self.assertEqual(ingest_directory(self.root, allow_hash=True)["indexed"], 1)
        second = ingest_directory(self.root, allow_hash=True)
        self.assertEqual(second["indexed"], 0)
        self.assertEqual(second["skipped"], 1)
        self.write("a.md", "первый документ про собак")
        third = ingest_directory(self.root, allow_hash=True)
        self.assertEqual(third["indexed"], 1)
        self.assertEqual(third["skipped"], 0)

    def test_empty_file(self):
        self.write("empty.md", "   \n\n  ")
        result = ingest_directory(self.root, allow_hash=True)
        self.assertEqual(result["empty"], 1)
        self.assertEqual(stats(self.root)["chunks"], 0)

    def test_unsupported_and_nested_files(self):
        self.write("notes/deep/inner.md", "вложенный документ")
        self.write("image.png", "\x00\x01binary")
        result = ingest_directory(self.root, allow_hash=True)
        self.assertEqual(result["files"], 1)
        self.assertEqual(list_docs(self.root), ["notes/deep/inner.md"])

    def test_hash_fallback_when_backend_down(self):
        self.write("a.md", "текст про оленей")
        result = ingest_directory(self.root, embed_url=DEAD_URL, allow_hash=False, fallback_hash=True)
        self.assertEqual(result["indexed"], 1)
        self.assertEqual(result["errors"], 0)
        self.assertEqual(result["embed_mode"], "hash")
        self.assertTrue(result["warnings"])
        # поиск работает и без backend (индекс в hash-режиме)
        hits = rag_search(self.root, "оленей", embed_url=DEAD_URL)
        self.assertEqual(hits[0]["path"], "a.md")

    def test_no_fallback_reports_errors(self):
        self.write("a.md", "текст про оленей")
        result = ingest_directory(self.root, embed_url=DEAD_URL, allow_hash=False, fallback_hash=False)
        self.assertEqual(result["errors"], 1)
        self.assertEqual(result["indexed"], 0)
        self.assertTrue(result["error_messages"])

    def test_ingest_file_single(self):
        path = self.write("one.md", "один файл")
        self.assertEqual(ingest_file(self.root, path, allow_hash=True), "index")
        self.assertEqual(ingest_file(self.root, path, allow_hash=True), "skip")
        path.write_text("изменён", encoding="utf-8")
        self.assertEqual(ingest_file(self.root, path, allow_hash=True), "index")


class PruneTests(StoreTestCase):
    def test_ingest_prunes_deleted_files(self):
        self.write("a.md", "документ а")
        self.write("b.md", "документ б")
        ingest_directory(self.root, allow_hash=True)
        self.assertEqual(stats(self.root)["docs"], 2)
        (self.docs / "b.md").unlink()
        result = ingest_directory(self.root, allow_hash=True)
        self.assertEqual(result["pruned"], 1)
        self.assertEqual(stats(self.root)["docs"], 1)
        self.assertEqual(list_docs(self.root), ["a.md"])

    def test_prune_missing_direct(self):
        self.write("a.md", "документ а")
        ingest_directory(self.root, allow_hash=True)
        (self.docs / "a.md").unlink()
        self.assertEqual(prune_missing(self.root), 1)
        self.assertEqual(prune_missing(self.root), 0)

    def test_delete_doc(self):
        path = self.write("a.md", "документ а")
        ingest_directory(self.root, allow_hash=True)
        self.assertTrue(delete_doc(self.root, "a.md"))
        self.assertEqual(stats(self.root)["chunks"], 0)
        self.assertTrue(path.is_file())
        self.assertFalse(delete_doc(self.root, "a.md"))
        self.assertTrue(delete_doc(self.root, "a.md", remove_file=True))
        self.assertFalse(path.is_file())

    def test_delete_doc_rejects_traversal(self):
        with self.assertRaises(ValueError):
            delete_doc(self.root, "../outside.md")


class ReadAndGrepTests(StoreTestCase):
    def test_read_doc_lines(self):
        self.write("a.md", "l1\nl2\nl3\nl4")
        out = read_doc(self.root, "a.md", start_line=2, n_lines=2)
        self.assertEqual(out, "2: l2\n3: l3")

    def test_read_doc_missing(self):
        with self.assertRaises(FileNotFoundError):
            read_doc(self.root, "nope.md")

    def test_read_doc_traversal(self):
        (Path(self.root) / "secret.txt").write_text("s", encoding="utf-8")
        with self.assertRaises(ValueError):
            read_doc(self.root, "../secret.txt")

    def test_read_doc_clamps(self):
        self.write("a.md", "\n".join(f"l{i}" for i in range(1, 600)))
        out = read_doc(self.root, "a.md", start_line=0, n_lines=9999)
        self.assertLessEqual(len(out.splitlines()), 500)

    def test_grep_docs(self):
        self.write("a.md", "раз\nдва TARGET три\nчетыре")
        self.write("b.md", "TARGET здесь")
        hits = grep_docs(self.root, r"TARGET")
        self.assertEqual([(h["path"], h["line"]) for h in hits], [("a.md", 2), ("b.md", 1)])
        self.assertEqual(len(grep_docs(self.root, r"TARGET", k=1)), 1)

    def test_grep_docs_invalid_regex(self):
        with self.assertRaises(ValueError):
            grep_docs(self.root, "([")


class EmbeddingTests(unittest.TestCase):
    def test_hash_embedding_deterministic(self):
        a = hash_embedding("тест")
        b = hash_embedding("тест")
        self.assertEqual(a, b)
        self.assertEqual(len(a), 768)
        self.assertAlmostEqual(math.sqrt(sum(x * x for x in a)), 1.0, places=5)
        self.assertNotEqual(a, hash_embedding("тест2"))

    def test_normalize_zero_vector(self):
        self.assertEqual(normalize([0.0, 0.0]), [0.0, 0.0])

    def test_embed_texts_empty(self):
        self.assertEqual(embed_texts([], "x", DEAD_URL), [])

    def test_embed_texts_unreachable(self):
        with self.assertRaises(EmbeddingError):
            embed_texts(["тест"], "search_document: ", DEAD_URL)


class MigrationTests(StoreTestCase):
    def test_legacy_unique_path_schema_migrates(self):
        self.write("old.md", "старый документ")
        db_path(self.root).parent.mkdir(parents=True, exist_ok=True)
        con = sqlite3.connect(db_path(self.root))
        con.executescript(
            """
            CREATE TABLE chunks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                path TEXT NOT NULL UNIQUE,
                start_line INTEGER NOT NULL,
                end_line INTEGER NOT NULL,
                text TEXT NOT NULL,
                embedding BLOB,
                dim INTEGER,
                hash TEXT NOT NULL,
                mtime REAL,
                size INTEGER
            );
            """
        )
        con.execute(
            "INSERT INTO chunks(path,start_line,end_line,text,embedding,dim,hash,mtime,size) VALUES('old.md',1,1,'hello',NULL,0,'x',0,5)"
        )
        con.commit()
        con.close()
        con = connect(self.root)  # миграция
        try:
            self.assertEqual(con.execute("SELECT value FROM meta WHERE key='schema_version'").fetchone()["value"], "2")
            rows = con.execute("SELECT path,start_line FROM chunks ORDER BY start_line").fetchall()
            self.assertEqual([(r["path"], r["start_line"]) for r in rows], [("old.md", 1)])
            # теперь несколько чанков на файл — не падают
            con.execute(
                "INSERT INTO chunks(path,start_line,end_line,text,embedding,dim,hash,mtime,size,embed_kind) "
                "VALUES('old.md',2,2,'world',NULL,0,'x',0,5,'hash')"
            )
            con.commit()
            self.assertEqual(con.execute("SELECT COUNT(*) AS n FROM chunks").fetchone()["n"], 2)
        finally:
            con.close()


class StatsTests(StoreTestCase):
    def test_stats_keys(self):
        self.write("a.md", "документ")
        ingest_directory(self.root, allow_hash=True)
        s = stats(self.root)
        for key in ("chunks", "docs", "fts_rows", "embedded_chunks", "dims", "embed_kind", "schema_version", "root", "docs_dir", "db", "db_bytes"):
            self.assertIn(key, s)
        self.assertEqual(s["dims"], [768])
        self.assertGreater(s["db_bytes"], 0)


if __name__ == "__main__":
    unittest.main()
