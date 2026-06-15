"""Poll a tx using the SDK get_transaction, patching unknown status codes."""
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(__file__))
from gl import make_client  # noqa: E402

OUT = os.path.join(os.path.dirname(__file__), "..", "poll_out.txt")

# Patch the status enum so unknown codes (e.g. 14) do not crash decode().
import genlayer_py.types.transactions as T  # noqa: E402
from genlayer_py.types.transactions import TransactionStatus  # noqa: E402

for code in ("9", "10", "11", "14", "15", "16"):
    if code not in T.TRANSACTION_STATUS_NUMBER_TO_NAME:
        # map unknowns to LEADER_TIMEOUT-like non-terminal so we keep polling
        T.TRANSACTION_STATUS_NUMBER_TO_NAME[code] = TransactionStatus.LEADER_TIMEOUT

TERMINAL = {"ACCEPTED", "FINALIZED", "UNDETERMINED", "CANCELED"}


def main():
    tx = sys.argv[1]
    client, account = make_client()
    lines = []

    def log(m):
        lines.append(str(m))
        with open(OUT, "w", encoding="utf-8") as f:
            f.write("\n".join(lines))

    last = None
    for i in range(200):
        try:
            full = client.get_transaction(transaction_hash=tx)
            if not isinstance(full, dict):
                full = dict(full)
            name = str(full.get("status_name"))
            exec_name = str(full.get("tx_execution_result_name"))
            recipient = full.get("recipient")
            if name != last:
                log("iter " + str(i) + " status=" + name + " exec=" + exec_name + " recipient=" + str(recipient))
                last = name
            if name in TERMINAL:
                log("FINAL status=" + name + " exec=" + exec_name + " recipient=" + str(recipient) + " result=" + str(full.get("result_name")))
                out = {"tx": tx, "address": str(recipient), "status": name, "exec": exec_name}
                root = os.path.dirname(os.path.dirname(__file__))
                with open(os.path.join(root, "deployment.json"), "w", encoding="utf-8") as f:
                    json.dump(out, f, indent=2)
                log("wrote deployment.json")
                return
        except Exception as e:
            log("iter " + str(i) + " err " + repr(e)[:160])
        time.sleep(6)
    log("TIMED OUT")


if __name__ == "__main__":
    main()
