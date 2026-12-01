"""HDD-backed document store: chunking, embeddings and hybrid search (FTS5 + vectors).

Layout under the corpus root (``HDDRAG_ROOT``):

    <root>/docs/               # документы (md, txt, исходники...)
    <root>/index/hddrag.sqlite # индекс: чанки, fts5, эмбеддинги

Поиск гибридный: FTS5 (bm25) + векторный (cosine), слияние — RRF.
Эмбеддинги — через OpenAI-совместимый endpoint (LM Studio и т.п.),
с детерминированным hash-фолбэком, если backend недоступен.
"""

import hashlib
import json
import math
import os
import re
import sqlite3
import urllib.error
import urllib.request
from array import array
from pathlib import Path

DEFAULT_EMBED_URL = "http://127.0.0.1:1235/v1/embeddings"
EMBED_MODEL = "nomic-embed-text-v1.5"
SUPPORTED_SUFFIXES = {".md", ".markdown", ".txt", ".text", ".json", ".yaml", ".yml", ".toml", ".ini", ".cfg", ".py", ".js", ".ts", ".tsx", ".jsx", ".rs", ".go", ".c", ".h", ".cpp", ".hpp", ".java", ".kt", ".sh", ".ps1", ".bat", ".sql", ".html", ".css", ".scss"}

SCHEMA_VERSION = 2
EMBED_KIND_HASH = "hash"
EMBED_KIND_HTTP = "http"
EMBED_KIND_MIXED = "mixed"

_RRF_K = 60
_MAX_FTS_TOKENS = 64


class EmbeddingError(RuntimeError):
    """Эмбеддинг-бэкенд недоступен или вернул мусор."""


# --------------------------------------------------------------------------- #
# корневые пути
# --------------------------------------------------------------------------- #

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


# --------------------------------------------------------------------------- #
# sqlite: схема и миграции
# --------------------------------------------------------------------------- #

_CHUNKS_DDL = """
CREATE TABLE IF NOT EXISTS chunks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    path TEXT NOT NULL,
    start_line INTEGER NOT NULL,
    end_line INTEGER NOT NULL,
    text TEXT NOT NULL,
    embedding BLOB,
    dim INTEGER,
    hash TEXT NOT NULL,
    mtime REAL,
    size INTEGER,
    embed_kind TEXT NOT NULL DEFAULT 'http',
    UNIQUE(path, start_line)
);
CREATE INDEX IF NOT EXISTS idx_chunks_path ON chunks(path);
"""

_FTS_DDL = """
CREATE VIRTUAL TABLE IF NOT EXISTS chunks_fts USING fts5(
    path,
    start_line UNINDEXED,
    end_line UNINDEXED,
    text,
    tokenize='unicode61'
);
"""

_META_DDL = """
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
"""


def _meta_get(con: sqlite3.Connection, key: str, default: str | None = None) -> str | None:
    row = con.execute("SELECT value FROM meta WHERE key = ?", (key,)).fetchone()
    return row["value"] if row else default


def _meta_set(con: sqlite3.Connection, key: str, value: str) -> None:
    con.execute("INSERT INTO meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", (key, value))


def _legacy_single_path_unique(con: sqlite3.Connection) -> bool:
    """Старый слой имел UNIQUE(path) — из-за него лез только один чанк на файл."""
    for row in con.execute("PRAGMA index_list('chunks')").fetchall():
        if not row["unique"]:
            continue
        cols = [r["name"] for r in con.execute(f"PRAGMA index_info('{row['name']}')").fetchall()]
        if cols == ["path"]:
            return True
    return False


def _has_column(con: sqlite3.Connection, table: str, column: str) -> bool:
    cols = {r["name"] for r in con.execute(f"PRAGMA table_info({table})").fetchall()}
    return column in cols


