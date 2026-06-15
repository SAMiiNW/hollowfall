import base64
import json
import os
import sys

from genlayer_py import create_client, create_account
from genlayer_py.chains import studionet

sys.path.insert(0, os.path.dirname(__file__))
from gl import load_pk  # noqa: E402

OUT = os.path.join(os.path.dirname(__file__), "..", "studio_diag.txt")


def main():
    tx = sys.argv[1]
    account = create_account(account_private_key=load_pk())
    client = create_client(chain=studionet, account=account)
    full = client.get_transaction(transaction_hash=tx)
    if not isinstance(full, dict):
        full = dict(full)
    lines = []
    cd = full.get("consensus_data") or {}
    lr = cd.get("leader_receipt") if isinstance(cd, dict) else None
    if isinstance(lr, list):
        lr = lr[0] if lr else None
    lines.append("leader keys: " + (",".join(lr.keys()) if isinstance(lr, dict) else str(type(lr))))
    if isinstance(lr, dict):
        for k in ("execution_result", "error", "result"):
            lines.append(k + ": " + json.dumps(lr.get(k), default=str)[:1000])
        gr = lr.get("genvm_result")
        if gr:
            lines.append("genvm stdout: " + str(gr.get("stdout"))[:3000])
            lines.append("genvm stderr: " + str(gr.get("stderr"))[:3000])
        # decode all eq_outputs / calldata
        for k, v in lr.items():
            if isinstance(v, str):
                try:
                    d = base64.b64decode(v + "===").decode("utf-8", "replace")
                    if any(t in d.lower() for t in ("trace", "error", "line ", "raise", "exception")):
                        lines.append("=== b64 " + k + " ===")
                        lines.append(d[:3000])
                except Exception:
                    pass
    with open(OUT, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print("done")


if __name__ == "__main__":
    main()
