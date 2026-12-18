"""印出要擷取機會公告的 pool_ID（一般行政 1、系所、公告分類），給 GitHub Actions 的迴圈使用。"""
import build_units as B

print(" ".join(str(p) for p in [*[d[3] for d in B.load_departments()], *[b[3] for b in B.BOARDS]]))
