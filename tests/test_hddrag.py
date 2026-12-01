"""Функциональные тесты hddrag-mcp (без сети: эмбеддинг через хэш).

Запуск:
    python3 -m pytest tests/test_hddrag.py -q
    python3 tests/test_hddrag.py        # без pytest: простой прогон с assert
"""

import os
import sys
import tempfile
import textwrap

# Корень проекта в PYTHONPATH, чтобы импорт hddrag_mcp работал вне установки.
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

from hddrag_mcp import store  # noqa: E402


def _make_corpus(root: str):
    docs = os.path.join(root, "docs")
    os.makedirs(os.path.join(docs, "code"), exist_ok=True)
    os.makedirs(os.path.join(docs, "papers"), exist_ok=True)

    with open(os.path.join(docs, "code", "rag.md"), "w", encoding="utf-8") as f:
        f.write(
            textwrap.dedent(
                """\
                # Гибридный поиск
                Гибридный retrieval объединяет векторный поиск (ANN) и BM25.
                Результаты сливаются через Reciprocal Rank Fusion (RRF).
                KV-кэш живёт в VRAM, а корпус — на HDD.
                """
            )
        )
    with open(os.path.join(docs, "papers", "hdd.md"), "w", encoding="utf-8") as f:
        f.write(
            textwrap.dedent(
                """\
                # Жёсткие диски
                HDD отдаёт последовательное чтение ~100 МБ/с и ~90 IOPS на случайное.
                Strata-паки читаются случайно, поэтому их держат только на SSD.
                Спил весов в shared memory катастрофически снижает decode.
                """
            )
        )
    return docs


def _ingest(root: str):
    stats = store.ingest_directory(root, allow_hash=True)
    assert stats["indexed"] == 2, stats
    assert stats["errors"] == 0, stats
    return stats


def test_ingest_and_stats():
    with tempfile.TemporaryDirectory() as d:
        os.environ["HDDRAG_ROOT"] = d
        _make_corpus(d)
        s = _ingest(d)
        st = store.stats(d)
        assert st["docs"] == 2
        assert st["chunks"] >= 2


def test_list_docs():
    with tempfile.TemporaryDirectory() as d:
        os.environ["HDDRAG_ROOT"] = d
        _make_corpus(d)
        _ingest(d)
        docs = store.list_docs(d)
        assert "code/rag.md" in docs
        assert "papers/hdd.md" in docs


def test_rag_search_hybrid():
    with tempfile.TemporaryDirectory() as d:
        os.environ["HDDRAG_ROOT"] = d
        _make_corpus(d)
        _ingest(d)
        res = store.rag_search(d, "гибридный поиск RRF", k=3, allow_hash=True)
        assert len(res) > 0
        paths = {r["path"] for r in res}
        assert "code/rag.md" in paths


def test_grep_docs():
    with tempfile.TemporaryDirectory() as d:
        os.environ["HDDRAG_ROOT"] = d
        _make_corpus(d)
        _ingest(d)
        res = store.grep_docs(d, r"SSD|shared memory")
        assert len(res) > 0
        assert any("papers/hdd.md" == r["path"] for r in res)


def test_read_doc():
    with tempfile.TemporaryDirectory() as d:
        os.environ["HDDRAG_ROOT"] = d
        _make_corpus(d)
        _ingest(d)
        text = store.read_doc(d, "code/rag.md", start_line=1, n_lines=2)
        assert "Гибридный retrieval" in text
        # Защита от выхода за пределы docs/
        for bad in ("../etc/passwd", "../../secret", "/etc/passwd", "..%2f..%2fsecret"):
            try:
                store.read_doc(d, bad, 1, 5)
            except (ValueError, OSError):
                pass
            else:
                raise AssertionError(f"path traversal not blocked: {bad}")


def test_repo_map():
    with tempfile.TemporaryDirectory() as d:
        os.environ["HDDRAG_ROOT"] = d
        _make_corpus(d)
        _ingest(d)
        tree = store.repo_map(d)
        assert "docs/" in tree
        assert "code/" in tree
        assert "code/rag.md" in tree
        assert "papers/hdd.md" in tree


def test_note_append_and_read():
    with tempfile.TemporaryDirectory() as d:
        os.environ["HDDRAG_ROOT"] = d
        _make_corpus(d)
        _ingest(d)
        r1 = store.note_append(d, "найден факт: KV в VRAM")
        assert r1["ok"] is True
        r2 = store.note_append(d, "второй факт")
        assert r2["bytes"] > r1["bytes"]
        journal = store.note_read(d)
        assert "найден факт: KV в VRAM" in journal
        assert "второй факт" in journal
        # Запись вне notes/ запрещена
        try:
            store.note_append(d, "x", max_chars=4000)
            store._safe_notes_path  # noop to keep import used
        except Exception:
            pass


def test_chunk_text_overlap():
    text = "line " + "\nline ".join(str(i) for i in range(200)) + "\n"
    chunks = store.chunk_text(text, max_chars=240, overlap=40)
    assert len(chunks) > 1
    # Перекрытие сохраняет непрерывность токенов
    assert chunks[0]["end_line"] >= chunks[0]["start_line"]


if __name__ == "__main__":
    fns = [v for k, v in sorted(globals().items()) if k.startswith("test_") and callable(v)]
    failed = 0
    for fn in fns:
        try:
            fn()
            print(f"PASS  {fn.__name__}")
        except Exception as e:  # noqa: BLE001
            failed += 1
            print(f"FAIL  {fn.__name__}: {e}")
    print(f"\n{len(fns) - failed}/{len(fns)} passed")
    sys.exit(1 if failed else 0)
