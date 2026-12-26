"""Offline checks for the Dimensions chart reader and last-good-snapshot behavior."""

from contextlib import redirect_stdout
import io
import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "bin"))
import refresh_dimensions as metrics

A = "10.1000/a"
B = "10.1000/b"
TODAY = "2026-12-26"
SAVED = {"as_of": "2026-12-19", "records": {A: {"total": 1, "years": {"2024": 1}}}}


def badge(doi, total, pairs):
    publication = {
        "doi": doi,
        "totalCitations": total,
        "citations": [{"doi": B}],
        "citationsYearlyAggregation": [{"id": y, "count": n} for y, n in pairs],
    }
    text = json.dumps({"publication": publication}, separators=(",", ":"))
    return "".join(f"<script>self.__next_f.push({json.dumps([1, chunk])})</script>"
                   for chunk in (text[:55], text[55:]))


class DimensionsTest(unittest.TestCase):
    def test_split_payload_future_issue_and_zero(self):
        pages = {A: badge(A.upper(), 3, [(2026, 2), (2027, 1)]), B: badge(B, 0, [])}
        pauses = []
        fresh = metrics.refresh([A, B], SAVED, TODAY, pages.get, pauses.append)
        self.assertEqual(fresh["as_of"], TODAY)
        self.assertEqual(fresh["records"][A], {"total": 3, "years": {"2026": 2, "2027": 1}})
        self.assertEqual(fresh["records"][B], {"total": 0, "years": {}})
        self.assertEqual(pauses, [1.1])

    def test_reject_incomplete_or_wrong_records(self):
        for response in ("Unavailable", badge(A, 1, [(2026, 1)]), badge(B, 2, [(2025, 1)]),
                         badge(B, 0, [(2026, -1), (2025, 1)]), badge(B, 1, [(2026, True)]),
                         badge(B, 3, [(2026, 2), (2026, 1)]), badge(B, 1, [("wrong", 1)])):
            with self.subTest(page=response), self.assertRaises(ValueError):
                metrics.parse_chart(response, B)

    def test_outage_and_partial_refresh_preserve_all_saved_counts(self):
        def outage(_):
            raise TimeoutError()

        for get in (outage, {A: badge(A, 2, [(2025, 2)]), B: "invalid"}.get):
            with redirect_stdout(io.StringIO()) as log:
                result = metrics.refresh([A, B], SAVED, TODAY, get, lambda _: None)
            self.assertIn("::warning::", log.getvalue())
            self.assertIs(result, SAVED)

    def test_corrupt_previous_counts_stop_deployment(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "previous.json"
            path.write_text(json.dumps(SAVED), encoding="utf-8")
            self.assertEqual(SAVED, metrics.load_snapshot(path))
            path.write_text(json.dumps(SAVED).replace('"total": 1', '"total": 3'), encoding="utf-8")
            with self.assertRaises(ValueError):
                metrics.load_snapshot(path)

    def test_catalog_and_seed(self):
        self.assertTrue(metrics.catalog(Path("_papers")))
        self.assertTrue(metrics.load_snapshot(metrics.DATA)["records"])


if __name__ == "__main__":
    unittest.main()
