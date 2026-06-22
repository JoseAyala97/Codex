import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "scripts" / "query-signals.py"


class QuerySignalsTest(unittest.TestCase):
    def setUp(self):
        self.temporary_directory = tempfile.TemporaryDirectory()
        self.snapshots_dir = Path(self.temporary_directory.name)
        snapshot = {
            "signals": [
                {
                    "id": "medium-zulu",
                    "title": "Zulu",
                    "category": "product",
                    "impact": {"level": "medium"},
                    "evidence": {"strength": "high"},
                },
                {
                    "id": "high-alpha",
                    "title": "Alpha",
                    "category": "model",
                    "impact": {"level": "high"},
                    "evidence": {"strength": "low"},
                },
                {
                    "id": "low-beta",
                    "title": "Beta",
                    "category": "business",
                    "impact": {"level": "low"},
                    "evidence": {"strength": "medium"},
                },
            ]
        }
        (self.snapshots_dir / "2026-06-09.json").write_text(
            json.dumps(snapshot), encoding="utf-8"
        )

    def tearDown(self):
        self.temporary_directory.cleanup()

    def run_script(self, *arguments):
        return subprocess.run(
            [
                sys.executable,
                str(SCRIPT),
                "--snapshots-dir",
                str(self.snapshots_dir),
                *arguments,
            ],
            capture_output=True,
            check=False,
            text=True,
        )

    def test_returns_count_ordered_by_impact(self):
        result = self.run_script("--date", "2026-06-09", "-n", "2", "--order", "impact-desc")

        self.assertEqual(result.returncode, 0)
        self.assertEqual(
            [signal["id"] for signal in json.loads(result.stdout)],
            ["high-alpha", "medium-zulu"],
        )

    def test_defaults_to_latest_snapshot_and_original_order(self):
        result = self.run_script()

        self.assertEqual(result.returncode, 0)
        self.assertEqual(json.loads(result.stdout)[0]["id"], "medium-zulu")

    def test_reports_missing_date_without_json_on_stdout(self):
        result = self.run_script("--date", "2026-06-08")

        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stdout, "")
        self.assertIn("2026-06-08.json", result.stderr)

    def test_rejects_invalid_date(self):
        result = self.run_script("--date", "../secret")

        self.assertEqual(result.returncode, 2)
        self.assertEqual(result.stdout, "")
        self.assertIn("must use YYYY-MM-DD", result.stderr)


if __name__ == "__main__":
    unittest.main()
