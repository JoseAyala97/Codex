import json
import os
import subprocess
import sys
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "scripts" / "sync-sources.py"


class SyncSourcesTest(unittest.TestCase):
    def test_uses_cache_when_notion_env_is_missing(self):
        with tempfile.TemporaryDirectory() as directory:
            temp_dir = Path(directory)
            cache = temp_dir / "sources.json"
            output = temp_dir / "out.json"
            cache.write_text(
                json.dumps(
                    {
                        "version": 1,
                        "generated_at": "2026-06-11T00:00:00Z",
                        "source": {"kind": "notion", "database": "AI Radar Sources"},
                        "sources": [
                            {
                                "name": "Cached Source",
                                "type": "Fuente oficial",
                                "url": "https://example.com",
                                "notes": "cache",
                                "last_reviewed": "2026-06-11",
                            }
                        ],
                    }
                ),
                encoding="utf-8",
            )

            result = self.run_script(output, cache, {})

            self.assertEqual(result.returncode, 0)
            stdout = json.loads(result.stdout)
            saved = json.loads(output.read_text(encoding="utf-8"))
            self.assertTrue(stdout["source_fallback"]["used"])
            self.assertEqual(saved["sources"][0]["name"], "Cached Source")

    def test_reads_active_sources_from_notion_api(self):
        server = FakeNotionServer()
        server.start()
        self.addCleanup(server.stop)

        with tempfile.TemporaryDirectory() as directory:
            temp_dir = Path(directory)
            output = temp_dir / "sources.json"
            result = self.run_script(
                output,
                temp_dir / "missing-cache.json",
                {
                    "NOTION_API_KEY": "secret-test",
                    "NOTION_DATABASE_ID": "database-id",
                    "NOTION_API_BASE_URL": server.url,
                },
            )

            self.assertEqual(result.returncode, 0)
            stdout = json.loads(result.stdout)
            saved = json.loads(output.read_text(encoding="utf-8"))
            self.assertFalse(stdout["source_fallback"]["used"])
            self.assertEqual(saved["sources"][0]["name"], "Anthropic News")
            self.assertEqual(saved["sources"][0]["url"], "https://www.anthropic.com/news")

    def run_script(self, output, cache, env):
        run_env = os.environ.copy()
        for key in ("NOTION_API_KEY", "NOTION_DATABASE_ID", "NOTION_API_BASE_URL"):
            run_env.pop(key, None)
        run_env.update(env)
        return subprocess.run(
            [
                sys.executable,
                str(SCRIPT),
                "--output",
                str(output),
                "--cache",
                str(cache),
            ],
            capture_output=True,
            check=False,
            text=True,
            env=run_env,
        )


class FakeNotionServer:
    def __init__(self):
        self.httpd = HTTPServer(("127.0.0.1", 0), FakeNotionHandler)
        self.thread = threading.Thread(target=self.httpd.serve_forever, daemon=True)
        self.url = f"http://127.0.0.1:{self.httpd.server_port}"

    def start(self):
        self.thread.start()

    def stop(self):
        self.httpd.shutdown()
        self.httpd.server_close()
        self.thread.join(timeout=2)


class FakeNotionHandler(BaseHTTPRequestHandler):
    def do_POST(self):
        self.send_response(200)
        self.send_header("content-type", "application/json")
        self.end_headers()
        self.wfile.write(
            json.dumps(
                {
                    "has_more": False,
                    "next_cursor": None,
                    "results": [
                        {
                            "properties": {
                                "Source": {
                                    "title": [{"plain_text": "Anthropic News"}],
                                },
                                "Status": {
                                    "select": {"name": "Activa"},
                                },
                                "Type": {
                                    "select": {"name": "Fuente oficial"},
                                },
                                "URL": {
                                    "url": "https://www.anthropic.com/news",
                                },
                                "Notes": {
                                    "rich_text": [{"plain_text": "Official Anthropic updates"}],
                                },
                                "Last Reviewed": {
                                    "date": {"start": "2026-06-22"},
                                },
                            }
                        }
                    ],
                }
            ).encode("utf-8")
        )

    def log_message(self, format, *args):
        return


if __name__ == "__main__":
    unittest.main()
