import argparse
import json
import sys

from hddrag_mcp.store import DEFAULT_EMBED_URL, ingest_directory, prune_missing, stats


def main():
    ap = argparse.ArgumentParser(description="Индексация docs/ в sqlite-индекс (FTS5 + векторы).")
    ap.add_argument("--root", default=None, help="корпус: <root>/docs + <root>/index (env HDDRAG_ROOT)")
    ap.add_argument("--embed-url", default=DEFAULT_EMBED_URL, help="OpenAI-совместимый /v1/embeddings")
    ap.add_argument("--allow-hash", action="store_true", help="hash-эмбеддинги вместо backend (детерминированные)")
    ap.add_argument("--no-fallback", action="store_true", help="не переходить на hash-эмбеддинги при недоступности backend")
    ap.add_argument("--max-chars", type=int, default=2400)
    ap.add_argument("--overlap", type=int, default=400)
    ap.add_argument("--prune-only", action="store_true", help="только убрать из индекса пропавшие файлы")
    ap.add_argument("--stats", action="store_true", help="только показать статистику индекса")
    args = ap.parse_args()
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass
    if args.stats:
        print(json.dumps(stats(args.root), ensure_ascii=False, indent=2))
        return
    if args.prune_only:
        print(json.dumps({"pruned": prune_missing(args.root), **stats(args.root)}, ensure_ascii=False, indent=2))
        return
    result = ingest_directory(
        args.root,
        args.embed_url,
        args.allow_hash,
        args.max_chars,
        args.overlap,
        fallback_hash=not args.no_fallback,
    )
    result.update(stats(args.root))
    print(json.dumps(result, ensure_ascii=False, indent=2))
    if result["errors"]:
        sys.exit(1)


if __name__ == "__main__":
    main()
