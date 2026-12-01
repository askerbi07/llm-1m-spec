"""Тесты MCP-сервера: handshake, инструменты, ресурсы, stdio-раундтрип."""

import io
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from hddrag_mcp import server  # noqa: E402
from hddrag_mcp.store import ingest_directory  # noqa: E402

EXPECTED_TOOLS = {"list_docs", "read_doc", "rag_search", "grep_docs", "ingest", "delete_doc", "prune", "stats"}


class ServerTestCase(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.root = self._tmp.name
        self.docs = Path(self.root) / "docs"
        self.docs.mkdir()
        (self.docs / "a.md").write_text("кит плавает в океане", encoding="utf-8")
        (self.docs / "b.md").write_text("медведь спит в берлоге", encoding="utf-8")
        self.env = mock.patch.dict(os.environ, {"HDDRAG_ROOT": self.root, "HDDRAG_ALLOW_HASH": "1"})
        self.env.start()

    def tearDown(self):
        self.env.stop()
        self._tmp.cleanup()

    def call_tool(self, name, args=None):
        resp = server._handle({"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": name, "arguments": args or {}}})
        return resp["result"]

    def text_of(self, result):
        return result["content"][0]["text"]


class HandshakeTests(ServerTestCase):
    def test_initialize(self):
        resp = server._handle({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2024-11-05"}})
        self.assertEqual(resp["id"], 1)
        result = resp["result"]
        self.assertEqual(result["protocolVersion"], "2024-11-05")
        self.assertIn("tools", result["capabilities"])
        self.assertIn("resources", result["capabilities"])
        self.assertEqual(result["serverInfo"]["name"], "hddrag-mcp")

    def test_tools_list(self):
        resp = server._handle({"jsonrpc": "2.0", "id": 2, "method": "tools/list"})
        names = {t["name"] for t in resp["result"]["tools"]}
        self.assertEqual(names, EXPECTED_TOOLS)
        for tool in resp["result"]["tools"]:
            self.assertIn("inputSchema", tool)
            self.assertIn("description", tool)

    def test_ping(self):
        self.assertEqual(server._handle({"jsonrpc": "2.0", "id": 3, "method": "ping"})["result"], {})

    def test_notifications_ignored(self):
        self.assertIsNone(server._handle({"jsonrpc": "2.0", "method": "notifications/initialized"}))
        self.assertIsNone(server._handle({"jsonrpc": "2.0", "method": "notifications/cancelled"}))

    def test_unknown_method(self):
        resp = server._handle({"jsonrpc": "2.0", "id": 4, "method": "bogus/method"})
        self.assertEqual(resp["error"]["code"], -32601)


class ToolCallTests(ServerTestCase):
    def test_stats(self):
        ingest_directory(self.root, allow_hash=True)
        result = self.call_tool("stats")
        self.assertFalse(result["isError"])
        data = json.loads(self.text_of(result))
        self.assertEqual(data["docs"], 2)

    def test_list_and_read(self):
        ingest_directory(self.root, allow_hash=True)
        names = json.loads(self.text_of(self.call_tool("list_docs")))
        self.assertEqual(names, ["a.md", "b.md"])
        text = self.text_of(self.call_tool("read_doc", {"path": "a.md"}))
        self.assertIn("1: кит плавает в океане", text)

    def test_rag_search(self):
        ingest_directory(self.root, allow_hash=True)
        result = self.call_tool("rag_search", {"query": "кит", "k": 3})
        self.assertFalse(result["isError"])
        hits = json.loads(self.text_of(result))
        self.assertEqual(hits[0]["path"], "a.md")
        self.assertIn("score", hits[0])

    def test_grep(self):
        hits = json.loads(self.text_of(self.call_tool("grep_docs", {"pattern": "медведь"})))
        self.assertEqual(hits[0]["path"], "b.md")
        self.assertEqual(hits[0]["line"], 1)

    def test_ingest_and_delete_and_prune(self):
        result = self.call_tool("ingest")
        self.assertFalse(result["isError"])
        data = json.loads(self.text_of(result))
        self.assertEqual(data["indexed"], 2)
        (self.docs / "b.md").unlink()
        data = json.loads(self.text_of(self.call_tool("prune")))
        self.assertEqual(data["pruned"], 1)
        data = json.loads(self.text_of(self.call_tool("delete_doc", {"path": "a.md"})))
        self.assertTrue(data["deleted"])
        self.assertEqual(json.loads(self.text_of(self.call_tool("stats")))["docs"], 0)

    def test_errors_are_iserror_not_crashes(self):
        result = self.call_tool("read_doc", {"path": "missing.md"})
        self.assertTrue(result["isError"])
        self.assertIn("FileNotFoundError", self.text_of(result))
        result = self.call_tool("read_doc", {})
        self.assertTrue(result["isError"])
        self.assertIn("path", self.text_of(result))
        result = self.call_tool("no_such_tool")
        self.assertTrue(result["isError"])
        result = self.call_tool("read_doc", {"path": "../etc/passwd"})
        self.assertTrue(result["isError"])


class ResourceTests(ServerTestCase):
    def test_list_and_read_resources(self):
        ingest_directory(self.root, allow_hash=True)
        resp = server._handle({"jsonrpc": "2.0", "id": 5, "method": "resources/list"})
        uris = {r["uri"] for r in resp["result"]["resources"]}
        self.assertEqual(uris, {"hddrag://docs/a.md", "hddrag://docs/b.md"})
        resp = server._handle({"jsonrpc": "2.0", "id": 6, "method": "resources/read", "params": {"uri": "hddrag://docs/a.md"}})
        content = resp["result"]["contents"][0]
        self.assertEqual(content["mimeType"], "text/markdown")
        self.assertIn("кит", content["text"])

    def test_resource_errors(self):
        resp = server._handle({"jsonrpc": "2.0", "id": 7, "method": "resources/read", "params": {"uri": "hddrag://docs/../../etc/passwd"}})
        self.assertIn("error", resp["result"])
        resp = server._handle({"jsonrpc": "2.0", "id": 8, "method": "resources/read", "params": {"uri": "hddrag://docs/missing.md"}})
        self.assertIn("error", resp["result"])
        resp = server._handle({"jsonrpc": "2.0", "id": 9, "method": "resources/read", "params": {"uri": "other://x"}})
        self.assertIn("error", resp["result"])

    def test_templates_and_subscribe(self):
        resp = server._handle({"jsonrpc": "2.0", "id": 10, "method": "resources/templates/list"})
        self.assertEqual(resp["result"]["resourceTemplates"], [])
        resp = server._handle({"jsonrpc": "2.0", "id": 11, "method": "resources/subscribe", "params": {"uri": "hddrag://docs/a.md"}})
        self.assertEqual(resp["result"], {})


class StdioRoundTripTests(ServerTestCase):
    def test_main_stdio(self):
        lines = [
            json.dumps({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2024-11-05"}}),
            json.dumps({"jsonrpc": "2.0", "method": "notifications/initialized"}),
            "{ not json",
            json.dumps({"jsonrpc": "2.0", "id": 2, "method": "tools/call", "params": {"name": "ingest", "arguments": {}}}),
            json.dumps({"jsonrpc": "2.0", "id": 3, "method": "tools/call", "params": {"name": "stats", "arguments": {}}}),
        ]
        stdin = io.StringIO("\n".join(lines) + "\n")
        stdout = io.StringIO()
        with mock.patch("sys.stdin", stdin), mock.patch("sys.stdout", stdout):
            server.main()
        responses = [json.loads(line) for line in stdout.getvalue().splitlines() if line.strip()]
        # уведомление и пустые строки не дают ответов: 4 ответа (3 запроса + ошибка парсинга)
        self.assertEqual(len(responses), 4)
        self.assertEqual(responses[0]["result"]["serverInfo"]["name"], "hddrag-mcp")
        self.assertEqual(responses[1]["error"]["code"], -32700)
        self.assertFalse(responses[2]["result"]["isError"])
        self.assertEqual(json.loads(responses[3]["result"]["content"][0]["text"])["docs"], 2)


if __name__ == "__main__":
    unittest.main()
