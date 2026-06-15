import json
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from gl import make_client, read_view  # noqa: E402


def main():
    root = os.path.dirname(os.path.dirname(__file__))
    addr = json.load(open(os.path.join(root, "deployment.json")))["address"]
    if len(sys.argv) > 1:
        addr = sys.argv[1]
    client, account = make_client()
    lines = ["addr: " + str(addr)]
    try:
        stats = read_view(client, account, addr, "get_stats")
        lines.append("get_stats: " + json.dumps(stats, default=str))
    except Exception as e:
        lines.append("get_stats ERROR: " + repr(e)[:800])
    with open(os.path.join(root, "readout.txt"), "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print("wrote readout.txt")


if __name__ == "__main__":
    main()
