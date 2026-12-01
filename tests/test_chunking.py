"""Тесты нарезки текста на чанки."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from hddrag_mcp.store import chunk_text  # noqa: E402


class ChunkTextTests(unittest.TestCase):
    def test_empty_and_whitespace(self):
        self.assertEqual(chunk_text(""), [])
        self.assertEqual(chunk_text("   \n\t\n  "), [])

    def test_small_text_single_chunk(self):
        text = "строка один\nстрока два\nстрока три"
        chunks = chunk_text(text, max_chars=200, overlap=60)
        self.assertEqual(len(chunks), 1)
        self.assertEqual(chunks[0]["text"], text)
        self.assertEqual(chunks[0]["start_line"], 1)
        self.assertEqual(chunks[0]["end_line"], 3)

    def test_line_numbers_match_content(self):
        lines = [f"line-{i:02d} " + "x" * 20 for i in range(1, 21)]
        text = "\n".join(lines)
        chunks = chunk_text(text, max_chars=200, overlap=50)
        self.assertGreater(len(chunks), 1)
        for ch in chunks:
            expected = "\n".join(lines[ch["start_line"] - 1 : ch["end_line"]])
            self.assertEqual(ch["text"], expected)

    def test_size_cap_and_overlap(self):
        lines = [f"line-{i:02d} " + "x" * 28 for i in range(1, 31)]
        text = "\n".join(lines)
        max_chars, overlap = 200, 60
        chunks = chunk_text(text, max_chars=max_chars, overlap=overlap)
        self.assertGreater(len(chunks), 2)
        for ch in chunks:
            self.assertLessEqual(len(ch["text"]), max_chars)
        # покрытие строк непрерывно: чанки перекрываются, дыр нет
        self.assertEqual(chunks[0]["start_line"], 1)
        self.assertEqual(chunks[-1]["end_line"], len(lines))
        for a, b in zip(chunks, chunks[1:]):
            self.assertGreaterEqual(a["end_line"], b["start_line"])
            self.assertLessEqual(b["start_line"], a["end_line"] + 1)
        # перекрытие реально есть
        self.assertGreater(chunks[0]["end_line"], chunks[1]["start_line"])

    def test_oversized_single_line_is_split(self):
        line = "y" * 500
        chunks = chunk_text(line, max_chars=200, overlap=50)
        self.assertEqual(len(chunks), 3)
        self.assertEqual([c["text"] for c in chunks], [line[0:200], line[150:350], line[300:500]])
        for ch in chunks:
            self.assertLessEqual(len(ch["text"]), 200)
            self.assertEqual((ch["start_line"], ch["end_line"]), (1, 1))
        for a, b in zip(chunks, chunks[1:]):
            self.assertEqual(a["text"][-50:], b["text"][:50])  # перекрытие 50 символов

    def test_clamps(self):
        text = "a" * 5000
        chunks = chunk_text(text, max_chars=5, overlap=10_000)
        for ch in chunks:
            self.assertLessEqual(len(ch["text"]), 12_000)
        self.assertGreater(len(chunks), 1)

    def test_crlf_normalized(self):
        chunks = chunk_text("a\r\nb\r\nc", max_chars=200, overlap=60)
        self.assertEqual(chunks[0]["text"], "a\nb\nc")
        self.assertEqual(chunks[0]["end_line"], 3)


if __name__ == "__main__":
    unittest.main()