def _migrate(con: sqlite3.Connection) -> None:
    con.executescript(_META_DDL + _CHUNKS_DDL + _FTS_DDL)
    version = int(_meta_get(con, "schema_version", "0") or 0)
    if version >= SCHEMA_VERSION and _has_column(con, "chunks", "embed_kind"):
        return
    if _legacy_single_path_unique(con):
        con.execute("ALTER TABLE chunks RENAME TO chunks_legacy")
        con.execute("DROP INDEX IF EXISTS idx_chunks_path")
        con.executescript(_CHUNKS_DDL)
        legacy_kind = "embed_kind" if _has_column(con, "chunks_legacy", "embed_kind") else None
        kind_sel = "embed_kind" if legacy_kind else "'http'"
        con.execute(
            f"INSERT INTO chunks(id,path,start_line,end_line,text,embedding,dim,hash,mtime,size,embed_kind) "
            f"SELECT id,path,start_line,end_line,text,embedding,dim,hash,mtime,size,{kind_sel} FROM chunks_legacy"
        )
        con.execute("DROP TABLE chunks_legacy")
    elif not _has_column(con, "chunks", "embed_kind"):
        con.execute("ALTER TABLE chunks ADD COLUMN embed_kind TEXT NOT NULL DEFAULT 'http'")
    _meta_set(con, "schema_version", str(SCHEMA_VERSION))
    con.commit()


def connect(root: str | os.PathLike[str] | None = None) -> sqlite3.Connection:
    path = db_path(root)
    path.parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(path, timeout=30)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA journal_mode=WAL")
    con.execute("PRAGMA synchronous=NORMAL")
    _migrate(con)
    return con


# --------------------------------------------------------------------------- #
# чанкинг по границам строк
# --------------------------------------------------------------------------- #

