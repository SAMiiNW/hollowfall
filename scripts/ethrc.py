import base64
import json
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from gl import make_client  # noqa: E402


def main():
    tx = sys.argv[1]
    client, account = make_client()
    res = client.provider.make_request(method="eth_getTransactionReceipt", params=[tx])
    r = res.get("result")
    out = os.path.join(os.path.dirname(__file__), "..", "ethrc.json")
    with open(out, "w", encoding="utf-8") as f:
        json.dump(r, f, indent=2, default=str)
    print("wrote", out)
    print("keys:", list(r.keys()) if isinstance(r, dict) else type(r))
    # logs
    logs = r.get("logs") if isinstance(r, dict) else None
    print("status:", r.get("status") if isinstance(r, dict) else None)
    if logs:
        for lg in logs:
            data = lg.get("data", "")
            if data.startswith("0x"):
                try:
                    dec = bytes.fromhex(data[2:]).decode("utf-8", "replace")
                    print("LOG:", dec[:2000])
                except Exception:
                    pass


if __name__ == "__main__":
    main()
