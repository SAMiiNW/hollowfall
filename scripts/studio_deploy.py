"""Deploy to gasless StudioNet to surface the genvm error fast."""
import json
import os
import sys

from genlayer_py import create_client, create_account
from genlayer_py.chains import studionet
from genlayer_py.types import TransactionStatus

sys.path.insert(0, os.path.dirname(__file__))
from gl import load_pk  # noqa: E402

OUT = os.path.join(os.path.dirname(__file__), "..", "studio_out.txt")


def main():
    account = create_account(account_private_key=load_pk())
    client = create_client(chain=studionet, account=account)
    root = os.path.dirname(os.path.dirname(__file__))
    code = open(os.path.join(root, "contracts", "contract.py"), "r", encoding="utf-8").read()
    lines = []
    try:
        tx = client.deploy_contract(code=code, args=[])
        lines.append("deploy tx: " + str(tx))
        receipt = client.wait_for_transaction_receipt(
            transaction_hash=tx, status=TransactionStatus.ACCEPTED, interval=3000, retries=60
        )
        if not isinstance(receipt, dict):
            receipt = dict(receipt)
        lines.append("exec: " + str(receipt.get("tx_execution_result_name")))
        lines.append("recipient: " + str(receipt.get("recipient")))
        # dump full
        full = client.get_transaction(transaction_hash=tx)
        if not isinstance(full, dict):
            full = dict(full)
        import base64
        def walk(o, p=""):
            if isinstance(o, dict):
                for k, v in o.items():
                    yield from walk(v, p + "/" + str(k))
            elif isinstance(o, (list, tuple)):
                for i, v in enumerate(o):
                    yield from walk(v, p + "[" + str(i) + "]")
            else:
                yield p, o
        for path, val in walk(full):
            if isinstance(val, str) and len(val) > 16:
                try:
                    d = base64.b64decode(val + "===").decode("utf-8", "replace")
                    pr = sum(1 for c in d if 32 <= ord(c) < 127 or c in "\n\t\r")
                    if d and pr / len(d) > 0.7 and any(t in d.lower() for t in ("error", "trace", "line ", "raise", "exception")):
                        lines.append("=== blob @ " + path + " ===")
                        lines.append(d[:4000])
                except Exception:
                    pass
    except Exception as e:
        lines.append("EXC: " + repr(e)[:3000])
    with open(OUT, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print("wrote", OUT)


if __name__ == "__main__":
    main()