def chunk_text(text: str, max_chars: int = 2400, overlap: int = 400) -> list[dict]:
    """Нарезать текст на чанки по границам строк.

    Чанк не превышает ``max_chars`` (кроме единой сверхдлинной строки —
    она жёстко режется), соседние чанки перекрываются примерно на
    ``overlap`` символов. Номера строк — 1-based, включительно.
    """
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    if not text.strip():
        return []
    max_chars = max(200, min(12000, int(max_chars)))
    overlap = max(0, min(max_chars // 2, int(overlap)))
    lines = text.split("\n")
    n = len(lines)
    out: list[dict] = []
    i = 0
    while i < n:
        if len(lines[i]) > max_chars:
            # сверхдлинная строка: жёсткая нарезка без разрыва на середине соседей
            line = lines[i]
            step = max(1, max_chars - overlap)
            for off in range(0, len(line), step):
                piece = line[off : off + max_chars]
                if piece:
                    out.append({"text": piece, "start_line": i + 1, "end_line": i + 1})
                if off + max_chars >= len(line):
                    break
            i += 1
            continue
        j = i
        cur = 0
        while j < n:
            add = len(lines[j]) + (0 if j == i else 1)
            if j > i and cur + add > max_chars:
                break
            cur += add
            j += 1
        piece = "\n".join(lines[i:j])
        if piece.strip():
            out.append({"text": piece, "start_line": i + 1, "end_line": j})
        if j >= n:
            break
        # отступ назад: повторяем хвост ~overlap символов в следующем чанке
        k = j
        back = 0
        while k - 1 > i and back < overlap:
            back += len(lines[k - 1]) + 1
            k -= 1
        i = k if k > i else j
    return out


# --------------------------------------------------------------------------- #
# эмбеддинги
# --------------------------------------------------------------------------- #

def normalize(vec: list[float]) -> list[float]:
    norm = math.sqrt(sum(x * x for x in vec))
    if norm <= 1e-12:
        return vec
    return [x / norm for x in vec]


def hash_embedding(text: str, dim: int = 768) -> list[float]:
    """Детерминированный эмбеддинг-заглушка: стабильный, нормированный.

    Семантики не несёт, но позволяет системе работать без backend.
    """
    seed = hashlib.sha256(text.encode("utf-8")).digest()
    values: list[float] = []
    counter = 0
    while len(values) < dim:
        block = hashlib.sha256(seed + counter.to_bytes(4, "little")).digest()
        values.extend((b / 127.5 - 1.0) for b in block)
        counter += 1
    return normalize(values[:dim])


def embed_texts(
    texts: list[str],
    prefix: str,
    url: str = DEFAULT_EMBED_URL,
    timeout: float = 30.0,
    batch_size: int = 16,
) -> list[list[float]]:
    """Батчевый запрос к OpenAI-совместимому /v1/embeddings."""
    if not texts:
        return []
    out: list[list[float]] = []
    for start in range(0, len(texts), max(1, batch_size)):
        batch = texts[start : start + max(1, batch_size)]
        payload = json.dumps({"model": EMBED_MODEL, "input": [prefix + t for t in batch]}).encode("utf-8")
        req = urllib.request.Request(url, data=payload, headers={"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                data = json.loads(resp.read().decode("utf-8"))
        except (urllib.error.URLError, OSError, ValueError) as exc:
            raise EmbeddingError(f"embedding backend failed: {exc}") from exc
        items = data.get("data") or []
        if len(items) != len(batch):
            raise EmbeddingError(f"embedding backend returned {len(items)} vectors for {len(batch)} inputs")
        items = sorted(items, key=lambda d: d.get("index", 0))
        for item in items:
            vec = item.get("embedding")
            if not isinstance(vec, list) or not vec:
                raise EmbeddingError("embedding backend returned an empty vector")
            out.append(normalize([float(x) for x in vec]))
    return out


def embed_text(text: str, prefix: str, url: str = DEFAULT_EMBED_URL, timeout: float = 30.0) -> list[float]:
    return embed_texts([text], prefix, url, timeout)[0]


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


# --------------------------------------------------------------------------- #
# пути и удаление
# --------------------------------------------------------------------------- #

def _safe_path(root: Path, rel: str) -> Path:
    docs = docs_dir(root)
    p = (docs / rel).resolve()
    if not p.is_relative_to(docs):
        raise ValueError("path outside docs/")
    return p


def _relative(root: Path, path: Path) -> str:
    return path.resolve().relative_to(docs_dir(root)).as_posix()


def _delete_chunks(con: sqlite3.Connection, rel: str) -> int:
    con.execute("DELETE FROM chunks_fts WHERE path = ?", (rel,))
    cur = con.execute("DELETE FROM chunks WHERE path = ?", (rel,))
    return cur.rowcount or 0


def delete_doc(root: str | os.PathLike[str] | None, rel: str, remove_file: bool = False) -> bool:
    """Удалить документ из индекса (по умолчанию файл на диске остаётся)."""
    r = resolve_root(root)
    path = _safe_path(r, rel)
    con = connect(r)
    try:
        removed = _delete_chunks(con, rel) > 0
        con.commit()
        if remove_file and path.is_file():
            path.unlink()
            removed = True
        return removed
    finally:
        con.close()


def prune_missing(root: str | os.PathLike[str] | None = None, con: sqlite3.Connection | None = None) -> int:
    """Убрать из индекса документы, которых больше нет на диске."""
    r = resolve_root(root)
    own = con is None
    con = con or connect(r)
    try:
        paths = [row["path"] for row in con.execute("SELECT DISTINCT path FROM chunks").fetchall()]
        removed = 0
        for rel in paths:
            try:
                exists = _safe_path(r, rel).is_file()
            except ValueError:
                exists = False
            if not exists:
                _delete_chunks(con, rel)
                removed += 1
        if removed:
            con.commit()
        return removed
    finally:
        if own:
            con.close()


# --------------------------------------------------------------------------- #
# индексация
# --------------------------------------------------------------------------- #

def _chunk_vectors(
    chunks: list[dict],
    embed_url: str,
    allow_hash: bool,
    fallback_hash: bool,
) -> tuple[list[list[float]], str, str | None]:
    """Вернуть (векторы, kind, предупреждение)."""
    texts = [c["text"] for c in chunks]
    if allow_hash:
        return [hash_embedding(t) for t in texts], EMBED_KIND_HASH, None
    try:
        return embed_texts(texts, "search_document: ", embed_url), EMBED_KIND_HTTP, None
    except EmbeddingError as exc:
        if not fallback_hash:
            raise
        return [hash_embedding(t) for t in texts], EMBED_KIND_HASH, f"embedding backend unavailable ({exc}); hash fallback used"


def _ingest_file(
    con: sqlite3.Connection,
    root: Path,
    path: Path,
    embed_url: str,
    allow_hash: bool,
    max_chars: int,
    overlap: int,
    fallback_hash: bool,
) -> tuple[str, str | None, str | None]:
    text = path.read_text(encoding="utf-8", errors="replace")
    digest = hashlib.sha256(text.encode("utf-8")).hexdigest()
    st = path.stat()
    rel = _relative(root, path)
    row = con.execute("SELECT hash FROM chunks WHERE path = ? LIMIT 1", (rel,)).fetchone()
    if row and row["hash"] == digest:
        return "skip", None, None
    _delete_chunks(con, rel)
    chunks = chunk_text(text, max_chars=max_chars, overlap=overlap)
    if not chunks:
        con.commit()
        return "empty", None, None
    vectors, kind, warning = _chunk_vectors(chunks, embed_url, allow_hash, fallback_hash)
    for ch, vec in zip(chunks, vectors):
        con.execute(
            "INSERT INTO chunks(path,start_line,end_line,text,embedding,dim,hash,mtime,size,embed_kind) VALUES(?,?,?,?,?,?,?,?,?,?)",
            (rel, ch["start_line"], ch["end_line"], ch["text"], _pack(vec), len(vec), digest, st.st_mtime, st.st_size, kind),
        )
        con.execute(
            "INSERT INTO chunks_fts(path,start_line,end_line,text) VALUES(?,?,?,?)",
            (rel, ch["start_line"], ch["end_line"], ch["text"]),
        )
    con.commit()
    return "index", kind, warning


def ingest_file(
    root: str | os.PathLike[str] | None,
    path: str | os.PathLike[str],
    embed_url: str = DEFAULT_EMBED_URL,
    allow_hash: bool = False,
    max_chars: int = 2400,
    overlap: int = 400,
    fallback_hash: bool = True,
) -> str:
    """Заиндексировать один файл. Возвращает 'index' | 'skip' | 'empty'."""
    r = resolve_root(root)
    con = connect(r)
    try:
        status, _kind, _warning = _ingest_file(con, r, Path(path), embed_url, allow_hash, max_chars, overlap, fallback_hash)
        return status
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
    fallback_hash: bool = True,
) -> dict:
    """Индексация docs/ целиком: новые/изменённые файлы, плюс prune удалённых.

    Если эмбеддинг-бэкенд недоступен и ``fallback_hash`` — индексация
    продолжается детерминированными hash-векторами (режим помечается в meta).
    """
    r = resolve_root(root)
    docs = docs_dir(r)
    docs.mkdir(parents=True, exist_ok=True)
    con = connect(r)
    result = {
        "indexed": 0,
        "skipped": 0,
        "empty": 0,
        "errors": 0,
        "files": 0,
        "pruned": 0,
        "embed_mode": None,
        "warnings": [],
        "error_messages": [],
    }
    kinds: set[str] = set()
    try:
        for path in sorted(docs.rglob("*")):
            if not path.is_file() or path.suffix.lower() not in SUPPORTED_SUFFIXES:
                continue
            result["files"] += 1
            try:
                status, kind, warning = _ingest_file(con, r, path, embed_url, allow_hash, max_chars, overlap, fallback_hash)
                if status == "index":
                    result["indexed"] += 1
                elif status == "empty":
                    result["empty"] += 1
                else:
                    result["skipped"] += 1
                if kind:
                    kinds.add(kind)
                if warning and len(result["warnings"]) < 10:
                    result["warnings"].append(f"{path.name}: {warning}")
            except Exception as exc:
                con.rollback()
                result["errors"] += 1
                if len(result["error_messages"]) < 10:
                    result["error_messages"].append(f"{path.name}: {type(exc).__name__}: {exc}")
        result["pruned"] = prune_missing(r, con)
        if not kinds:
            kinds = {k for k in [_meta_get(con, "embed_kind")] if k}
        mode = kinds.pop() if len(kinds) == 1 else (EMBED_KIND_MIXED if kinds else None)
        if mode:
            _meta_set(con, "embed_kind", mode)
        result["embed_mode"] = mode
        con.commit()
    finally:
        con.close()
    return result


# --------------------------------------------------------------------------- #
# чтение и обход
# --------------------------------------------------------------------------- #

def list_docs(root: str | os.PathLike[str] | None = None, limit: int = 5000) -> list[str]:
    con = connect(root)
    try:
        rows = con.execute("SELECT path FROM chunks GROUP BY path ORDER BY path LIMIT ?", (max(1, int(limit)),)).fetchall()
        return [r["path"] for r in rows]
    finally:
        con.close()


def read_doc(root: str | os.PathLike[str] | None, rel: str, start_line: int = 1, n_lines: int = 200, max_chars: int = 8000) -> str:
    path = _safe_path(resolve_root(root), rel)
    if not path.is_file():
        raise FileNotFoundError(f"document not found: {rel}")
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
    return "\n".join(out)[: max(200, int(max_chars))]


def grep_docs(root: str | os.PathLike[str] | None, pattern: str, k: int = 20, max_chars: int = 8000) -> list[dict]:
    r = resolve_root(root)
    docs = docs_dir(r)
    try:
        rx = re.compile(pattern)
    except re.error as exc:
        raise ValueError(f"invalid regex: {exc}") from exc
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
                out.append({"path": rel, "line": i, "text": line[: max(200, int(max_chars))]})
                if len(out) >= max(1, int(k)):
                    return out
    return out


# --------------------------------------------------------------------------- #
# поиск
# --------------------------------------------------------------------------- #

def _fts_query(text: str) -> str:
    """Безопасное FTS5-выражение из свободного текста.

    Спецсимволы FTS (кавычки, скобки, AND/OR/NOT, '*') приводят
    OperationalError — поэтому каждый токен оборачивается в кавычки,
    запрос собирается через OR (recall, точность даёт гибрид).
    """
    tokens = re.findall(r"\w+", text, flags=re.UNICODE)[:_MAX_FTS_TOKENS]
    seen: set[str] = set()
    parts: list[str] = []
    for tok in tokens:
        t = tok.lower()
        if t in seen:
            continue
        seen.add(t)
        parts.append('"' + t.replace('"', '""') + '"')
    return " OR ".join(parts)


def _fts_search(con: sqlite3.Connection, query: str, limit: int) -> list[dict]:
    match = _fts_query(query)
    if not match:
        return []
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
            (match, max(1, limit)),
        ).fetchall()
        return [dict(r) for r in rows]
    except sqlite3.OperationalError:
        return []


def _vector_search(con: sqlite3.Connection, query_vec: list[float], limit: int, kind: str) -> list[dict]:
    rows = con.execute(
        "SELECT path,start_line,end_line,text,embedding FROM chunks WHERE embedding IS NOT NULL AND embed_kind = ?",
        (kind,),
    ).fetchall()
    scored = []
    for r in rows:
        score = _cosine(query_vec, _unpack(r["embedding"]))
        if score > 0:
            scored.append((score, r))
    scored.sort(key=lambda x: (-x[0], x[1]["path"], x[1]["start_line"]))
    return [
        {"path": r["path"], "start_line": r["start_line"], "end_line": r["end_line"], "text": r["text"]}
        for _, r in scored[: max(1, limit)]
    ]


def _query_vector(con: sqlite3.Connection, query: str, embed_url: str, allow_hash: bool) -> tuple[list[float] | None, str]:
    """Вектор запроса + его kind. None → векторная часть пропускается."""
    stored = _meta_get(con, "embed_kind")
    if allow_hash or stored == EMBED_KIND_HASH:
        return hash_embedding(query), EMBED_KIND_HASH
    try:
        return embed_text(query, "search_query: ", embed_url), EMBED_KIND_HTTP
    except EmbeddingError:
        return None, EMBED_KIND_HTTP


def rag_search(
    root: str | os.PathLike[str] | None,
    query: str,
    k: int = 6,
    embed_url: str = DEFAULT_EMBED_URL,
    allow_hash: bool = False,
    max_chars: int = 8000,
) -> list[dict]:
    """Гибридный поиск: FTS5 (bm25) + векторный (cosine), слияние RRF.

    Каждый результат: path, start_line, end_line, text, score.
    Если эмбеддинг-бэкенд недоступен — деградирует до FTS.
    """
    k = max(1, min(20, int(k)))
    query = (query or "").strip()
    if not query:
        return []
    con = connect(root)
    try:
        fts = _fts_search(con, query, max(k * 4, 8))
        qvec, kind = _query_vector(con, query, embed_url, allow_hash)
        vec = _vector_search(con, qvec, max(k * 4, 8), kind) if qvec else []
        fused: dict[tuple[str, int], dict] = {}

        def _add(items: list[dict], which: str) -> None:
            for rank, item in enumerate(items):
                key = (item["path"], int(item["start_line"]))
                rec = fused.setdefault(
                    key,
                    {"path": item["path"], "start_line": int(item["start_line"]), "end_line": item["end_line"], "text": item["text"], "score": 0.0, "fts_rank": None, "vec_rank": None},
                )
                rec["score"] += 1.0 / (_RRF_K + rank)
                if rec[f"{which}_rank"] is None:
                    rec[f"{which}_rank"] = rank

        _add(fts, "fts")
        _add(vec, "vec")
        big = 10**9
        ordered = sorted(
            fused.values(),
            key=lambda r: (-r["score"], r["fts_rank"] if r["fts_rank"] is not None else big, r["vec_rank"] if r["vec_rank"] is not None else big, r["path"], r["start_line"]),
        )
        out = []
        for rec in ordered[:k]:
            rec["score"] = round(rec["score"], 6)
            rec["text"] = rec["text"][: max(200, int(max_chars))]
            out.append(rec)
        return out
    finally:
        con.close()


# --------------------------------------------------------------------------- #
# статистика
# --------------------------------------------------------------------------- #

def stats(root: str | os.PathLike[str] | None = None) -> dict:
    r = resolve_root(root)
    con = connect(r)
    try:
        chunks = con.execute("SELECT COUNT(*) AS n FROM chunks").fetchone()["n"]
        docs = con.execute("SELECT COUNT(DISTINCT path) AS n FROM chunks").fetchone()["n"]
        fts_rows = con.execute("SELECT COUNT(*) AS n FROM chunks_fts").fetchone()["n"]
        embedded = con.execute("SELECT COUNT(*) AS n FROM chunks WHERE embedding IS NOT NULL").fetchone()["n"]
        dims = [row["dim"] for row in con.execute("SELECT DISTINCT dim FROM chunks WHERE dim IS NOT NULL").fetchall()]
        db = db_path(r)
        return {
            "chunks": chunks,
            "docs": docs,
            "fts_rows": fts_rows,
            "embedded_chunks": embedded,
            "dims": sorted(dims),
            "embed_kind": _meta_get(con, "embed_kind", "unknown"),
            "schema_version": int(_meta_get(con, "schema_version", "0") or 0),
            "root": str(r),
            "docs_dir": str(docs_dir(r)),
            "db": str(db),
            "db_bytes": db.stat().st_size if db.is_file() else 0,
        }
    finally:
        con.close()
