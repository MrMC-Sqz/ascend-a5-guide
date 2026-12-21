#!/usr/bin/env python3
"""Convert two successful HIXL device-only probe logs to a redacted CSV."""
import csv
import sys

SIZES = tuple(64 * 4**i for i in range(11))


def extract(path, a, b):
    rows = []
    pending = [0, 0]
    selected = False
    with open(path, errors="replace") as log:
        for line in log:
            if ("EndpointMatcher selected link" in line and
                    "protocol:ub_ctp, placement:device, comm_type:UB_D2D" in line):
                selected = True
            for get in (0, 1):
                if f"BatchTransferDeviceSync done. is_get={get} list_num=1" in line:
                    pending[get] += 1
            if line.startswith("PROBE,"):
                get = int(len(rows) >= len(SIZES))
                src, dst, op = (b, a, "READ") if get else (a, b, "WRITE")
                size = SIZES[len(rows) % len(SIZES)]
                if (not selected or pending[get] != 2 or pending[1 - get] or
                        line.strip() != f"PROBE,urma,hixl,{src},{dst},{size},{op}"):
                    raise ValueError("Incomplete or unexpected device probe")
                rows.append((src, dst, size, op, "UB_D2D", "ub_ctp", pending[get]))
                pending[get] = 0
    if len(rows) != 22 or any(pending):
        raise ValueError("Expected two complete series")
    return rows


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit("python3 check_pair.py check01.log check10.log")
    data = extract(sys.argv[1], "npu0", "npu1") + extract(sys.argv[2], "npu1", "npu0")
    writer = csv.writer(sys.stdout, lineterminator="\n")
    writer.writerow(("src", "dst", "bytes", "op", "link", "protocol", "done_lines"))
    writer.writerows(data)
