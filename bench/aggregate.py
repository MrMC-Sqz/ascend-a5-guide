#!/usr/bin/env python3
"""Validate the complete matrix, then compute the points shown in the lab.

python3 aggregate.py --collect trace.csv pair.csv logs/*.items > samples.csv
python3 aggregate.py samples.csv > summary.csv
python3 aggregate.py --json samples.csv > points.json
"""
import argparse
import csv
import json
import sys
from itertools import permutations
from pathlib import Path

SIZES = tuple(64 * 4**i for i in range(11))
ENDPOINTS = ("npu0", "npu1", "ddr")
KEY = ["mode", "method", "src", "dst", "bytes", "op"]
SAMPLES = KEY + [f"ns_{i+1:03d}" for i in range(101)]
SUMMARY = KEY + ["n", "p50_us", "p95_us", "bandwidth_GB_s"]


def expected():
    for src, dst in permutations(ENDPOINTS, 2):
        host = "ddr" in (src, dst)
        host_op = "WRITE" if src == "ddr" else "READ"
        for n in SIZES:
            for op in ([host_op] if host else ["WRITE", "READ"]):
                yield ("urma", "svm" if host else "hixl", src, dst, n, op)
            op = "READ" if src == "ddr" else "WRITE"
            for method in ("aiv16", "aiv1"):
                yield ("ubmem", method, src, dst, n, op)


def evidence(path, pairs):
    seen = set()
    with path.open(newline="") as f:
        for row in csv.DictReader(f):
            k = row["src"], row["dst"], int(row["bytes"])
            if min(int(row[x]) for x in ("submit_lines", "fill_lines")) < 1 or k in seen:
                raise ValueError("Missing URMA evidence or duplicate probe")
            seen.add(k)
    if seen != {key[2:5] for key in expected() if key[1] == "svm"}:
        raise ValueError("Invalid probe coverage")
    links = set()
    with pairs.open(newline="") as f:
        for row in csv.DictReader(f):
            k = ("urma", "hixl", row["src"], row["dst"], int(row["bytes"]), row["op"])
            if (row["link"], row["protocol"], row["done_lines"]) != ("UB_D2D", "ub_ctp", "2") or k in links:
                raise ValueError("Invalid HIXL probe")
            links.add(k)
    if links != {key for key in expected() if key[1] == "hixl"}:
        raise ValueError("Invalid HIXL probe coverage")
    return seen


def load(paths, trace):
    seen = evidence(*trace) if trace else None
    points = {}
    for path in paths:
        with path.open(newline="") as stream:
            rows = csv.reader(stream)
            if not trace and next(rows) != SAMPLES:
                raise ValueError("Invalid sample header")
            for row in rows:
                if trace and row.pop(0) != "SAMPLE":
                    raise ValueError("Expected SAMPLE rows")
                mode, method, src, dst, n, op, *times = row
                n = int(n)
                if trace and mode == "baseline" and method == "aclrt" and op == "COPY":
                    if (src, dst, n) not in seen:
                        raise ValueError("Unverified host transfer")
                    mode, method, op = "urma", "svm", "WRITE" if src == "ddr" else "READ"
                elif trace and method == "svm":
                    raise ValueError("Expected original COPY labels")
                key = mode, method, src, dst, n, op
                times = list(map(int, times))
                if len(times) != 101 or min(times) < 1 or key in points:
                    raise ValueError(f"Invalid samples or duplicate point {key}")
                points[key] = times
    diff = set(expected()) ^ set(points)
    if diff:
        raise ValueError(f"Unexpected or missing measurements, e.g. {sorted(diff)[0]}")
    return points


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    options = parser.add_mutually_exclusive_group()
    options.add_argument("--collect", type=Path, nargs=2, metavar=("TRACE_CSV", "PAIR_CSV"))
    options.add_argument("--json", action="store_true")
    parser.add_argument("files", type=Path, nargs="+")
    args = parser.parse_args()
    points = load(args.files, args.collect)
    out = csv.writer(sys.stdout, lineterminator="\n")
    if not args.json:
        out.writerow(SAMPLES if args.collect else SUMMARY)
    result = []
    for key in expected():
        times = points[key]
        if args.collect:
            out.writerow([*key, *times])
            continue
        ordered = sorted(times)
        # Nearest rank: ceil(101 * .50) == 51, ceil(101 * .95) == 96.
        p50, p95 = ordered[50], ordered[95]
        values = [len(times), p50 / 1000, p95 / 1000, round(key[4] / p50, 12)]
        if args.json:
            result.append(dict(zip(KEY + ["n", "p50", "p95", "bw"], [*key, *values])))
        else:
            out.writerow([*key, *values])
    if args.json:
        print(json.dumps(result, separators=(",", ":"), allow_nan=False))


if __name__ == "__main__":
    main()
