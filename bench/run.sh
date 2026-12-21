#!/usr/bin/env bash
# Use a new output directory for each run. Keep raw logs private.
set -euo pipefail
umask 077
cd "$(dirname "$0")"
: "${ASCEND_HOME_PATH:?Load the CANN environment first}"
p="$ASCEND_HOME_PATH"
work=$(mktemp -d "${TMPDIR:-/tmp}/a5-bench.XXXXXXXX")
echo "Output directory: $work"
mkdir "$work/rows"
ulimit -c 0

g++ -std=c++17 -O2 -D_GLIBCXX_USE_CXX11_ABI=0 -pthread urma_hixl.cpp \
  -I"$p/include" -L"$p/lib64" -lascendcl -lhccl -lcann_hixl -lmetadef -o "$work/urma_hixl"
bisheng -x asc --npu-arch=dav-3510 -O2 -std=c++17 -I"$p/include" mapped_bench.asc \
  -L"$p/lib64" -lascendcl -lruntime -lstdc++ -o "$work/mapped_bench"

bind=()
if [[ -n "${A5_CPUS:-}" ]]; then bind=(taskset -c "$A5_CPUS"); fi
export ASCEND_LOG_PRINT_TO_STDOUT=1 ASCEND_GLOBAL_LOG_LEVEL=3
unset ASCEND_MODULE_LOG_LEVEL
run_case() {
    local name=$1
    shift
    npu-smi info > "$work/status.log"
    for card in 0 1; do
        if ! grep -q "No running processes found in NPU $card " "$work/status.log"; then
            echo "Cannot confirm NPU $card is idle" >&2
            exit 1
        fi
    done
    echo "Running $name"
    timeout -k 10s 180s "${bind[@]}" "$@" > "$work/$name.log" 2>&1
}
measure() {
    local name=$1
    shift
    run_case "$name" "$@"
    grep '^SAMPLE,' "$work/$name.log" > "$work/rows/$name.items"
}
hx="$work/urma_hixl"
mb="$work/mapped_bench"
base=${A5_PORT:-36240}
[[ "$base" =~ ^[1-9][0-9]{3,4}$ ]] && (( base >= 1024 && base <= 65528 )) || exit 2
measure pair01 "$hx" npu0 npu1 "$base" both
measure pair10 "$hx" npu1 npu0 "$((base+2))" both
for id in 0 1; do
    measure "hostmap$id"  "$mb" "$id" ddr mapped both
    measure "hostcopy$id" "$mb" "$id" ddr copy both
    run_case "trace$id" env ASCEND_GLOBAL_LOG_LEVEL=0 ASCEND_MODULE_LOG_LEVEL=DRV=0 \
        "$mb" "$id" ddr probe both
done
for id in 0 1; do
    measure "send$id" "$mb" "$id" peer mapped write
done
run_case check01 env ASCEND_GLOBAL_LOG_LEVEL=1 "$hx" npu0 npu1 "$((base+4))" both probe
run_case check10 env ASCEND_GLOBAL_LOG_LEVEL=1 "$hx" npu1 npu0 "$((base+6))" both probe

python3 trace.py "$work/trace0.log" "$work/trace1.log" > "$work/trace.csv"
python3 check_pair.py "$work/check01.log" "$work/check10.log" > "$work/pair.csv"
python3 aggregate.py --collect "$work/trace.csv" "$work/pair.csv" "$work"/rows/*.items > "$work/samples.csv"
python3 aggregate.py "$work/samples.csv" > "$work/summary.csv"
echo "Validated $work/summary.csv"
