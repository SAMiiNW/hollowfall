"""Execute real on-chain writes on Bradbury: start_run then take_action.
Tolerant of unknown status codes and non-terminal timeouts."""
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(__file__))
from gl import make_client, read_view  # noqa: E402

# Patch unknown status codes so decode() never crashes.
import genlayer_py.types.transactions as T  # noqa: E402
from genlayer_py.types.transactions import TransactionStatus  # noqa: E402
for code in ("9", "10", "11", "14", "15", "16"):
    T.TRANSACTION_STATUS_NUMBER_TO_NAME.setdefault(code, TransactionStatus.LEADER_TIMEOUT)

OUT = os.path.join(os.path.dirname(__file__), "..", "write_out.txt")
TERMINAL = {"ACCEPTED", "FINALIZED", "UNDETERMINED", "CANCELED"}

lines = []


def log(m):
    lines.append(str(m))
    with open(OUT, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))


def poll(client, tx, label, retries=200):
    last = None
    for i in range(retries):
        try:
            full = client.get_transaction(transaction_hash=tx)
            if not isinstance(full, dict):
                full = dict(full)
            name = str(full.get("status_name"))
            if name != last:
                log(label + " status=" + name)
                last = name
            if name in TERMINAL:
                log(label + " FINAL status=" + name + " exec=" + str(full.get("tx_execution_result_name")) + " result=" + str(full.get("result_name")))
                return name
        except Exception as e:
            log(label + " poll err " + repr(e)[:140])
        time.sleep(6)
    log(label + " TIMED OUT")
    return None


def main():
    addr = sys.argv[1] if len(sys.argv) > 1 else json.load(open(os.path.join(os.path.dirname(os.path.dirname(__file__)), "deployment.json")))["address"]
    run_id = sys.argv[2] if len(sys.argv) > 2 else "genesis-descent"
    client, account = make_client()
    log("addr=" + addr + " run_id=" + run_id)

    # start_run
    tx1 = client.write_contract(address=addr, function_name="start_run", args=[run_id])
    log("start_run tx=" + str(tx1))
    poll(client, tx1, "start_run")
    try:
        log("run after start: " + json.dumps(read_view(client, account, addr, "get_run", [run_id]), default=str))
    except Exception as e:
        log("read err: " + repr(e)[:200])

    # take_action (real LLM consensus)
    action = "I lift my torch high and pry open the rusted iron grate blocking the stairwell"
    tx2 = client.write_contract(address=addr, function_name="take_action", args=[run_id, action])
    log("take_action tx=" + str(tx2))
    poll(client, tx2, "take_action")
    time.sleep(4)
    try:
        log("run after action: " + json.dumps(read_view(client, account, addr, "get_run", [run_id]), default=str))
        log("stats: " + json.dumps(read_view(client, account, addr, "get_stats"), default=str))
    except Exception as e:
        log("read err2: " + repr(e)[:200])
    log("WRITE VERIFY DONE")


if __name__ == "__main__":
    main()
