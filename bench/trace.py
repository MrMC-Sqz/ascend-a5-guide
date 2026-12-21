#!/usr/bin/env python3
"""Extract host-copy evidence from two mapped_bench probe logs.

Usage: python3 trace.py trace0.log trace1.log > trace.csv
Only counts of matching lines are exported. They are not operation counts.
"""

import csv
import re
import sys


# mapped_bench.asc uses 64 B, 256 B, ... through 64 MiB in both directions.
SIZES = tuple(64 * 4**i for i in range(11))
EXPECTED = [(op, n) for op in ("read", "write") for n in SIZES]
MARKER = re.compile(r"PROBE_(BEGIN|END)\s+(read|write)\s+([0-9]{1,8})")
SUBMIT = re.compile(r"\bsvm_urma_chan_submit\b", re.IGNORECASE)
FILL = re.compile(r"\bsvm_fill_jfs_info\b", re.IGNORECASE)


def extract(lines, card):
    """Ignore setup and verification copies outside the probe markers."""
    active = None
    counts = {}
    for number, line in enumerate(lines, 1):
        line = line.strip()
        where = f"npu{card}, line {number}"
        if line.startswith("CASE ") and line.split()[1:4] != [str(card), "ddr", "probe"]:
            raise ValueError(f"{where}: wrong card or probe mode")
        if "PROBE_BEGIN" in line or "PROBE_END" in line:
            marker = MARKER.fullmatch(line)
            if marker is None:
                raise ValueError(f"{where}: invalid probe marker")
            kind, op, size = marker.groups()
            key = (op, int(size))
            if kind == "BEGIN":
                if active is not None or key not in EXPECTED or key in counts:
                    raise ValueError(f"{where}: nested, unexpected or duplicate probe")
                active = key
                submit = fill = 0
            else:
                if active != key:
                    raise ValueError(f"{where}: unmatched probe end")
                if not submit or not fill:
                    raise ValueError(f"{where}: incomplete URMA evidence for {op} {size}")
                counts[key] = (submit, fill)
                active = None
        elif active is not None:
            submit += int(SUBMIT.search(line) is not None)
            fill += int(FILL.search(line) is not None)

    if active is not None:
        raise ValueError(f"npu{card}: unterminated probe")
    rows = []
    for op, size in EXPECTED:
        if (op, size) not in counts:
            raise ValueError(f"npu{card}: missing {op} {size}")
        route = ("ddr", f"npu{card}") if op == "read" else (f"npu{card}", "ddr")
        rows.append((*route, size, *counts[op, size]))
    return rows


def main(paths):
    if len(paths) != 2:
        raise SystemExit("usage: python3 trace.py trace0.log trace1.log")
    rows = []
    for card, path in enumerate(paths):
        try:
            with open(path, encoding="utf-8", errors="replace") as log:
                rows.extend(extract(log, card))
        except OSError:
            raise SystemExit(f"cannot read probe log for npu{card}") from None
        except ValueError as exc:
            raise SystemExit(str(exc)) from None

    # Publish only after validating all 44 sections, never a partial CSV.
    writer = csv.writer(sys.stdout, lineterminator="\n")
    writer.writerow(("src", "dst", "bytes", "submit_lines", "fill_lines"))
    writer.writerows(rows)


if __name__ == "__main__":
    main(sys.argv[1:])
