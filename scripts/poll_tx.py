"""Poll a tx via raw provider, tolerant of unknown status codes the SDK can't decode."""
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(__file__))
from gl import make_client  # noqa: E402

OUT = os.path.join(os.path.dirname(__file__), "..", "poll_out.txt")

STATUS = {
    "1": "PENDING", "2": "PROPOSING", "3": "COMMITTING", "4": "REVEALING",
    "5": "ACCEPTED", "6": "UNDETERMINED", "7": "FINALIZED", "8": "CANCELED",
    "12": "VALIDATORS_TIMEOUT", "13": "LEADER_TIMEOUT", "14": "LEADER_TIMEOUT",
}
TERMINAL = {"ACCEPTED", "FINALIZED", "UNDETERMINED", "CANCELED"}


def main():
    tx = sys.argv[1]
    client, account = make_client()
    lines = []

    def log(m):
        lines.append(str(m))
        with open(OUT, "w", encoding="utf-8") as f:
            f.write("\n".join(lines))

    for i in range(180):
        try:
            res = client.provider.make_request(method="eth_getTransactionByHash", params=[tx])
            r = res.get("result")
        except Exception as e:
            log("rpc err " + repr(e)[:200])
            time.sleep(6)
            continue
        if not isinstance(r, dict):
            log("iter " + str(i) + " no result yet")
            time.sleep(6)
            continue
        st = str(r.get("status"))
        name = STATUS.get(st, st)
        recipient = r.get("recipient")
        exec_name = None
        # status_name / exec result may be present in non-eth variant
        log("iter " + str(i) + " status=" + name + " recipient=" + str(recipient))
        if name in TERMINAL:
            # fetch exec result via gen variant
            try:
                res2 = client.provider.make_request(method="eth_getTransactionByHash", params=[tx])
                full = res2.get("result")
                log("FINAL status=" + name + " recipient=" + str(recipient))
                log("exec_result=" + str(full.get("tx_execution_result")) if isinstance(full, dict) else "")
            except Exception:
                pass
            out = {"tx": tx, "address": str(recipient), "status": name}
            root = os.path.dirname(os.path.dirname(__file__))
            with open(os.path.join(root, "deployment.json"), "w", encoding="utf-8") as f:
                json.dump(out, f, indent=2)
            log("wrote deployment.json")
            return
        time.sleep(6)
    log("TIMED OUT polling")


if __name__ == "__main__":
    main()
