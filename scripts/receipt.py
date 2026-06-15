"""Dump a transaction's full receipt / execution detail."""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from gl import make_client  # noqa: E402


def deep(obj, depth=0, maxd=6):
    if depth > maxd:
        return "..."
    if isinstance(obj, dict):
        return {k: deep(v, depth + 1, maxd) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [deep(v, depth + 1, maxd) for v in obj[:8]]
    return obj


def main():
    tx = sys.argv[1]
    client, account = make_client()
    full = client.get_transaction(transaction_hash=tx)
    if not isinstance(full, dict):
        full = dict(full) if hasattr(full, "items") else {"raw": str(full)}
    # Print top-level keys
    print("KEYS:", list(full.keys()))
    for key in ("status_name", "tx_execution_result_name", "result_name", "recipient"):
        print(key, "=", full.get(key))
    cd = full.get("consensus_data")
    if cd:
        lr = None
        if isinstance(cd, dict):
            lr = cd.get("leader_receipt")
        if lr:
            first = lr[0] if isinstance(lr, list) else lr
            if isinstance(first, dict):
                print("LEADER result:", first.get("execution_result"))
                gm = first.get("genvm_result") or {}
                print("genvm stdout:", str(gm.get("stdout"))[:2000])
                print("genvm stderr:", str(gm.get("stderr"))[:3000])
    # fallback raw
    print("\n--- raw (trimmed) ---")
    print(json.dumps(deep(full), indent=2, default=str)[:4000])


if __name__ == "__main__":
    main()
