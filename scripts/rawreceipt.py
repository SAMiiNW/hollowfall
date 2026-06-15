"""Fetch raw genvm logs for a tx via the provider, decoding any blobs."""
import base64
import json
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from gl import make_client  # noqa: E402


def try_b64(s):
    try:
        d = base64.b64decode(s + "===").decode("utf-8", "replace")
        pr = sum(1 for c in d if 32 <= ord(c) < 127 or c in "\n\t")
        if d and pr / len(d) > 0.75:
            return d
    except Exception:
        pass
    return None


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
    for method in ("eth_getTransactionReceipt", "gen_getTransactionByHash"):
        try:
            res = client.provider.make_request(method=method, params=[tx])
            r = res.get("result")
            print("=====", method, "=====")
            for path, val in walk(r):
                if isinstance(val, str) and len(val) > 30:
                    dec = try_b64(val)
                    if dec and any(t in dec.lower() for t in ("error", "trace", "raise", "line", "exception", "rollback")):
                        print("[blob @", path, "]")
                        print(dec[:2500])
                        print()
        except Exception as e:
            print(method, "failed:", e)


if __name__ == "__main__":
    main()
