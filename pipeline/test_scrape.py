"""模擬逾時的擷取測試：不連網，所有輸出寫到暫存資料夾。用法：python -m unittest test_scrape -v（在 pipeline/ 下）"""
import io
import json
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest import mock

import requests

import build_units as B
import scrape_all as A
import scrape_dyu as S

POOLS = A.all_pools()


class Clock:
    def __init__(self):
        self.now, self.sleeps, self.calls = 0.0, [], []

    def monotonic(self):
        return self.now

    def sleep(self, s):
        self.sleeps.append(s)
        self.now += s


def response(pool: int, status: int = 200):
    items = [{"ID": 100000 + pool, "title": "一般公告", "update": "2026/12/01", "org": "學生事務處", "org_ID": "2700"}]
    r = requests.Response()
    r.status_code = status
    r._content = ("var data = '" + json.dumps(items, ensure_ascii=False) + "';\n").encode("utf-8")
    return r


def pool_of(url: str) -> int:
    return int(url.split("pool_ID=")[1].split("&")[0])


class ScrapeTest(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.clock = Clock()
        self.script = {}  # pool -> 依序回應：例外、狀態碼；用完後一律成功
        self.dead = set()
        self.out = io.StringIO()
        for p in [
            mock.patch.object(S, "time", self.clock),
            mock.patch.object(S, "_last_request", None),
            mock.patch.object(S.SESSION, "get", self.get),
            mock.patch.object(S, "RAW_DIR", self.tmp / "raw"),
            mock.patch.object(B, "FEED_PATH", self.tmp / "announcements.json"),
            mock.patch.object(B, "OUT_PATHS", [self.tmp / "units.json"]),
        ]:
            p.start()
            self.addCleanup(p.stop)
        (self.tmp / "announcements.json").write_text('{"announcements": []}', encoding="utf-8")

    def get(self, url, **kw):
        pool = pool_of(url)
        self.clock.calls.append((self.clock.now, pool))
        if pool in self.dead:
            raise requests.ConnectTimeout("模擬連線逾時")
        if self.script.get(pool):
            step = self.script[pool].pop(0)
            if isinstance(step, Exception):
                raise step
            return response(pool, step)
        return response(pool)

    def run_scrape(self) -> int:
        with redirect_stdout(self.out):
            return A.run(POOLS, "2026-08-01", "2026-12-22", self.tmp / "lists.json")

    def build(self):
        argv = ["build_units.py", "--since", "2026-08-01", "--until", "2026-12-22", "--feed-only", "--lists", str(self.tmp / "lists.json")]
        with mock.patch("sys.argv", argv), redirect_stdout(self.out):
            B.main()
        return json.loads((self.tmp / "units.json").read_text(encoding="utf-8"))

    def assert_interval(self):
        times = [t for t, _ in self.clock.calls]
        self.assertGreaterEqual(min(b - a for a, b in zip(times, times[1:])), 3.0)

    def test_retry_then_success(self):
        self.script[5005] = [requests.ConnectTimeout("c"), requests.ReadTimeout("r"), 503]
        self.assertEqual(self.run_scrape(), 0)
        self.assertEqual([s for s in self.clock.sleeps if s in (10, 30, 60)], [10, 30, 60])
        self.assertEqual(json.loads((self.tmp / "lists.json").read_text(encoding="utf-8"))["failed"], [])
        self.assert_interval()

    def test_404_not_retried(self):
        self.script[5005] = [404]
        self.assertEqual(self.run_scrape(), 0)
        self.assertEqual(sum(1 for _, p in self.clock.calls if p == 5005), 1)

    def test_single_pool_failure_keeps_previous_data(self):
        self.assertEqual(self.run_scrape(), 0)
        before = self.build()
        self.dead = {5005}
        self.clock.calls.clear()
        self.assertEqual(self.run_scrape(), 0)
        self.assertEqual(sum(1 for _, p in self.clock.calls if p == 5005), 4)  # 1 次 + 3 次重試
        self.assertIn("::warning title=擷取失敗::pool 5005", self.out.getvalue())
        calls = len(self.clock.calls)
        after = self.build()
        self.assertEqual(len(self.clock.calls), calls)  # build_units 沿用列表，不再連網
        self.assertEqual(after["units"], before["units"])
        self.assertEqual(after["posts"], before["posts"])
        self.assert_interval()

    def test_pool1_failure_keeps_offices(self):
        self.assertEqual(self.run_scrape(), 0)
        before = self.build()
        self.dead = {1}
        self.assertEqual(self.run_scrape(), 0)
        after = self.build()
        self.assertEqual((after["units"], after["posts"]), (before["units"], before["posts"]))

    def test_all_failed_stops_after_five(self):
        self.dead = set(POOLS)
        self.assertEqual(self.run_scrape(), 1)
        self.assertEqual(sorted({p for _, p in self.clock.calls}), sorted(POOLS[:5]))
        self.assertFalse((self.tmp / "lists.json").exists())
        self.assertIn("::error title=擷取中止::", self.out.getvalue())

    def test_more_than_one_third_failed_stops(self):
        self.dead = set(POOLS[::2])  # 一半失敗但不連續
        self.assertEqual(self.run_scrape(), 1)
        tried_dead = {p for _, p in self.clock.calls} & self.dead
        self.assertEqual(len(tried_dead), len(POOLS) // 3 + 1)
        self.assertFalse((self.tmp / "lists.json").exists())


if __name__ == "__main__":
    unittest.main()
