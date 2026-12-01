import argparse
import json

from hddrag_mcp.store import DEFAULT_EMBED_URL, ingest_directory, stats


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=None)
    ap.add_argument("--embed-url", default=DEFAULT_EMBED_URL)
    ap.add_argument("--allow-hash", action="store_true")
    ap.add_argument("--max-chars", type=int, default=2400)
    ap.add_argument("--overlap", type=int, default=400)
    ap.add_argument("--stats", action="store_true")
    args = ap.parse_args()
    if args.stats:
        print(json.dumps(stats(args.root), ensure_ascii=False, indent=2))
        return
    result = ingest_directory(args.root, args.embed_url, args.allow_hash, args.max_chars, args.overlap)
    result.update(stats(args.root))
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()