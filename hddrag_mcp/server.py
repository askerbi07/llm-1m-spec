"""MCP-сервер (stdio, JSON-RPC 2.0) поверх store: инструменты + ресурсы."""

import json
import os
import sys
import traceback
import urllib.parse
from pathlib import Path

from .store import (
    DEFAULT_EMBED_URL,
    SUPPORTED_SUFFIXES,
    delete_doc,
    docs_dir,
    grep_docs,
    ingest_directory,
    list_docs,
    prune_missing,
    rag_search,
    read_doc,
    stats,
)

SERVER_NAME = "hddrag-mcp"
SERVER_VERSION = "0.2.0"
PROTOCOL_VERSION = "2024-11-05"
RESOURCE_SCHEME = "hddrag"
MAX_RESOURCE_CHARS = 200_000

_MIME = {
    ".md": "text/markdown",
    ".markdown": "text/markdown",
    ".txt": "text/plain",
    ".text": "text/plain",
    ".json": "application/json",
    ".yaml": "text/yaml",
    ".yml": "text/yaml",
    ".html": "text/html",
    ".css": "text/css",
    ".sql": "text/x-sql",
    ".py": "text/x-python",
}

TOOLS = [
    {
        "name": "list_docs",
        "description": "Вернуть относительные пути документов из docs/.",
        "inputSchema": {"type": "object", "properties": {"limit": {"type": "integer", "minimum": 1, "maximum": 5000}}, "additionalProperties": False},
    },
    {
        "name": "read_doc",
        "description": "Прочитать строки документа по относительному пути.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "path": {"type": "string"},
                "start_line": {"type": "integer", "minimum": 1},
                "n_lines": {"type": "integer", "minimum": 1, "maximum": 500},
            },
            "required": ["path"],
            "additionalProperties": False,
        },
    },
    {
        "name": "rag_search",
        "description": "Гибридный поиск FTS5 + ANN с RRF; top-k чанков с путями, строками и score.",
        "inputSchema": {
            "type": "object",
            "properties": {"query": {"type": "string"}, "k": {"type": "integer", "minimum": 1, "maximum": 20}},
            "required": ["query"],
            "additionalProperties": False,
        },
    },
    {
        "name": "grep_docs",
        "description": "Поиск по регулярному выражению с путями и номерами строк.",
        "inputSchema": {
            "type": "object",
            "properties": {"pattern": {"type": "string"}, "k": {"type": "integer", "minimum": 1, "maximum": 100}},
            "required": ["pattern"],
            "additionalProperties": False,
        },
    },
    {
        "name": "ingest",
        "description": "Проиндексировать docs/: добавить новые/изменённые файлы, удалить из индекса пропавшие.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "max_chars": {"type": "integer", "minimum": 200, "maximum": 12000},
                "overlap": {"type": "integer", "minimum": 0, "maximum": 6000},
            },
            "additionalProperties": False,
        },
    },
    {
        "name": "delete_doc",
        "description": "Удалить документ из индекса; remove_file=true удалит и файл на диске.",
        "inputSchema": {
            "type": "object",
            "properties": {"path": {"type": "string"}, "remove_file": {"type": "boolean"}},
            "required": ["path"],
            "additionalProperties": False,
        },
    },
    {
        "name": "prune",
        "description": "Убрать из индекса документы, которых больше нет на диске.",
        "inputSchema": {"type": "object", "properties": {}, "additionalProperties": False},
    },
    {
        "name": "stats",
        "description": "Показать число документов и чанков в индексе.",
        "inputSchema": {"type": "object", "properties": {}, "additionalProperties": False},
    },
]


def _root():
    return os.environ.get("HDDRAG_ROOT")


def _embed_url():
    return os.environ.get("HDDRAG_EMBED_URL", DEFAULT_EMBED_URL)


def _allow_hash():
    return os.environ.get("HDDRAG_ALLOW_HASH", "").lower() in {"1", "true", "yes", "on"}


def _text(value):
    if isinstance(value, str):
        return value
    return json.dumps(value, ensure_ascii=False, indent=2)


def _need_str(args, name):
    value = args.get(name)
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"missing or invalid argument: {name}")
    return value


def _resource_uri(rel: str) -> str:
    return f"{RESOURCE_SCHEME}://docs/" + urllib.parse.quote(rel)


def _resource_rel(uri: str) -> str:
    parsed = urllib.parse.urlparse(uri)
    if parsed.scheme != RESOURCE_SCHEME or parsed.netloc != "docs":
        raise ValueError(f"unknown resource uri: {uri}")
    return urllib.parse.unquote(parsed.path.lstrip("/"))


def _mime_for(rel: str) -> str:
    return _MIME.get(Path(rel).suffix.lower(), "text/plain")


