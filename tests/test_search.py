"""Тесты гибридного поиска: FTS-экранирование, RRF, деградация без backend."""

import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from hddrag_mcp.store import _fts_query, ingest_directory, rag_search  # noqa: E402

DEAD_URL = "http://127.0.0.1:9/v1/embeddings"


class FtsQueryTests(unittest.TestCase):
    def test_tokens_quoted_and_joined_with_or(self):
        self.assertEqual(_fts_query("Кит РЫБА кит"), '"кит" OR "рыба"')

    def test_special_chars_never_reach_fts(self):
        for q in ['"unclosed', "a (b) c*", "NEAR(a b)", "foo -bar", "x^2", "'quote", "a AND OR NOT b", "[bracket]"]:
            out = _fts_query(q)
            for ch in "()*^-":
                self.assertNotIn(ch, out)

    def test_empty(self):
        self.assertEqual(_fts_query("   "), "")


class SearchTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.root = self._tmp.name
        self.docs = Path(self.root) / "docs"
        self.docs.mkdir()
        (self.docs / "a.md").write_text("кит плавает в океане", encoding="utf-8")
        (self.docs / "b.md").write_text("медведь спит в берлоге", encoding="utf-8")
        (self.docs / "c.md").write_text("рыба водится в реке", encoding="utf-8")
        ingest_directory(self.root, allow_hash=True)

    def tearDown(self):
        self._tmp.cleanup()

    def test_exact_token_ranks_first(self):
        hits = rag_search(self.root, "кит", k=5, allow_hash=True)
        self.assertTrue(hits)
        self.assertEqual(hits[0]["path"], "a.md")
        self.assertEqual(hits[0]["start_line"], 1)
        for h in hits:
            self.assertIn("score", h)
            self.assertIn("text", h)

    def test_special_char_query_does_not_crash(self):
        for q in ['кит ( OR " *', "NEAR(кит медведь)", "кит -медведь", "*"]:
            hits = rag_search(self.root, q, k=5, allow_hash=True)
            self.assertIsInstance(hits, list)

    def test_k_and_clamp(self):
        self.assertLessEqual(len(rag_search(self.root, "океане реке берлоге", k=100, allow_hash=True)), 20)
        self.assertEqual(len(rag_search(self.root, "океане реке берлоге", k=1, allow_hash=True)), 1)

    def test_empty_query(self):
        self.assertEqual(rag_search(self.root, "   ", allow_hash=True), [])

    def test_text_truncated_to_max_chars(self):
        long_text = "запуск " + "w" * 500
        (self.docs / "long.md").write_text(long_text, encoding="utf-8")
        ingest_directory(self.root, allow_hash=True)
        hits = rag_search(self.root, "запуск", k=3, allow_hash=True, max_chars=200)
        self.assertTrue(hits)
        for h in hits:
            self.assertLessEqual(len(h["text"]), 200)

    def test_degrades_to_fts_when_backend_down(self):
        # имитируем индекс с http-эмбеддингами: backend недоступен → работает FTS
        from hddrag_mcp.store import connect

        con = connect(self.root)
        con.execute("UPDATE meta SET value='http' WHERE key='embed_kind'")
        con.commit()
        con.close()
        hits = rag_search(self.root, "кит", k=5, embed_url=DEAD_URL, allow_hash=False)
        self.assertTrue(hits)
        self.assertEqual(hits[0]["path"], "a.md")

    def test_hash_mode_query(self):
        hits = rag_search(self.root, "медведь", k=3, embed_url=DEAD_URL, allow_hash=False)
        self.assertEqual(hits[0]["path"], "b.md")


if __name__ == "__main__":
    unittest.main()
