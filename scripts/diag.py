"""Diagnose a deploy tx: get the genvm stderr/error via multiple provider methods."""
import base64
import json
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from gl import make_client  # noqa: E402

TX = "0xed22aff1fb5d185cc86f835174a235cf0ce8ac6dd3c117feb2e1b700c26d25f3"
OUT = os.path.join(os.path.dirname(__file__), "..", "diag.txt")


def b64try(s):
    try:
        d = base64.b64decode(s + "===").decode("utf-8", "replace")
        pr = sum(1 for c in d if 32 <= ord(c) < 127 or c in "\n\t\r")
        if d and pr / max(1, len(d)) > 0.7:
            return d
    except Exception:
        return None
    return None


def walk(o, p=""):
    if isinstance(o, dict):
        for k, v in o.items():
            yield from walk(v, p + "/" + str(k))
    elif isinstance(o, (list, tuple)):
        for i, v in enumerate(o):
            yield from walk(v, p + "[" + str(i) + "]")
    else:
        yield p, o


def main():
    client, account = make_client()
    lines = []
    # full transaction (all rounds, including validator receipts)
    full = client.get_transaction(transaction_hash=TX)
    if not isinstance(full, dict):
        full = dict(full)
    lines.append("top keys: " + ",".join(full.keys()))
    for path, val in walk(full):
        if isinstance(val, str) and len(val) > 24:
            dec = b64try(val)
            if dec and any(t in dec.lower() for t in ("traceback", "error", "exception", "raise ", " line ", "rollback", "stderr", "genvm", "userError".lower())):
                lines.append("=== blob @ " + path + " ===")
                lines.append(dec[:4000])
    with open(OUT, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print("done, lines:", len(lines))


if __name__ == "__main__":
    main()
