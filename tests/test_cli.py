"""Тесты CLI ingest.py (subprocess)."""

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))


class IngestCliTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.root = self._tmp.name
        self.docs = Path(self.root) / "docs"
        self.docs.mkdir()
        (self.docs / "a.md").write_text("кит плавает в океане", encoding="utf-8")

    def tearDown(self):
        self._tmp.cleanup()

    def run_cli(self, *args):
        proc = subprocess.run(
            [sys.executable, str(ROOT / "ingest.py"), "--root", self.root, "--allow-hash", *args],
            cwd=ROOT,
            capture_output=True,
            text=True,
            timeout=120,
        )
        self.assertEqual(proc.returncode, 0, proc.stderr)
        return json.loads(proc.stdout)

    def test_ingest_and_stats(self):
        data = self.run_cli()
        self.assertEqual(data["indexed"], 1)
        self.assertEqual(data["errors"], 0)
        self.assertEqual(data["chunks"], 1)
        self.assertEqual(data["embed_mode"], "hash")
        self.assertEqual(data["docs"], 1)
        data = self.run_cli("--stats")
        self.assertEqual(data["docs"], 1)
        self.assertEqual(data["fts_rows"], 1)

    def test_prune_only(self):
        self.run_cli()
        (self.docs / "a.md").unlink()
        data = self.run_cli("--prune-only")
        self.assertEqual(data["pruned"], 1)
        self.assertEqual(data["docs"], 0)


if __name__ == "__main__":
    unittest.main()
