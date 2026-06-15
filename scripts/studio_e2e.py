"""Full end-to-end on gasless StudioNet: deploy, start_run, take_action, read state.
This exercises real leader+validator consensus and the live LLM."""
import json
import os
import sys

from genlayer_py import create_client, create_account
from genlayer_py.chains import studionet
from genlayer_py.types import TransactionStatus

sys.path.insert(0, os.path.dirname(__file__))
from gl import load_pk  # noqa: E402

OUT = os.path.join(os.path.dirname(__file__), "..", "studio_e2e.txt")


def main():
    account = create_account(account_private_key=load_pk())
    client = create_client(chain=studionet, account=account)
    root = os.path.dirname(os.path.dirname(__file__))
    code = open(os.path.join(root, "contracts", "contract.py"), "r", encoding="utf-8").read()
    lines = []

    def log(m):
        lines.append(str(m))
        with open(OUT, "w", encoding="utf-8") as f:
            f.write("\n".join(lines))

    tx = client.deploy_contract(code=code, args=[])
    r = client.wait_for_transaction_receipt(transaction_hash=tx, status=TransactionStatus.ACCEPTED, interval=3000, retries=80)
    if not isinstance(r, dict):
        r = dict(r)
    addr = r.get("recipient")
    log("deployed: " + str(addr) + " exec=" + str(r.get("tx_execution_result_name")))

    def read(fn, args=None):
        return client.read_contract(address=addr, function_name=fn, args=args or [])

    try:
        log("stats0: " + json.dumps(read("get_stats"), default=str))
    except Exception as e:
        log("read err: " + repr(e)[:300])

    # start a run
    tx2 = client.write_contract(address=addr, function_name="start_run", args=["studio-run-1"])
    r2 = client.wait_for_transaction_receipt(transaction_hash=tx2, status=TransactionStatus.ACCEPTED, interval=3000, retries=120)
    if not isinstance(r2, dict):
        r2 = dict(r2)
    log("start_run exec=" + str(r2.get("tx_execution_result_name")))
    try:
        log("run after start: " + json.dumps(read("get_run", ["studio-run-1"]), default=str))
    except Exception as e:
        log("read run err: " + repr(e)[:300])

    # take an action (real LLM under consensus)
    tx3 = client.write_contract(address=addr, function_name="take_action", args=["studio-run-1", "I raise my torch and search the cracked stone wall for a hidden lever"])
    r3 = client.wait_for_transaction_receipt(transaction_hash=tx3, status=TransactionStatus.ACCEPTED, interval=4000, retries=150)
    if not isinstance(r3, dict):
        r3 = dict(r3)
    log("take_action exec=" + str(r3.get("tx_execution_result_name")) + " status=" + str(r3.get("status_name")) + " result=" + str(r3.get("result_name")))
    try:
        log("run after action: " + json.dumps(read("get_run", ["studio-run-1"]), default=str))
        log("stats1: " + json.dumps(read("get_stats"), default=str))
        log("chronicle: " + json.dumps(read("get_chronicle", [0]), default=str)[:1200])
    except Exception as e:
        log("read err2: " + repr(e)[:300])
    log("E2E DONE")


if __name__ == "__main__":
    main()
