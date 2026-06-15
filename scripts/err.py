"""Scan an entire tx for any base64 blob that decodes to a python traceback."""
import base64
import json
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from gl import make_client  # noqa: E402


def walk(obj, path=""):
    if isinstance(obj, dict):
        for k, v in obj.items():
            yield from walk(v, path + "/" + str(k))
    elif isinstance(obj, (list, tuple)):
        for i, v in enumerate(obj):
            yield from walk(v, path + "[" + str(i) + "]")
    else:
        yield path, obj


def main():
    tx = sys.argv[1]
    client, account = make_client()
    full = client.get_transaction(transaction_hash=tx)
    if not isinstance(full, dict):
        full = dict(full)
    print("tx_receipt:", json.dumps(full.get("tx_receipt"), default=str)[:1500])
    seen = set()
    for path, val in walk(full):
        if not isinstance(val, str) or len(val) < 16:
            continue
        for cand in (val,):
            try:
                dec = base64.b64decode(cand + "===").decode("utf-8", "replace")
            except Exception:
                continue
            printable = sum(1 for c in dec if 32 <= ord(c) < 127 or c in "\n\t")
            if len(dec) and printable / len(dec) > 0.8 and len(dec) > 20:
                low = dec.lower()
                if any(t in low for t in ("error", "trace", "exception", "rollback", "raise", "genvm", "stdout", "panic", "line")):
                    if dec[:80] in seen:
                        continue
                    seen.add(dec[:80])
                    print("=== decoded at", path, "===")
                    print(dec[:2500])
                    print()


if __name__ == "__main__":
    main()
