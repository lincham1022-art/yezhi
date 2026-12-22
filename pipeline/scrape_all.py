"""
單一程序依序抓完所有 pool（GitHub Actions 用）

- 全部 pool 共用 scrape_dyu 的 requests.Session 與請求間隔（至少 3 秒）。
- 單一 pool 重試後仍失敗：寫 warning，繼續下一個；build_units.py 會沿用上一版的資料。
- 失敗超過三分之一，或連續 5 個 pool 失敗：提早結束、回傳失敗，workflow 不發布。
- 各 pool 的列表存到暫存檔，build_units.py --lists 直接沿用。

用法：
    .venv\\Scripts\\python scrape_all.py --since 2026-08-01
"""
from __future__ import annotations

import argparse
import json
import sys
from datetime import date
from pathlib import Path

import build_units as B
import scrape_dyu as S

LISTS_PATH = S.ROOT / "cache" / "lists.json"
MAX_CONSECUTIVE_FAILURES = 5
MAX_FAILED_RATIO = 1 / 3


def all_pools() -> list[int]:
    return [1, *[d[3] for d in B.load_departments()], *[b[3] for b in B.BOARDS]]


def run(pools: list[int], since: str, until: str, lists_path: Path) -> int:
    lists_path.unlink(missing_ok=True)  # 不沿用上一次執行的列表
    lists: dict[int, list[dict]] = {}
    failed: list[int] = []
    consecutive = 0
    for pool in pools:
        print(f"── pool {pool}", flush=True)
        try:
            lists[pool] = S.scrape_pool(pool, since, until, 80 if pool == 1 else 40)
            consecutive = 0
        except Exception as e:  # noqa: BLE001  記下來、顯示出來，由下面的門檻決定整次是否失敗
            failed.append(pool)
            consecutive += 1
            reason = f"{type(e).__name__}: {e}".replace("\n", " ")[:500]
            print(f"::warning title=擷取失敗::pool {pool} → {reason}", flush=True)
            if consecutive >= MAX_CONSECUTIVE_FAILURES or len(failed) > len(pools) * MAX_FAILED_RATIO:
                print(f"::error title=擷取中止::失敗 {len(failed)}/{len(pools)} 個 pool（連續 {consecutive} 個），不發布。最後錯誤：{reason}")
                return 1
    lists_path.parent.mkdir(parents=True, exist_ok=True)
    lists_path.write_text(json.dumps({"since": since, "until": until, "pools": lists, "failed": failed}, ensure_ascii=False), encoding="utf-8")
    print(f"擷取完成：成功 {len(lists)} 個 pool，失敗 {len(failed)} 個 {failed or ''}")
    return 0


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--since", default="2026-08-01")
    ap.add_argument("--until", default=str(date.today()))
    args = ap.parse_args()
    sys.exit(run(all_pools(), args.since, args.until, LISTS_PATH))


if __name__ == "__main__":
    main()
