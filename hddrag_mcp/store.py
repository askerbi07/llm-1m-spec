import bisect
import hashlib
import json
import math
import os
import re
import sqlite3
import urllib.request
from array import array
from pathlib import Path

DEFAULT_EMBED_URL = "http://127.0.0.1:1235/v1/embeddings"
EMBED_MODEL = "nomic-embed-text-v1.5"
SUPPORTED_SUFFIXES = {".md", ".markdown", ".txt", ".text", ".json", ".yaml", ".yml", ".toml", ".ini", ".cfg", ".py", ".js", ".ts", ".tsx", ".jsx", ".rs", ".go", ".c", ".h", ".cpp", ".hpp", ".java", ".kt", ".sh", ".ps1", ".bat", ".sql", ".html", ".css", ".scss"}


def default_root() -> Path:
    if os.name == "nt":
        return Path(os.environ.get("HDDRAG_ROOT", r"E:\LLM"))
    return Path(os.environ.get("HDDRAG_ROOT", "/mnt/llm"))


def resolve_root(root: str | os.PathLike[str] | None = None) -> Path:
    return Path(root).expanduser().resolve() if root else default_root().resolve()


def docs_dir(root: str | os.PathLike[str] | None = None) -> Path:
    return resolve_root(root) / "docs"


def db_path(root: str | os.PathLike[str] | None = None) -> Path:
    return resolve_root(root) / "index" / "hddrag.sqlite"


def connect(root: str | os.PathLike[str] | None = None) -> sqlite3.Connection:
    path = db_path(root)
    path.parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(path, timeout=30)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA journal_mode=WAL")
    con.execute("PRAGMA synchronous=NORMAL")
    con.executescript(
        """
        CREATE TABLE IF NOT EXISTS chunks (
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
        CREATE VIRTUAL TABLE IF NOT EXISTS chunks_fts USING fts5(
            path,
            start_line UNINDEXED,
            end_line UNINDEXED,
            text,
            tokenize='unicode61'
        );
        CREATE INDEX IF NOT EXISTS idx_chunks_path ON chunks(path);
        """
    )
    return con


def _line_starts(text: str) -> list[int]:
    starts = [0]
    for i, ch in enumerate(text):
        if ch == "\n":
            starts.append(i + 1)
    return starts


def _line_at(starts: list[int], offset: int) -> int:
    return max(1, bisect.bisect_right(starts, offset))