def _list_resources():
    docs = docs_dir(_root())
    out = []
    for path in sorted(docs.rglob("*")) if docs.is_dir() else ():
        if not path.is_file() or path.suffix.lower() not in SUPPORTED_SUFFIXES:
            continue
        rel = path.resolve().relative_to(docs.resolve()).as_posix()
        out.append({"uri": _resource_uri(rel), "name": rel, "mimeType": _mime_for(rel)})
    return {"resources": out}


def _read_resource(uri: str):
    rel = _resource_rel(uri)
    docs = docs_dir(_root()).resolve()
    path = (docs / rel).resolve()
    if not path.is_relative_to(docs):
        raise ValueError("path outside docs/")
    if not path.is_file():
        raise FileNotFoundError(f"resource not found: {uri}")
    text = path.read_text(encoding="utf-8", errors="replace")[:MAX_RESOURCE_CHARS]
    return {"contents": [{"uri": uri, "mimeType": _mime_for(rel), "text": text}]}


def _call(name, args):
    if name == "list_docs":
        return _text(list_docs(_root(), int(args.get("limit", 5000))))
    if name == "read_doc":
        return read_doc(_root(), _need_str(args, "path"), int(args.get("start_line", 1)), int(args.get("n_lines", 200)))
    if name == "rag_search":
        return _text(rag_search(_root(), _need_str(args, "query"), int(args.get("k", 6)), _embed_url(), _allow_hash()))
    if name == "grep_docs":
        return _text(grep_docs(_root(), _need_str(args, "pattern"), int(args.get("k", 20))))
    if name == "ingest":
        result = ingest_directory(
            _root(),
            _embed_url(),
            _allow_hash(),
            int(args.get("max_chars", 2400)),
            int(args.get("overlap", 400)),
        )
        result.update(stats(_root()))
        return _text(result)
    if name == "delete_doc":
        removed = delete_doc(_root(), _need_str(args, "path"), bool(args.get("remove_file", False)))
        return _text({"deleted": removed})
    if name == "prune":
        return _text({"pruned": prune_missing(_root())})
    if name == "stats":
        return _text(stats(_root()))
    raise ValueError(f"unknown tool: {name}")


def _handle(msg):
    method = msg.get("method")
    msg_id = msg.get("id")
    if method == "initialize":
        return {
            "jsonrpc": "2.0",
            "id": msg_id,
            "result": {
                "protocolVersion": msg.get("params", {}).get("protocolVersion", PROTOCOL_VERSION),
                "capabilities": {"tools": {}, "resources": {}},
                "serverInfo": {"name": SERVER_NAME, "version": SERVER_VERSION},
            },
        }
    if method == "ping":
        return {"jsonrpc": "2.0", "id": msg_id, "result": {}}
    if method == "tools/list":
        return {"jsonrpc": "2.0", "id": msg_id, "result": {"tools": TOOLS}}
    if method == "tools/call":
        params = msg.get("params") or {}
        try:
            text = _call(params.get("name", ""), params.get("arguments") or {})
            return {"jsonrpc": "2.0", "id": msg_id, "result": {"content": [{"type": "text", "text": text}], "isError": False}}
        except Exception as exc:
            return {
                "jsonrpc": "2.0",
                "id": msg_id,
                "result": {"content": [{"type": "text", "text": f"{type(exc).__name__}: {exc}"}], "isError": True},
            }
    if method == "resources/list":
        return {"jsonrpc": "2.0", "id": msg_id, "result": _list_resources()}
    if method == "resources/templates/list":
        return {"jsonrpc": "2.0", "id": msg_id, "result": {"resourceTemplates": []}}
    if method == "resources/read":
        params = msg.get("params") or {}
        try:
            return {"jsonrpc": "2.0", "id": msg_id, "result": _read_resource(params.get("uri", ""))}
        except Exception as exc:
            return {
                "jsonrpc": "2.0",
                "id": msg_id,
                "result": {"contents": [], "isError": True, "error": f"{type(exc).__name__}: {exc}"},
            }
    if method in {"resources/subscribe", "resources/unsubscribe"}:
        return {"jsonrpc": "2.0", "id": msg_id, "result": {}}
    if method is None or method.startswith("notifications/"):
        return None
    if msg_id is None:
        return None
    return {"jsonrpc": "2.0", "id": msg_id, "error": {"code": -32601, "message": f"unknown method: {method}"}}


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass
    for raw in sys.stdin:
        line = raw.strip()
        if not line:
            continue
        try:
            msg = json.loads(line)
        except json.JSONDecodeError as exc:
            print(json.dumps({"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": str(exc)}}), flush=True)
            continue
        try:
            resp = _handle(msg)
        except Exception:
            resp = {"jsonrpc": "2.0", "id": msg.get("id") if isinstance(msg, dict) else None, "error": {"code": -32603, "message": traceback.format_exc()}}
        if resp is not None:
            print(json.dumps(resp, ensure_ascii=False), flush=True)


if __name__ == "__main__":
    main()
