# 0、1 卡的搬运测试方法

[带宽与延迟的计算方法](https://mrmc-sqz.github.io/ascend-a5-guide/#lesson-27) · [主机诊断](trace.csv) · [卡间诊断](pair.csv)

本目录提供测试程序和复现步骤。示例使用昇腾 950DT 上的逻辑设备 0、1，每次只测一条通路，计时范围从发起搬运到可以提交下一笔请求。

## 先分清数据方向和发起方

箭头始终指向接收数据的内存。WRITE 由源端发起，READ 由目标端发起。主机发起的写和 NPU 发起的读，可以把同一份数据送到同一片 HBM。

| 数据方向 | URMA 路径和计时边界 | UBMem 路径和计时边界 |
| --- | --- | --- |
| DDR → HBM 0 或 1 | CPU 发起 WRITE，同步 `aclrtMemcpy` 调用到返回 | 目标卡 AIV 读映射 DDR，写本地 HBM |
| HBM 0 或 1 → DDR | CPU 发起 READ，同步 `aclrtMemcpy` 调用到返回 | 源卡 AIV 读本地 HBM，写映射 DDR |
| HBM 0 → 1 或 1 → 0 | 源卡侧 WRITE 或目标卡侧 READ，计时覆盖 `Hixl::TransferSync` 整次调用 | 源卡 AIV 读本地 HBM，写对端映射 |

两种 UBMem 配置都从主机发起核函数开始计时，计到 `aclrtSynchronizeStream` 返回。`aiv1` 只使用一颗向量核。`aiv16` 使用 `min(16, bytes / 32)` 颗，所以 64 B 和 256 B 分别只用 2 颗和 8 颗。各核处理互不重叠的一段，先由 MTE2 读到核内 Unified Buffer，等事件完成，再由 MTE3 写出，分块上限 64 KiB。这里的 UBMem 是对映射内存访问方式的简称。

## 怎样知道走了哪条通路

- **主机 URMA**　`aclrtMemcpy` 接口没有强制指定后端。主机缓冲区用 `aclrtMallocHost` 分配。独立进程用同一接口、方向和大小开驱动调试日志。只统计 `PROBE_BEGIN` 和 `PROBE_END` 之间的单次调用，排除准备和校验时的拷贝。[trace.py](trace.py) 检查 44 段均有 `svm_urma_chan_submit` 与 `Svm_fill_jfs_info`。CSV 中的两个计数是日志匹配行数，不可解释为硬件操作次数。方向取自主机视角，见 [UB 同步拷贝源码](https://gitcode.com/cann/driver/blob/44955dd9fd6c151f9ddf03613756b9387b7bc1fa/src/ascend_hal/svm/v3/op/ub_adapt/svm_ub_memcpy.c#L43) 和 [Jetty 请求构造](https://gitcode.com/cann/driver/blob/44955dd9fd6c151f9ddf03613756b9387b7bc1fa/src/ascend_hal/svm/v3/urma_adapt/urma_jetty/svm_urma_jetty.c#L288)。计时程序保守输出 `baseline,aclrt,COPY`，汇总脚本核对诊断后才将其归为 `urma,svm`。
- **卡间 URMA**　[urma_hixl.cpp](urma_hixl.cpp) 在单进程中创建两个引擎，各自注册 HBM，仅启用 `ub_ctp:device`。设备 HBM 使用 `ACL_MEM_MALLOC_HUGE_ONLY`，这是 CANN HIXL 设备示例采用的分配方式。回环端口用于控制面。独立诊断检查 [HIXL 端点匹配](https://gitcode.com/cann/hixl/blob/1cdc56e1cc2cc477cd62ac114741ef2cd282dfed/src/hixl/engine/endpoint_matcher.cc#L73) 的 `ub_ctp / device / UB_D2D` 和 [BatchTransferDeviceSync](https://gitcode.com/cann/hixl/blob/1cdc56e1cc2cc477cd62ac114741ef2cd282dfed/src/hixl/cs/hixl_cs_client.cc#L933) 完成记录。`is_get=0` 为 WRITE，`is_get=1` 为 READ。每点两次探测，各一次校验。[check_pair.py](check_pair.py) 逐点检查共 44 项。发布版探测循环已从最初的 1 MiB 单点扩展到全部 11 档，正式计时逻辑相同。
- **UBMem**　[mapped_bench.asc](mapped_bench.asc) 对 DDR 查询 AIV 映射支持，调用 `aclrtHostRegisterV2`、`aclrtHostGetDevicePointer`。跨卡时先确认 PeerAccess 能力并双向开启，用 `ACL_MEM_MALLOC_HUGE_FIRST_P2P` 分配 HBM。核函数对设备可访问的地址执行 `AscendC::DataCopy`。只有初始化和读回校验在计时外使用常规拷贝。

## 怎样判断测试结果能否纳入比较

- **建链或传输失败。** 记录端点、操作、失败阶段和返回码。建链超时不能当作一次传输耗时，失败的配置保留为缺测。
- **校验失败。** 预热和正式计时分别在阶段结束后校验目标内容。任一阶段校验失败都应排除这组样本，修正问题后整组重测。仅凭阶段末尾的校验无法定位哪次调用出错。
- **通路无法确认。** 若主机提交日志缺失或卡间端点、协议和预期不符，先检查诊断配置。[汇总脚本](aggregate.py)在收集阶段会检查通路证据、重复项、采样次数和配置覆盖范围，检查失败时停止汇总。

缺测不等于带宽为零，也不能据此断定硬件不支持某项操作。通过校验的慢样本仍参与分位数计算。

## 怎样分开比较页分配、描述符和核数

固定源端、目标端、传输总量和计时边界，每轮只改变一项。以同一份数据从 0 号卡流向 1 号卡为例，0 号卡发起 WRITE 和 1 号卡发起 READ 应分开记录。

- **页分配。** 页大小会改变同一缓冲区需要的映射条目数，可能影响地址转换开销。比较时记录分配标志和实际页类型。HIXL 和跨卡 AIV 示例同时改变了分配策略和搬运方式，不能把差异直接归因于页大小。
- **描述符。** 单描述符覆盖整段，批量提交则将多段放入同一次 `TransferSync`。固定总量、改变每块大小，才能分开考察分块和提交次数。整批耗时除以描述符数量只表示每块分摊的时间。
- **向量核。** 单核依次处理数据，多核可以并行处理不同区间。小载荷下，启动与同步开销可能占较大比例。增加核数后，内存或互联也可能限制吞吐。比较时记录实际启动的核数。

## 数值怎样得到

- 测试环境为昇腾 950DT、CANN 9.2.1。采样前检查两张卡是否空闲，记录锁频、缓存、地址复用和主机线程亲和性设置。若要固定主机线程亲和性，可显式设置 `A5_CPUS`。
- 数据量从 64 B 到 64 MiB，每次乘 4，共 11 档。每个配置先预热 8 次，再取 101 个独立的同步调用耗时。两个阶段更换源数据图案并清空目标，在各阶段结束后全量逐字节比较。没有逐次在计时区内做校验。
- 主机 `steady_clock` 记录纳秒。分配、注册、建链、数据准备、读回校验、资源释放和单独的诊断轮都不计时。正式计时关闭调试日志。诊断说明相同配置选择的通路，未逐次跟踪计时调用或采集硬件计数器。
- 101 个用时升序排列，P50 取第 51 个，P95 取第 96 个。纳秒除以 1,000 得微秒。有效带宽按单份载荷字节数除以 P50 纳秒数，结果为十进制 GB/s。无异常值剔除、插值或读写流量加倍。
- 运行脚本后，临时目录中的 `samples.csv` 按采样顺序保存 `ns_001` 至 `ns_101`，`summary.csv` 保存汇总结果。

比较端到端耗时时，应记录设备内存的页分配策略和每次提交的描述符数量。单笔同步请求的有效带宽不能直接推算物理链路峰值或多请求并发吞吐。

## 官方 HIXL benchmark 的测试方法

使用 HIXL 的 `comm_benchmark`。这里选择 `transport=ub`，因为它使用 HIXL 的 UB LocalCommRes，和本教程的设备侧 UB 通路对应。官方 runner 的 `TransferOneBlockStep` 会把固定总量拆成多个 `TransferOpDesc`，再在一次 `TransferSync` 中提交。

固定参数如下。

- `memory=device`，`remote_memory=device`，两方向均为 `op=write`，也就是 NPU0 → NPU1 和 NPU1 → NPU0 的 D2rD。
- `transfer_size=1G`，`buffer_size=1G`，`loops=5`。
- `block_sizes=16K,128K,512K,1M,4M,16M,64M,1G`。对应 descriptor 批量为 65536、8192、2048、1024、256、64、16、1。
- 每个点的带宽是 5 次完整 `TransferSync` 的官方 runner 平均值。`avg_latency_us` 是官方结果里的兼容字段。源码把它写成 `time_us / trans_num`，因此这里把它解释为单个 descriptor 的平均耗时，不能当作 P95。

如需对照单个描述符的开销，保持设备方向、缓冲区大小和循环次数不变，令 `transfer_size=block_size`，每次 `TransferSync` 就只提交一个描述符。

### 对照官方资料

在 [HIXL 官方性能表](https://gitcode.com/cann/hixl/blob/master/benchmarks/performance.md)中，先选对应的平台、环境和协议。设备向远端设备写入看 `D2rD`，从远端设备读回看 `rD2D`。只交换卡号而保持 WRITE 时，方向列仍是 `D2rD`。

官方主分支的表格会更新。复核时请记录表格所用的提交版本，核对软件版本、分块大小、总传输量和并发配置。下列源码链接固定到本教程使用的 HIXL v9.2.1。

- [benchmark README](https://gitcode.com/cann/hixl/blob/1cdc56e1cc2cc477cd62ac114741ef2cd282dfed/benchmarks/README.md)
- [TransferOneBlockStep 与 TransferSync](https://gitcode.com/cann/hixl/blob/1cdc56e1cc2cc477cd62ac114741ef2cd282dfed/benchmarks/comm_benchmark/common/client_runner.cc#L461)

复现实验命令。

```bash
./hixl_comm_bench --role=target --device_id=0 \
  --local_engine=127.0.0.1:49101 --memory=device --peer_count=1 \
  --peer_wait_s=120 --transport=ub
./hixl_comm_bench --role=initiator --device_id=1 \
  --local_engine=127.0.0.1:49100 --remote_engine=127.0.0.1:49101 \
  --memory=device --remote_memory=device --op=write --transport=ub \
  --transfer_size=1G --buffer_size=1G \
  --block_sizes=16K --loops=5
```

依次切换上面的 8 种块大小，每次使用一对新的回环端口。

单 descriptor 对照只需把同一命令中的总量改成当前 block size。例如 128 KiB。

```bash
./hixl_comm_bench --role=initiator --device_id=1 \
  --local_engine=127.0.0.1:49400 --remote_engine=127.0.0.1:49401 \
  --memory=device --remote_memory=device --op=write --transport=ub \
  --transfer_size=128K --buffer_size=1G \
  --block_sizes=128K --loops=5
```

## 本地复算与设备复现

如需复算自己生成的结果，请先运行下方的设备测试脚本，再进入脚本打印的临时目录。使用 Python 3.8 或更高版本，将 `BENCH` 设为本仓库 `bench` 目录的绝对路径。

```bash
python3 "$BENCH/aggregate.py" samples.csv > /tmp/a5-summary.csv
cmp summary.csv /tmp/a5-summary.csv
python3 "$BENCH/aggregate.py" --json samples.csv > /tmp/a5-points.json
```

重测需要 Linux、CANN 9.2.1、HIXL 开发库、g++、bisheng、两张空闲的逻辑卡 0 和 1，以及连续 8 个可用的本地回环端口。确认卡号与 NUMA 亲和性后，在 `bench` 目录执行。按本机安装位置调整环境脚本。

```bash
source /usr/local/Ascend/cann/set_env.sh
npu-smi info
npu-smi info -t topo
# 可设置 A5_CPUS 为本机合适的 taskset CPU 列表，A5_PORT 为起始端口。
bash run.sh
```

[run.sh](run.sh) 包含编译、诊断、计时和校验步骤。默认端口从 36240 开始。每个测试在独立进程中顺序执行，日志和输出都放在新建的临时目录，路径会在终端打印。若驱动日志格式、设备占用状态或 CANN 版本不同，脚本可能停止。请核实失败的检查后再使用数据。原始日志可能包含设备标识和内存地址，不要直接公开。