def chunk_text(text: str, max_chars: int = 2400, overlap: int = 400) -> list[dict]:
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    if not text.strip():
        return []
    max_chars = max(200, min(12000, max_chars))
    overlap = max(0, min(max_chars // 2, overlap))
    step = max(1, max_chars - overlap)
    starts = _line_starts(text)
    out: list[dict] = []
    for offset in range(0, len(text), step):
        piece = text[offset : offset + max_chars]
        if not piece.strip():
            continue
        start_line = _line_at(starts, offset)
        end_line = _line_at(starts, min(len(text) - 1, offset + len(piece) - 1))
        out.append({"text": piece, "start_line": start_line, "end_line": max(start_line, end_line)})
        if offset + max_chars >= len(text):
            break
    return out


def normalize(vec: list[float]) -> list[float]:
    norm = math.sqrt(sum(x * x for x in vec))
    if norm <= 1e-12:
        return vec
    return [x / norm for x in vec]


def hash_embedding(text: str, dim: int = 768) -> list[float]:
    seed = hashlib.sha256(text.encode("utf-8")).digest()
    values: list[float] = []
    counter = 0
    while len(values) < dim:
        block = hashlib.sha256(seed + counter.to_bytes(4, "little")).digest()
        values.extend((b / 127.5 - 1.0) for b in block)
        counter += 1
    return normalize(values[:dim])


def embed_text(text: str, prefix: str, url: str = DEFAULT_EMBED_URL, timeout: float = 30.0) -> list[float]:
    payload = json.dumps({"model": EMBED_MODEL, "input": f"{prefix}{text}"}).encode("utf-8")
    req = urllib.request.Request(url, data=payload, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    vec = data["data"][0]["embedding"]
    return normalize([float(x) for x in vec])


def _pack(vec: list[float]) -> bytes:
    return array("f", vec).tobytes()


def _unpack(blob: bytes | None) -> list[float]:
    if not blob:
        return []
    arr = array("f")
    arr.frombytes(blob)
    return arr.tolist()


def _cosine(a: list[float], b: list[float]) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    if na <= 1e-12 or nb <= 1e-12:
        return 0.0
    return dot / (na * nb)


def _safe_path(root: Path, rel: str) -> Path:
    docs = docs_dir(root)
    p = (docs / rel).resolve()
    if not p.is_relative_to(docs):
        raise ValueError("path outside docs/")
    return p


def _relative(root: Path, path: Path) -> str:
    return path.resolve().relative_to(docs_dir(root)).as_posix()


def _delete_chunks(con: sqlite3.Connection, rel: str) -> None:
    con.execute("DELETE FROM chunks_fts WHERE path = ?", (rel,))
    con.execute("DELETE FROM chunks WHERE path = ?", (rel,))


def ingest_file(root: Path, path: Path, embed_url: str, allow_hash: bool, max_chars: int, overlap: int) -> str:
    text = path.read_text(encoding="utf-8", errors="replace")
    digest = hashlib.sha256(text.encode("utf-8")).hexdigest()
    st = path.stat()
    rel = _relative(root, path)
    con = connect(root)
    try:
        row = con.execute("SELECT hash FROM chunks WHERE path = ? LIMIT 1", (rel,)).fetchone()
        if row and row["hash"] == digest:
            return "skip"
        _delete_chunks(con, rel)
        chunks = chunk_text(text, max_chars=max_chars, overlap=overlap)
        if not chunks:
            _delete_chunks(con, rel)
            con.commit()
            return "empty"
        for ch in chunks:
            if allow_hash:
                vec = hash_embedding(ch["text"])
            else:
                vec = embed_text(ch["text"], "search_document: ", embed_url)
            con.execute(
                "INSERT INTO chunks(path,start_line,end_line,text,embedding,dim,hash,mtime,size) VALUES(?,?,?,?,?,?,?,?,?)",
                (rel, ch["start_line"], ch["end_line"], ch["text"], _pack(vec), len(vec), digest, st.st_mtime, st.st_size),
            )
            con.execute(
                "INSERT INTO chunks_fts(path,start_line,end_line,text) VALUES(?,?,?,?)",
                (rel, ch["start_line"], ch["end_line"], ch["text"]),
            )
        con.commit()
        return "index"
    except Exception:
        con.rollback()
        raise
    finally:
        con.close()


def ingest_directory(
    root: str | os.PathLike[str] | None = None,
    embed_url: str = DEFAULT_EMBED_URL,
    allow_hash: bool = False,
    max_chars: int = 2400,
    overlap: int = 400,
) -> dict:
    r = resolve_root(root)
    docs = docs_dir(r)
    docs.mkdir(parents=True, exist_ok=True)
    stats = {"indexed": 0, "skipped": 0, "empty": 0, "errors": 0, "files": 0, "error_messages": []}
    for path in sorted(docs.rglob("*")):
        if not path.is_file() or path.suffix.lower() not in SUPPORTED_SUFFIXES:
            continue
        stats["files"] += 1
        try:
            result = ingest_file(r, path, embed_url, allow_hash, max_chars, overlap)
            if result == "index":
                stats["indexed"] += 1
            elif result == "empty":
                stats["empty"] += 1
            else:
                stats["skipped"] += 1
        except Exception as exc:
            stats["errors"] += 1
            if len(stats["error_messages"]) < 10:
                stats["error_messages"].append(f"{path.name}: {type(exc).__name__}: {exc}")
    return stats


def list_docs(root: str | os.PathLike[str] | None = None, limit: int = 5000) -> list[str]:
    con = connect(root)
    try:
        rows = con.execute("SELECT path FROM chunks GROUP BY path ORDER BY path LIMIT ?", (max(1, limit),)).fetchall()
        return [r["path"] for r in rows]
    finally:
        con.close()


def read_doc(root: str | os.PathLike[str] | None, rel: str, start_line: int = 1, n_lines: int = 200, max_chars: int = 8000) -> str:
    path = _safe_path(resolve_root(root), rel)
    start_line = max(1, int(start_line))
    n_lines = max(1, min(500, int(n_lines)))
    out: list[str] = []
    with path.open("r", encoding="utf-8", errors="replace") as f:
        for i, line in enumerate(f, start=1):
            if i < start_line:
                continue
            if len(out) >= n_lines:
                break
            out.append(f"{i}: {line.rstrip(chr(10))}")
    return "\n".join(out)[:max_chars]


def _fts_search(con: sqlite3.Connection, query: str, limit: int) -> list[dict]:
    try:
        rows = con.execute(
            """
            SELECT c.path, c.start_line, c.end_line, c.text
            FROM chunks_fts f
            JOIN chunks c ON c.path = f.path AND c.start_line = f.start_line
            WHERE chunks_fts MATCH ?
            ORDER BY bm25(chunks_fts)
            LIMIT ?
            """,
            (query, max(1, limit)),
        ).fetchall()
        return [dict(r) for r in rows]
    except sqlite3.OperationalError:
        return []


def _vector_search(con: sqlite3.Connection, query_vec: list[float], limit: int) -> list[dict]:
    rows = con.execute("SELECT path,start_line,end_line,text,embedding FROM chunks WHERE embedding IS NOT NULL").fetchall()
    scored = []
    for r in rows:
        score = _cosine(query_vec, _unpack(r["embedding"]))
        if score > 0:
            scored.append((score, r))
    scored.sort(key=lambda x: x[0], reverse=True)
    return [
        {"path": r["path"], "start_line": r["start_line"], "end_line": r["end_line"], "text": r["text"]}
        for _, r in scored[: max(1, limit)]
    ]


def rag_search(
    root: str | os.PathLike[str] | None,
    query: str,
    k: int = 6,
    embed_url: str = DEFAULT_EMBED_URL,
    allow_hash: bool = False,
    max_chars: int = 8000,
) -> list[dict]:
    k = max(1, min(20, int(k)))
    con = connect(root)
    try:
        fts = _fts_search(con, query, max(k * 4, 8))
        vec: list[dict] = []
        if allow_hash:
            qvec = hash_embedding(query)
        else:
            qvec = embed_text(query, "search_query: ", embed_url)
        vec = _vector_search(con, qvec, max(k * 4, 8))
        scores: dict[tuple[str, int], float] = {}
        texts: dict[tuple[str, int], dict] = {}
        for rank, item in enumerate(fts):
            key = (item["path"], int(item["start_line"]))
            scores[key] = scores.get(key, 0.0) + 1.0 / (60 + rank)
            texts[key] = item
        for rank, item in enumerate(vec):
            key = (item["path"], int(item["start_line"]))
            scores[key] = scores.get(key, 0.0) + 1.0 / (60 + rank)
            texts[key] = item
        ordered = sorted(scores.items(), key=lambda x: x[1], reverse=True)[:k]
        return [texts[key] for key, _ in ordered]
    finally:
        con.close()


def grep_docs(root: str | os.PathLike[str] | None, pattern: str, k: int = 20, max_chars: int = 8000) -> list[dict]:
    r = resolve_root(root)
    docs = docs_dir(r)
    rx = re.compile(pattern)
    out: list[dict] = []
    for path in sorted(docs.rglob("*")):
        if not path.is_file() or path.suffix.lower() not in SUPPORTED_SUFFIXES:
            continue
        try:
            text = path.read_text(encoding="utf-8", errors="replace")
        except OSError:
            continue
        rel = _relative(r, path)
        for i, line in enumerate(text.replace("\r\n", "\n").split("\n"), start=1):
            if rx.search(line):
                out.append({"path": rel, "line": i, "text": line[:max_chars]})
                if len(out) >= max(1, k):
                    return out
    return out


def stats(root: str | os.PathLike[str] | None = None) -> dict:
    con = connect(root)
    try:
        chunks = con.execute("SELECT COUNT(*) AS n FROM chunks").fetchone()["n"]
        docs = con.execute("SELECT COUNT(DISTINCT path) AS n FROM chunks").fetchone()["n"]
        return {"chunks": chunks, "docs": docs, "db": str(db_path(root))}
    finally:
        con.close()


def _notes_dir(root: str | os.PathLike[str] | None = None) -> Path:
    return resolve_root(root) / "notes"


def _safe_notes_path(root: Path, rel: str) -> Path:
    notes = _notes_dir(root)
    notes.mkdir(parents=True, exist_ok=True)
    p = (notes / rel).resolve()
    if not p.is_relative_to(notes):
        raise ValueError("path outside notes/")
    return p


def repo_map(
    root: str | os.PathLike[str] | None = None,
    max_lines: int = 4000,
    max_depth: int = 5,
) -> str:
    """Read-only карта корпуса (L2/L3): дерево docs/ + метаданные summaries/notes/.

    Не читает содержимое документов — только структуру, размеры файлов и
    число проиндексированных чанков из БД. Допускается вызывать без индекса.
    """
    r = resolve_root(root)
    docs = docs_dir(r)
    lines: list[str] = []
    con = None
    try:
        con = connect(r)
        rows = con.execute(
            "SELECT path, COUNT(*) AS n, SUM(size) AS size FROM chunks GROUP BY path"
        ).fetchall()
        chunk_map = {row["path"]: (row["n"], row["size"] or 0) for row in rows}
    except Exception:
        chunk_map = {}
    finally:
        if con is not None:
            con.close()

    def walk(d: Path, depth: int) -> None:
        if depth > max_depth:
            return
        try:
            entries = sorted(d.iterdir(), key=lambda p: (p.is_file(), p.name.lower()))
        except OSError:
            return
        for entry in entries:
            if entry.name.startswith("."):
                continue
            rel = entry.relative_to(docs).as_posix()
            if entry.is_dir():
                lines.append(f"{'  ' * depth}{rel}/")
                walk(entry, depth + 1)
            else:
                n, size = chunk_map.get(rel, (0, 0))
                size_kb = size / 1024 if size else 0
                tag = f" [{n} чанк(ов), {size_kb:.0f} КБ]" if n else " [не индексирован]"
                lines.append(f"{'  ' * depth}{rel}{tag}")

    lines.append("docs/")
    if docs.exists():
        walk(docs, 1)
    else:
        lines.append("  (docs/ отсутствует)")

    # Метаданные сопутствующих каталогов (без раскрытия содержимого).
    for extra in ("summaries", "notes"):
        d = r / extra
        if d.exists():
            try:
                count = sum(1 for _ in d.iterdir() if _.is_file())
            except OSError:
                count = 0
            lines.append(f"{extra}/  ({count} файл(ов))")

    out = "\n".join(lines)
    return out if len(out) <= max_lines else out[:max_lines] + "\n… (обрезано)"


def note_append(
    root: str | os.PathLike[str] | None,
    text: str,
    max_chars: int = 4000,
) -> dict:
    """ЕДИНСТВЕННЫЙ инструмент записи: только в notes/, строго append-only."""
    if not isinstance(text, str) or not text.strip():
        raise ValueError("note_append: пустой текст")
    safe = text.replace("\x00", "").replace("\r\n", "\n")
    safe = "".join(ch for ch in safe if ch == "\n" or ch >= " " or ch in "\t\n")
    if len(safe) > max_chars:
        safe = safe[:max_chars]
    p = _safe_notes_path(resolve_root(root), "journal.md")
    stamp = ""
    try:
        from datetime import datetime

        stamp = datetime.now().isoformat(timespec="seconds")
    except Exception:
        stamp = ""
    with p.open("a", encoding="utf-8") as f:
        f.write(f"\n- [{stamp}] {safe}")
    return {"ok": True, "file": str(p), "bytes": p.stat().st_size}


def note_read(
    root: str | os.PathLike[str] | None,
    lines: int = 200,
    max_chars: int = 8000,
) -> str:
    """Чтение журнала notes/ (только notes/, read-only). Возвращает последние `lines` строк."""
    p = _notes_dir(resolve_root(root)) / "journal.md"
    if not p.exists():
        return "(notes/journal.md пуст или отсутствует)"
    all_lines: list[str] = []
    with p.open("r", encoding="utf-8", errors="replace") as f:
        for line in f:
            all_lines.append(line.rstrip("\n"))
    tail = all_lines[-max(1, lines):]
    return "\n".join(tail)[:max_chars]