"""Dump full tx json to a file for inspection."""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from gl import make_client  # noqa: E402


def main():
    tx = sys.argv[1]
    client, account = make_client()
    full = client.get_transaction(transaction_hash=tx)
    if not isinstance(full, dict):
        full = dict(full)
    out = os.path.join(os.path.dirname(__file__), "..", "txdump.json")
    with open(out, "w", encoding="utf-8") as f:
        json.dump(full, f, indent=2, default=str)
    print("wrote", out)
    # Print the consensus_data raw
    print(json.dumps(full.get("consensus_data"), default=str)[:3000])


if __name__ == "__main__":
    main()
